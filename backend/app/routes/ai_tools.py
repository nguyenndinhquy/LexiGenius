from flask import Blueprint, current_app, jsonify

from ..http import json_error, read_json
from ..services.llm_service import LLMError, LLMNotConfigured, generate_study_pack
from .auth import login_required

ai_bp = Blueprint('ai', __name__)


@ai_bp.post('/generate')
@login_required
def generate(user):
    del user
    data = read_json()
    if data is None:
        return json_error('JSON object is required', 400)

    word = data.get('word')
    if not isinstance(word, str) or not word.strip() or len(word.strip()) > 200:
        return json_error('Word is required', 400)

    try:
        pack = generate_study_pack(word.strip())
    except LLMNotConfigured:
        return json_error('Set OPENAI_API_KEY to generate study material', 503)
    except LLMError as exc:
        if exc.detail:
            current_app.logger.warning('LLM request failed: %s', exc.detail)
        else:
            current_app.logger.warning('LLM request failed: %s', exc)
        return json_error(str(exc), 502)

    return jsonify(pack)
