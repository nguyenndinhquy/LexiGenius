"""Import/export of vocabulary as CSV and Anki (.apkg) files."""

import csv
import html
import io
import json
import os
import re
import sqlite3
import tempfile
import zipfile
import zlib

import genanki

from ..models import CEFR_LEVELS

CSV_COLUMNS = (
    'word', 'ipa', 'definition', 'meaning_vi', 'example', 'synonyms', 'antonyms', 'mnemonic',
    'level', 'topic', 'word_family',
)
LIST_SEPARATOR = ';'

MAX_APKG_UNCOMPRESSED = 50 * 1024 * 1024
MAX_IMPORT_ROWS = 2000

# Stable ids so re-exports update the same note type in Anki instead of duplicating it.
ANKI_MODEL_ID = 1607392319
ANKI_MODEL = genanki.Model(
    ANKI_MODEL_ID,
    'LexiGenius Word',
    fields=[
        {'name': 'Word'},
        {'name': 'IPA'},
        {'name': 'Definition'},
        {'name': 'Vietnamese'},
        {'name': 'Example'},
        {'name': 'Synonyms'},
        {'name': 'Antonyms'},
    ],
    templates=[
        {
            'name': 'Word → Meaning',
            'qfmt': '<div class="word">{{Word}}</div><div class="ipa">{{IPA}}</div>',
            'afmt': (
                '{{FrontSide}}<hr id="answer">'
                '<div>{{Definition}}</div>'
                '{{#Vietnamese}}<div class="vi">{{Vietnamese}}</div>{{/Vietnamese}}'
                '{{#Example}}<div class="ex">{{Example}}</div>{{/Example}}'
                '{{#Synonyms}}<div class="rel">≈ {{Synonyms}}</div>{{/Synonyms}}'
                '{{#Antonyms}}<div class="rel">≠ {{Antonyms}}</div>{{/Antonyms}}'
            ),
        }
    ],
    css=(
        '.card{font-family:system-ui,sans-serif;font-size:20px;text-align:center}'
        '.word{font-size:32px;font-weight:600}.ipa,.rel{color:#666}'
        '.vi{margin-top:8px;color:#2563eb}.ex{margin-top:8px;font-style:italic}'
    ),
)


class TransferError(ValueError):
    """Raised for files we cannot read; the message is safe to show to users."""


def _word_row(word):
    return {
        'word': word.word,
        'ipa': word.ipa or '',
        'definition': word.definition or '',
        'meaning_vi': word.meaning_vi or '',
        'example': word.example or '',
        'synonyms': LIST_SEPARATOR.join(word.synonyms or []),
        'antonyms': LIST_SEPARATOR.join(word.antonyms or []),
        'mnemonic': word.mnemonic or '',
        'level': word.level or '',
        'topic': word.topic or '',
        'word_family': LIST_SEPARATOR.join(word.word_family or []),
    }


def _safe_cell(value):
    # Avoid spreadsheet formula injection when the CSV is opened in Excel/Sheets.
    if value and value[0] in '=+-@\t\r':
        return "'" + value
    return value


def export_csv(words):
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=CSV_COLUMNS)
    writer.writeheader()
    for word in words:
        writer.writerow({k: _safe_cell(v) for k, v in _word_row(word).items()})
    # BOM so Excel opens Vietnamese text as UTF-8.
    return '\ufeff' + buffer.getvalue()


def export_apkg(vocab_list, words):
    deck_id = (zlib.crc32(f'lexigenius-list-{vocab_list.id}'.encode()) & 0x7FFFFFFF) or 1
    deck = genanki.Deck(deck_id, vocab_list.name)
    for word in words:
        row = _word_row(word)
        fields = [
            html.escape(row[key])
            for key in ('word', 'ipa', 'definition', 'meaning_vi', 'example')
        ]
        fields += [
            html.escape(', '.join(word.synonyms or [])),
            html.escape(', '.join(word.antonyms or [])),
        ]
        deck.add_note(
            genanki.Note(
                model=ANKI_MODEL,
                fields=fields,
                guid=genanki.guid_for('lexigenius', vocab_list.id, word.word.lower()),
            )
        )
    fd, path = tempfile.mkstemp(suffix='.apkg')
    os.close(fd)
    try:
        genanki.Package(deck).write_to_file(path)
        with open(path, 'rb') as fh:
            return fh.read()
    finally:
        os.remove(path)


def _split_list(value):
    if not value:
        return []
    parts = re.split(r'[;,]', value)
    return [p.strip() for p in parts if p.strip()]


def _row_to_word(row):
    term = (row.get('word') or '').strip()
    if not term:
        return None
    level = (row.get('level') or '').strip().upper()
    return {
        'word': term[:200],
        'ipa': (row.get('ipa') or '').strip()[:120],
        'definition': (row.get('definition') or '').strip(),
        'meaning_vi': (row.get('meaning_vi') or '').strip(),
        'example': (row.get('example') or '').strip(),
        'synonyms': _split_list(row.get('synonyms')),
        'antonyms': _split_list(row.get('antonyms')),
        'mnemonic': (row.get('mnemonic') or '').strip(),
        # Unknown level labels (e.g. "intermediate") are dropped rather than failing the row.
        'level': level if level in CEFR_LEVELS else '',
        'topic': ' '.join((row.get('topic') or '').split())[:60],
        'word_family': _split_list(row.get('word_family'))[:20],
    }


