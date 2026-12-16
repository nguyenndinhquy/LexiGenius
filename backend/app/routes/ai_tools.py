from flask import Blueprint, current_app, jsonify

from ..extensions import limiter
from ..http import json_error, parse_schema
from ..schemas import AIGenerateRequest
from ..services.llm_service import LLMError, LLMNotConfigured, generate_study_pack
from .auth import login_required

ai_bp = Blueprint('ai', __name__)


@ai_bp.post('/generate')
@login_required
@limiter.limit('5 per minute')
def generate(user):
    del user
    payload, err = parse_schema(AIGenerateRequest)
    if err is not None:
        return err

    try:
        pack = generate_study_pack(payload.word)
    except LLMNotConfigured:
        return json_error('Set OPENAI_API_KEY to generate study material', 503)
    except LLMError as exc:
        if exc.detail:
            current_app.logger.warning('LLM request failed: %s (%s)', exc, exc.detail)
        else:
            current_app.logger.warning('LLM request failed: %s', exc)
        return json_error('AI service is temporarily unavailable. Please try again later.', 502)

    return jsonify(pack)
