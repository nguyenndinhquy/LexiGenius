"""Reading practice: real articles that use the learner's words, or an AI-written text."""

from flask import Blueprint, jsonify, request
from pydantic import Field, field_validator

from ..extensions import db, limiter
from ..http import json_error, parse_schema
from ..models import VocabList, Word
from ..schemas import AppBaseModel, clean_level, clean_topic
from ..services.articles import MAX_QUERY_WORDS, ArticleSourceError, find_articles
from ..services.llm_service import (
    LLMError,
    LLMNotConfigured,
    generate_reading,
)
from .ai_tools import _llm_failure, _user_key
from .auth import login_required
from .vocabulary import filter_words

reading_bp = Blueprint('reading', __name__)

READING_WORDS = 12


class ReadingRequest(AppBaseModel):
    list_id: int | None = None
    word_ids: list[int] | None = Field(default=None, max_length=30)
    level: str = 'B1'
    topic: str = ''

    @field_validator('level')
    @classmethod
    def check_level(cls, v: str) -> str:
        return clean_level(v) or 'B1'

    @field_validator('topic')
    @classmethod
    def check_topic(cls, v: str) -> str:
        return clean_topic(v)


def _user_words(user):
    return Word.query.join(VocabList).filter(VocabList.user_id == user.id)


def _pick_words(query, count):
    """Words still being learned first, newest first: what the learner needs to see in use."""
    return query.order_by(Word.is_learned.asc(), Word.created_at.desc(), Word.id.desc()).limit(
        count
    ).all()


@reading_bp.get('/articles')
@login_required
@limiter.limit('20 per minute;300 per day', key_func=_user_key)
def articles(user):
    """Articles that use one word (``word_id``) or words of a list (``list_id``, + filters)."""
    word_id = request.args.get('word_id', type=int)
    list_id = request.args.get('list_id', type=int)
    query = _user_words(user)
    if word_id is not None:
        words = query.filter(Word.id == word_id).all()
        if not words:
            return json_error('Word not found', 404)
    elif list_id is not None:
        words = _pick_words(filter_words(query.filter(Word.list_id == list_id)), MAX_QUERY_WORDS)
    else:
        words = _pick_words(filter_words(query), MAX_QUERY_WORDS)

    terms = [w.word for w in words]
    if not terms:
        return jsonify(articles=[], words=[], source=None, cached=False)
    try:
        result = find_articles(terms, limit=6 if word_id is not None else 8)
    except ArticleSourceError:
        return json_error('Article search is unavailable right now. Please try again later.', 502)
    return jsonify(words=terms, **result)


@reading_bp.post('/generate')
@login_required
@limiter.limit('3 per minute;30 per day', key_func=_user_key)
def generate(user):
    """An AI-written graded article that uses the chosen words."""
    payload, err = parse_schema(ReadingRequest)
    if err is not None:
        return err

    query = _user_words(user)
    if payload.word_ids:
        words = query.filter(Word.id.in_(payload.word_ids)).limit(READING_WORDS).all()
    else:
        if payload.list_id is not None:
            query = query.filter(Word.list_id == payload.list_id)
        if payload.topic:
            query = query.filter(db.func.lower(Word.topic) == payload.topic.lower())
        words = _pick_words(query, READING_WORDS)
    if not words:
        return json_error('No words to write about', 400)

    try:
        result = generate_reading([w.word for w in words], payload.level, payload.topic)
    except (LLMNotConfigured, LLMError) as exc:
        return _llm_failure(exc)
    return jsonify(result)
