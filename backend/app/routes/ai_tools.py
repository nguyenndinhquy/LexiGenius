from flask import Blueprint, current_app, jsonify
from flask_jwt_extended import get_jwt_identity
from flask_limiter.util import get_remote_address

from ..extensions import db, limiter
from ..http import json_error, parse_schema
from ..models import CEFR_LEVELS, VocabList, Word
from ..schemas import AIClassifyRequest, AIGenerateRequest, AITopicListRequest
from ..services.llm_service import (
    LLMError,
    LLMNotConfigured,
    classify_words,
    generate_study_pack,
    generate_topic_list,
)
from .auth import login_required

ai_bp = Blueprint('ai', __name__)

CLASSIFY_BATCH = 40


def _user_key():
    """Rate-limit AI calls per account (cost is per user), falling back to IP."""
    try:
        identity = get_jwt_identity()
    except RuntimeError:
        identity = None
    return f'user:{identity}' if identity else get_remote_address()


def _llm_failure(exc):
    if isinstance(exc, LLMNotConfigured):
        return json_error('Set OPENAI_API_KEY to generate study material', 503)
    if exc.detail:
        current_app.logger.warning('LLM request failed: %s (%s)', exc, exc.detail)
    else:
        current_app.logger.warning('LLM request failed: %s', exc)
    return json_error('AI service is temporarily unavailable. Please try again later.', 502)


@ai_bp.post('/generate')
@login_required
@limiter.limit('5 per minute;100 per day', key_func=_user_key)
def generate(user):
    del user
    payload, err = parse_schema(AIGenerateRequest)
    if err is not None:
        return err

    try:
        pack = generate_study_pack(payload.word)
    except (LLMNotConfigured, LLMError) as exc:
        return _llm_failure(exc)
    return jsonify(pack)


@ai_bp.post('/topic-list')
@login_required
@limiter.limit('3 per minute;20 per day', key_func=_user_key)
def topic_list(user):
    """Preview a themed word list. Save it with POST /vocabulary/lists + /words/bulk."""
    del user
    payload, err = parse_schema(AITopicListRequest)
    if err is not None:
        return err

    try:
        result = generate_topic_list(payload.topic, payload.count, payload.level)
    except (LLMNotConfigured, LLMError) as exc:
        return _llm_failure(exc)
    return jsonify(result)


@ai_bp.post('/classify')
@login_required
@limiter.limit('5 per minute;50 per day', key_func=_user_key)
def classify(user):
    """Fill CEFR level, topic and word family for a list's unlevelled words, 40 per call."""
    payload, err = parse_schema(AIClassifyRequest)
    if err is not None:
        return err
    vocab_list = db.session.get(VocabList, payload.list_id)
    if vocab_list is None or vocab_list.user_id != user.id:
        return json_error('List not found', 404)

    words = (
        Word.query.filter(Word.list_id == vocab_list.id, Word.level == '')
        .order_by(Word.id)
        .limit(CLASSIFY_BATCH)
        .all()
    )
    if not words:
        return jsonify(updated=0, remaining=0)

    try:
        found = classify_words([w.word for w in words])
    except (LLMNotConfigured, LLMError) as exc:
        return _llm_failure(exc)

    updated = 0
    for word in words:
        info = found.get(' '.join(word.word.split()).lower())
        if not info:
            continue
        if info.get('level') not in CEFR_LEVELS:
            continue
        word.level = info['level']
        # Keep what the learner already typed.
        if info.get('topic') and not word.topic:
            word.topic = info['topic'][:60]
        if info.get('word_family') and not word.word_family:
            word.word_family = list(info['word_family'])
        updated += 1
    db.session.commit()

    remaining = Word.query.filter(Word.list_id == vocab_list.id, Word.level == '').count()
    return jsonify(updated=updated, remaining=remaining)