_HEADER_ALIASES = {
    'word': 'word', 'term': 'word', 'front': 'word', 'tu': 'word', 'từ': 'word',
    'ipa': 'ipa', 'pronunciation': 'ipa', 'phonetic': 'ipa', 'phiên âm': 'ipa',
    'definition': 'definition', 'meaning': 'definition', 'back': 'definition',
    'meaning_vi': 'meaning_vi', 'vietnamese': 'meaning_vi', 'nghĩa': 'meaning_vi',
    'vi': 'meaning_vi',
    'example': 'example', 'ví dụ': 'example', 'sentence': 'example',
    'synonyms': 'synonyms', 'antonyms': 'antonyms',
    'mnemonic': 'mnemonic', 'mẹo nhớ': 'mnemonic', 'memory hook': 'mnemonic',
    'level': 'level', 'cefr': 'level', 'trình độ': 'level',
    'topic': 'topic', 'chủ đề': 'topic', 'category': 'topic',
    'word_family': 'word_family', 'word family': 'word_family', 'họ từ': 'word_family',
}


def parse_csv(raw: bytes):
    try:
        text = raw.decode('utf-8-sig')
    except UnicodeDecodeError as exc:
        raise TransferError('CSV file must be UTF-8 encoded') from exc
    first_line = text.split('\n', 1)[0]
    delimiter = max((',', ';', '\t'), key=first_line.count)
    rows = list(csv.reader(io.StringIO(text), delimiter=delimiter))
    if not rows:
        return []

    header = [_HEADER_ALIASES.get(c.strip().lower()) for c in rows[0]]
    if 'word' in header:
        columns, body = header, rows[1:]
    else:
        # No header: word, definition, example, meaning_vi
        columns, body = ['word', 'definition', 'example', 'meaning_vi'], rows

    words = []
    for cells in body[:MAX_IMPORT_ROWS]:
        row = {col: cells[i] for i, col in enumerate(columns) if col and i < len(cells)}
        parsed = _row_to_word(row)
        if parsed:
            words.append(parsed)
    return words


def _strip_html(value):
    value = re.sub(r'<br\s*/?>', '\n', value, flags=re.I)
    value = re.sub(r'<[^>]+>', '', value)
    value = re.sub(r'\[sound:[^\]]*\]', '', value)
    return html.unescape(value).strip()


def parse_apkg(raw: bytes):
    """Read notes from an Anki package (legacy ``collection.anki2``/``.anki21`` formats)."""
    try:
        archive = zipfile.ZipFile(io.BytesIO(raw))
    except zipfile.BadZipFile as exc:
        raise TransferError('Not a valid .apkg file') from exc

    with archive:
        names = set(archive.namelist())
        member = next((n for n in ('collection.anki21', 'collection.anki2') if n in names), None)
        if member is None:
            raise TransferError(
                'This .apkg uses a newer Anki format. In Anki, export with '
                '"Support older Anki versions" checked, then try again.'
            )
        info = archive.getinfo(member)
        if info.file_size > MAX_APKG_UNCOMPRESSED:
            raise TransferError('Anki collection is too large to import')
        data = archive.read(member)

    fd, path = tempfile.mkstemp(suffix='.anki2')
    try:
        with os.fdopen(fd, 'wb') as fh:
            fh.write(data)
        conn = sqlite3.connect(f'file:{path}?mode=ro', uri=True)
        try:
            models_json = conn.execute('SELECT models FROM col').fetchone()
            notes = conn.execute('SELECT mid, flds FROM notes LIMIT ?', (MAX_IMPORT_ROWS,)).fetchall()
        except sqlite3.DatabaseError as exc:
            raise TransferError('Could not read the Anki collection') from exc
        finally:
            conn.close()
    finally:
        os.remove(path)

    field_names = {}
    if models_json and models_json[0]:
        try:
            for mid, model in json.loads(models_json[0]).items():
                field_names[int(mid)] = [f.get('name', '') for f in model.get('flds', [])]
        except (ValueError, AttributeError):
            field_names = {}

    words = []
    for mid, flds in notes:
        values = [_strip_html(v) for v in (flds or '').split('\x1f')]
        names = field_names.get(int(mid)) or []
        row = {}
        for name, value in zip(names, values, strict=False):
            key = _HEADER_ALIASES.get(name.strip().lower())
            if key and key not in row:
                row[key] = value
        if 'word' not in row and values:
            row['word'] = values[0]
        if 'definition' not in row and len(values) > 1:
            row['definition'] = values[1]
        parsed = _row_to_word(row)
        if parsed:
            words.append(parsed)
    return words
