import json
import urllib.error
import urllib.request

from flask import current_app

SYSTEM_PROMPT = (
    'You write English vocabulary study material. '
    'Reply with JSON only, no markdown. '
    'Schema: {"definition": string, "example": string, '
    '"questions": [{"question": string, "answer": string}]}. '
    'The definition is one clear sentence. '
    'The example is one natural sentence that uses the word. '
    'Provide exactly 3 short questions that check the meaning.'
)


class LLMNotConfigured(Exception):
    pass


class LLMError(Exception):
    def __init__(self, message, detail=''):
        super().__init__(message)
        self.detail = detail


def generate_study_pack(word):
    api_key = current_app.config.get('OPENAI_API_KEY', '')
    if not api_key:
        raise LLMNotConfigured('OPENAI_API_KEY is not set')

    base_url = current_app.config.get('OPENAI_BASE_URL', 'https://api.openai.com/v1').rstrip('/')
    model = current_app.config.get('OPENAI_MODEL', 'gpt-4o-mini')
    content = _request_completion(api_key, base_url, model, word)
    return parse_study_pack(word, content)


def parse_study_pack(word, content):
    try:
        data = _load_json_object(content)
    except (json.JSONDecodeError, TypeError) as exc:
        raise LLMError('Model response was not valid JSON') from exc

    if not isinstance(data, dict):
        raise LLMError('Model response was not a JSON object')

    definition = _clean_text(data.get('definition'))
    example = _clean_text(data.get('example'))
    questions = []
    raw_questions = data.get('questions')
    if isinstance(raw_questions, list):
        for item in raw_questions:
            if not isinstance(item, dict):
                continue
            question = _clean_text(item.get('question'))
            answer = _clean_text(item.get('answer'))
            if question and answer:
                questions.append({'question': question, 'answer': answer})
            if len(questions) == 5:
                break

    if not definition or not example or not questions:
        raise LLMError('Model response was missing definition, example, or questions')

    return {
        'word': word,
        'definition': definition,
        'example': example,
        'questions': questions,
    }


def _request_completion(api_key, base_url, model, word):
    payload = {
        'model': model,
        'temperature': 0.4,
        'messages': [
            {'role': 'system', 'content': SYSTEM_PROMPT},
            {'role': 'user', 'content': f'Word: {word}'},
        ],
    }
    request = urllib.request.Request(
        base_url + '/chat/completions',
        data=json.dumps(payload).encode('utf-8'),
        headers={
            'Authorization': f'Bearer {api_key}',
            'Content-Type': 'application/json',
        },
        method='POST',
    )
    try:
        with urllib.request.urlopen(request, timeout=45) as response:
            body = response.read().decode('utf-8')
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode('utf-8', errors='replace')[:500]
        raise LLMError(f'LLM request failed ({exc.code})', detail) from exc
    except urllib.error.URLError as exc:
        raise LLMError('LLM request failed', str(exc.reason)) from exc

    try:
        parsed = json.loads(body)
        content = parsed['choices'][0]['message']['content']
    except (KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
        raise LLMError('LLM response did not include a message') from exc

    if not isinstance(content, str) or not content.strip():
        raise LLMError('LLM response did not include a message')
    return content


def _load_json_object(content):
    text = content.strip()
    if text.startswith('```'):
        lines = text.splitlines()
        if lines and lines[0].startswith('```'):
            lines = lines[1:]
        if lines and lines[-1].startswith('```'):
            lines = lines[:-1]
        text = '\n'.join(lines).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = text.find('{')
        end = text.rfind('}')
        if start == -1 or end <= start:
            raise
        return json.loads(text[start:end + 1])


def _clean_text(value):
    if not isinstance(value, str):
        return ''
    return value.strip()
