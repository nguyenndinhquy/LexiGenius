"""AI study-material generation via the official OpenAI SDK.

Structured output (``chat.completions.parse`` with a Pydantic model) makes the
model reply in a fixed JSON schema, so we never hand-parse free text. Results
are cached in ``ai_cache`` keyed by prompt version + model + normalized input,
because the material for a given word is the same for every user.
"""

import hashlib
import json

import openai
from flask import current_app
from pydantic import BaseModel, ValidationError
from sqlalchemy.exc import IntegrityError

from ..extensions import db
from ..models import AiCache

# Bump when prompts or schemas change so stale cache entries are ignored.
PROMPT_VERSION = 'v3'

STUDY_PACK_PROMPT = (
    'You write English vocabulary study material for Vietnamese learners. '
    'For the given word provide: the IPA pronunciation (US, between slashes), '
    'the part of speech, a one-sentence English definition, a short Vietnamese meaning, '
    'one natural example sentence that uses the word, up to 4 synonyms and up to 4 antonyms '
    '(empty lists if none fit), a mnemonic: one short memory hook in Vietnamese that links the '
    'word to something a Vietnamese speaker already knows (a similar-sounding Vietnamese word, '
    'a vivid image, or a word root), '
    'and exactly 3 multiple-choice questions that check the meaning. '
    'Each question has exactly 4 options, one correct option given by answer_index (0-3), '
    'and a one-sentence explanation. Vary the position of the correct option.'
)

TOPIC_LIST_PROMPT = (
    'You build English vocabulary lists for Vietnamese learners. '
    'Given a topic, a target level and a word count, return a short list name, '
    'a one-sentence description and exactly that many distinct, useful words or short phrases '
    'for the topic at that level. For each word give the IPA pronunciation (US, between slashes), '
    'a one-sentence English definition, a short Vietnamese meaning and one example sentence.'
)


class LLMNotConfigured(Exception):
    pass


class LLMError(Exception):
    def __init__(self, message, detail=''):
        super().__init__(message)
        self.detail = detail


# --- Schemas the model must follow (kept free of constraints for strict mode) ---


class _Question(BaseModel):
    question: str
    options: list[str]
    answer_index: int
    explanation: str


class _StudyPack(BaseModel):
    ipa: str
    part_of_speech: str
    definition: str
    meaning_vi: str
    example: str
    synonyms: list[str]
    antonyms: list[str]
    mnemonic: str
    questions: list[_Question]


class _TopicWord(BaseModel):
    word: str
    ipa: str
    definition: str
    meaning_vi: str
    example: str


class _TopicList(BaseModel):
    name: str
    description: str
    words: list[_TopicWord]


# --- Public API ---


def generate_study_pack(word):
    normalized = ' '.join(word.split()).lower()
    key = _cache_key('study_pack', normalized)
    cached = _cache_get(key)
    if cached is not None:
        return {**cached, 'word': word, 'cached': True}

    parsed = _structured_completion(_StudyPack, STUDY_PACK_PROMPT, f'Word: {word}')
    pack = clean_study_pack(word, parsed)
    _cache_put(key, 'study_pack', pack)
    return {**pack, 'cached': False}


def generate_topic_list(topic, count, level):
    normalized = f'{" ".join(topic.split()).lower()}|{count}|{level}'
    key = _cache_key('topic_list', normalized)
    cached = _cache_get(key)
    if cached is not None:
        return {**cached, 'cached': True}

    user_msg = f'Topic: {topic}\nLevel: {level}\nWord count: {count}'
    parsed = _structured_completion(_TopicList, TOPIC_LIST_PROMPT, user_msg)
    result = clean_topic_list(parsed, count)
    _cache_put(key, 'topic_list', result)
    return {**result, 'cached': False}


# --- Validation / cleanup of model output ---


def _text(value, limit=2000):
    return value.strip()[:limit] if isinstance(value, str) else ''


def _string_list(values, limit=4):
    out = []
    seen = set()
    for item in values or []:
        text = _text(item, 100)
        if text and text.lower() not in seen:
            seen.add(text.lower())
            out.append(text)
        if len(out) == limit:
            break
    return out


