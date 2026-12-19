"""Import/export of lists (CSV, Anki .apkg) and built-in sample decks."""

import json
import re
from functools import lru_cache
from pathlib import Path

from flask import Blueprint, Response, jsonify, request
from pydantic import ValidationError
from sqlalchemy.orm import selectinload

from ..extensions import db, limiter
from ..http import json_error
from ..models import VocabList, Word
from ..schemas import WordCreateRequest
from ..services.transfer import (
    TransferError,
    export_apkg,
    export_csv,
    parse_apkg,
    parse_csv,
)
from .auth import login_required
from .vocabulary import _owned_list, add_words_skipping_duplicates

transfer_bp = Blueprint('transfer', __name__)

DECKS_DIR = Path(__file__).resolve().parent.parent / 'data' / 'decks'


def _filename(name, ext):
    slug = re.sub(r'[^A-Za-z0-9_-]+', '-', name).strip('-').lower() or 'list'
    return f'{slug[:60]}.{ext}'


def _validated(rows):
    payloads = []
    for row in rows:
        try:
            payloads.append(WordCreateRequest.model_validate(row))
        except ValidationError:
            continue
    return payloads


@transfer_bp.get('/lists/<int:list_id>/export')
@login_required
def export_list(user, list_id):
    vocab_list = _owned_list(user, list_id)
    if vocab_list is None:
        return json_error('List not found', 404)

    fmt = request.args.get('format', 'csv').lower()
    words = (
        Word.query.filter_by(list_id=vocab_list.id)
        .options(selectinload(Word.questions))
        .order_by(Word.created_at.asc(), Word.id.asc())
        .all()
    )
    if fmt == 'csv':
        body = export_csv(words).encode('utf-8')
        mimetype = 'text/csv; charset=utf-8'
    elif fmt == 'apkg':
        body = export_apkg(vocab_list, words)
        mimetype = 'application/octet-stream'
    elif fmt == 'json':
        body = json.dumps(
            {'list': vocab_list.to_dict(len(words)), 'words': [w.to_dict() for w in words]},
            ensure_ascii=False,
            indent=2,
        ).encode('utf-8')
        mimetype = 'application/json'
    else:
        return json_error('format must be csv, apkg or json', 400)

    return Response(
        body,
        mimetype=mimetype,
        headers={
            'Content-Disposition': f'attachment; filename="{_filename(vocab_list.name, fmt)}"'
        },
    )


@transfer_bp.post('/lists/<int:list_id>/import')
@login_required
@limiter.limit('10 per minute')
def import_list(user, list_id):
    vocab_list = _owned_list(user, list_id)
    if vocab_list is None:
        return json_error('List not found', 404)

    upload = request.files.get('file')
    if upload is None or not upload.filename:
        return json_error('Upload a .csv or .apkg file in the "file" field', 400)

    raw = upload.read()
    name = upload.filename.lower()
    try:
        if name.endswith('.apkg'):
            rows = parse_apkg(raw)
        elif name.endswith(('.csv', '.txt', '.tsv')):
            rows = parse_csv(raw)
        else:
            return json_error('Only .csv and .apkg files are supported', 400)
    except TransferError as exc:
        return json_error(str(exc), 400)

    payloads = _validated(rows)
    if not payloads:
        return json_error('No words found in the file', 400)

    created, skipped = add_words_skipping_duplicates(user, vocab_list, payloads)
    return jsonify(created=created, skipped=len(skipped), total=len(payloads)), 201


@lru_cache(maxsize=1)
def load_decks():
    """The built-in sample decks, by slug."""
    decks = {}
    for path in sorted(DECKS_DIR.glob('*.json')):
        data = json.loads(path.read_text(encoding='utf-8'))
        decks[data['slug']] = data
    return decks


@transfer_bp.get('/decks')
@login_required
def list_decks(user):
    del user
    return jsonify(
        decks=[
            {
                'slug': deck['slug'],
                'name': deck['name'],
                'description': deck.get('description', ''),
                'word_count': len(deck['words']),
            }
            for deck in load_decks().values()
        ]
    )


@transfer_bp.post('/decks/<slug>/import')
@login_required
def import_deck(user, slug):
    deck = load_decks().get(slug)
    if deck is None:
        return json_error('Deck not found', 404)

    vocab_list, created = add_deck(user, deck)
    return jsonify(list=vocab_list.to_dict(word_count=created)), 201


def add_deck(user, deck):
    """Copy a sample deck into a new list of the user's. Returns (list, words created)."""
    vocab_list = VocabList(
        user_id=user.id,
        name=deck['name'],
        description=deck.get('description', ''),
    )
    db.session.add(vocab_list)
    db.session.flush()
    created, _ = add_words_skipping_duplicates(user, vocab_list, _validated(deck['words']))
    return vocab_list, created
