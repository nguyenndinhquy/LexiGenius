from flask import Blueprint, current_app, jsonify
from flask_jwt_extended import get_jwt_identity
from flask_limiter.util import get_remote_address

from ..extensions import limiter
from ..http import json_error, parse_schema
from ..schemas import AIGenerateRequest, AITopicListRequest
from ..services.llm_service import (
    LLMError,
    LLMNotConfigured,
    generate_study_pack,
    generate_topic_list,
)
from .auth import login_required

ai_bp = Blueprint('ai', __name__)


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