def clean_study_pack(word, data):
    """Normalize a study pack (a ``_StudyPack`` or dict) and reject unusable output."""
    if isinstance(data, (str, bytes)):
        try:
            data = _StudyPack.model_validate_json(data)
        except ValidationError as exc:
            raise LLMError('Model response did not match the schema') from exc
    if isinstance(data, BaseModel):
        data = data.model_dump()

    questions = []
    for item in data.get('questions') or []:
        question = _text(item.get('question'))
        options = [_text(o, 300) for o in item.get('options') or []]
        answer_index = item.get('answer_index')
        if (
            not question
            or len(options) != 4
            or not all(options)
            or not isinstance(answer_index, int)
            or not 0 <= answer_index < 4
        ):
            continue
        questions.append(
            {
                'question': question,
                'options': options,
                'answer_index': answer_index,
                'explanation': _text(item.get('explanation')),
            }
        )
        if len(questions) == 5:
            break

    definition = _text(data.get('definition'))
    example = _text(data.get('example'))
    if not definition or not example or not questions:
        raise LLMError('Model response was missing definition, example, or questions')

    return {
        'word': word,
        'ipa': _text(data.get('ipa'), 120),
        'part_of_speech': _text(data.get('part_of_speech'), 40),
        'definition': definition,
        'meaning_vi': _text(data.get('meaning_vi')),
        'example': example,
        'synonyms': _string_list(data.get('synonyms')),
        'antonyms': _string_list(data.get('antonyms')),
        'mnemonic': _text(data.get('mnemonic'), 500),
        'questions': questions,
    }


def clean_topic_list(data, count):
    if isinstance(data, BaseModel):
        data = data.model_dump()
    words = []
    seen = set()
    for item in data.get('words') or []:
        term = _text(item.get('word'), 200)
        if not term or term.lower() in seen:
            continue
        seen.add(term.lower())
        words.append(
            {
                'word': term,
                'ipa': _text(item.get('ipa'), 120),
                'definition': _text(item.get('definition')),
                'meaning_vi': _text(item.get('meaning_vi')),
                'example': _text(item.get('example')),
            }
        )
        if len(words) == count:
            break
    if not words:
        raise LLMError('Model response did not include any words')
    return {
        'name': _text(data.get('name'), 120) or 'AI list',
        'description': _text(data.get('description')),
        'words': words,
    }


# --- OpenAI client ---


def _client():
    api_key = current_app.config.get('OPENAI_API_KEY', '')
    if not api_key:
        raise LLMNotConfigured('OPENAI_API_KEY is not set')
    base_url = current_app.config.get('OPENAI_BASE_URL') or None
    cache_slot = (api_key, base_url)
    holder = current_app.extensions.setdefault('openai_client', {})
    client = holder.get(cache_slot)
    if client is None:
        holder.clear()
        client = openai.OpenAI(api_key=api_key, base_url=base_url, timeout=45.0, max_retries=2)
        holder[cache_slot] = client
    return client


def _structured_completion(schema, system_prompt, user_message):
    client = _client()
    model = current_app.config.get('OPENAI_MODEL', 'gpt-4o-mini')
    try:
        completion = client.chat.completions.parse(
            model=model,
            temperature=0.4,
            messages=[
                {'role': 'system', 'content': system_prompt},
                {'role': 'user', 'content': user_message},
            ],
            response_format=schema,
        )
    except openai.APIStatusError as exc:
        raise LLMError(f'LLM request failed ({exc.status_code})', str(exc)[:500]) from exc
    except openai.APIConnectionError as exc:
        raise LLMError('LLM request failed', str(exc)[:500]) from exc
    except (openai.LengthFinishReasonError, openai.ContentFilterFinishReasonError) as exc:
        raise LLMError('LLM response was cut off or filtered', str(exc)[:500]) from exc
    except ValidationError as exc:
        raise LLMError('Model response did not match the schema', str(exc)[:500]) from exc

    message = completion.choices[0].message if completion.choices else None
    if message is None:
        raise LLMError('LLM response did not include a message')
    if getattr(message, 'refusal', None):
        raise LLMError('Model refused the request', message.refusal)
    if message.parsed is None:
        raise LLMError('LLM response did not include a message')
    return message.parsed


# --- Cache ---


def _cache_key(kind, normalized_input):
    model = current_app.config.get('OPENAI_MODEL', 'gpt-4o-mini')
    raw = json.dumps([PROMPT_VERSION, model, kind, normalized_input], ensure_ascii=False)
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def _cache_get(key):
    entry = AiCache.query.filter_by(cache_key=key).first()
    if entry is None:
        return None
    entry.hits = (entry.hits or 0) + 1
    db.session.commit()
    return dict(entry.payload)


def _cache_put(key, kind, payload):
    db.session.add(AiCache(cache_key=key, kind=kind, payload=payload))
    try:
        db.session.commit()
    except IntegrityError:
        # Another request cached the same key concurrently; theirs is as good as ours.
        db.session.rollback()
