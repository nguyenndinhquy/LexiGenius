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
from ..models import CEFR_LEVELS, TOPICS, AiCache
from .articles import word_pattern

# Bump when prompts or schemas change so stale cache entries are ignored.
PROMPT_VERSION = 'v4'

STUDY_PACK_PROMPT = (
    'You write English vocabulary study material for Vietnamese learners. '
    'For the given word provide: the IPA pronunciation (US, between slashes), '
    'the part of speech, a one-sentence English definition, a short Vietnamese meaning, '
    'one natural example sentence that uses the word, up to 4 synonyms and up to 4 antonyms '
    '(empty lists if none fit), a mnemonic: one short memory hook in Vietnamese that links the '
    'word to something a Vietnamese speaker already knows (a similar-sounding Vietnamese word, '
    'a vivid image, or a word root), '
    'the CEFR level of its most common meaning (one of A1, A2, B1, B2, C1, C2), '
    'the best topic from this list: ' + ', '.join(TOPICS) + ', '
    'the word family: up to 6 other common forms written as "form (part of speech)", '
    'e.g. "decision (n)", not including the word itself (empty list if none), '
    'and exactly 3 multiple-choice questions that check the meaning. '
    'Each question has exactly 4 options, one correct option given by answer_index (0-3), '
    'and a one-sentence explanation. Vary the position of the correct option.'
)

TOPIC_LIST_PROMPT = (
    'You build English vocabulary lists for Vietnamese learners. '
    'Given a topic, a target level and a word count, return a short list name, '
    'a one-sentence description and exactly that many distinct, useful words or short phrases '
    'for the topic at that level. Also pick the closest topic from this list: '
    + ', '.join(TOPICS)
    + '. For each word give the IPA pronunciation (US, between slashes), '
    'a one-sentence English definition, a short Vietnamese meaning, one example sentence, '
    'its CEFR level (A1-C2) and its word family: up to 6 other common forms written as '
    '"form (part of speech)".'
)

CLASSIFY_PROMPT = (
    'You classify English vocabulary for Vietnamese learners. For every given word return '
    'the word exactly as given, the CEFR level of its most common meaning '
    '(one of A1, A2, B1, B2, C1, C2), the best topic from this list: '
    + ', '.join(TOPICS)
    + ', and the word family: up to 6 other common forms written as "form (part of speech)", '
    'e.g. "decision (n)", not including the word itself (empty list if none).'
)

READING_PROMPT = (
    'You write short graded reading texts for Vietnamese learners of English. '
    'Write an engaging, factual-sounding article of 150-250 words at the given CEFR level '
    'that naturally uses as many of the given words as possible (each at least once, '
    'inflected forms are fine). Do not invent quotes from real people. Return a title, the text '
    'as plain paragraphs separated by blank lines, and the list of given words you used.'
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
    level: str
    topic: str
    word_family: list[str]
    questions: list[_Question]


class _TopicWord(BaseModel):
    word: str
    ipa: str
    definition: str
    meaning_vi: str
    example: str
    level: str
    word_family: list[str]


class _TopicList(BaseModel):
    name: str
    description: str
    topic: str
    words: list[_TopicWord]


class _WordClass(BaseModel):
    word: str
    level: str
    topic: str
    word_family: list[str]


class _Classification(BaseModel):
    words: list[_WordClass]


class _Reading(BaseModel):
    title: str
    text: str
    used_words: list[str]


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


def classify_words(words):
    """CEFR level, topic and word family for each word: {lower(word): {...}}.

    Each word is cached on its own, so only unseen words go to the model.
    """
    result = {}
    missing = []
    for word in words:
        normalized = ' '.join(word.split()).lower()
        cached = _cache_get(_cache_key('classify', normalized))
        if cached is not None:
            result[normalized] = cached
        elif normalized not in missing:
            missing.append(normalized)
    if missing:
        parsed = _structured_completion(
            _Classification, CLASSIFY_PROMPT, 'Words:\n' + '\n'.join(missing)
        )
        for item in clean_classification(parsed):
            key = item.pop('word').lower()
            if key in missing and key not in result:
                result[key] = item
                _cache_put(_cache_key('classify', key), 'classify', item)
    return result


def generate_reading(words, level, topic=''):
    """A short graded article that uses the given words."""
    words = sorted({' '.join(w.split()) for w in words if w.strip()}, key=str.lower)
    normalized = f'{"|".join(w.lower() for w in words)}|{level}|{topic.lower()}'
    key = _cache_key('reading', normalized)
    cached = _cache_get(key)
    if cached is not None:
        return {**cached, 'cached': True}

    user_msg = f'Level: {level}\nTopic: {topic or "any"}\nWords: {", ".join(words)}'
    parsed = _structured_completion(_Reading, READING_PROMPT, user_msg)
    result = clean_reading(parsed, words, level)
    _cache_put(key, 'reading', result)
    return {**result, 'cached': False}


# --- Validation / cleanup of model output ---


def _level(value):
    text = _text(value, 10).upper()
    return text if text in CEFR_LEVELS else ''


def _topic(value):
    text = ' '.join(_text(value, 60).split())
    for known in TOPICS:
        if known.lower() == text.lower():
            return known
    return text


def _family(values, word):
    # Drop the bare word itself; keep it as another part of speech, e.g. "budget (v)".
    return [f for f in _string_list(values, limit=6) if f.lower() != word.lower()]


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
        'level': _level(data.get('level')),
        'topic': _topic(data.get('topic')),
        'word_family': _family(data.get('word_family'), word),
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
                'level': _level(item.get('level')),
                'word_family': _family(item.get('word_family'), term),
            }
        )
        if len(words) == count:
            break
    if not words:
        raise LLMError('Model response did not include any words')
    topic = _topic(data.get('topic'))
    for word in words:
        word['topic'] = topic
    return {
        'name': _text(data.get('name'), 120) or 'AI list',
        'description': _text(data.get('description')),
        'topic': topic,
        'words': words,
    }


def clean_classification(data):
    if isinstance(data, BaseModel):
        data = data.model_dump()
    out = []
    for item in data.get('words') or []:
        term = ' '.join(_text(item.get('word'), 200).split())
        if term:
            out.append(
                {
                    'word': term,
                    'level': _level(item.get('level')),
                    'topic': _topic(item.get('topic')),
                    'word_family': _family(item.get('word_family'), term),
                }
            )
    return out


def clean_reading(data, words, level):
    if isinstance(data, BaseModel):
        data = data.model_dump()
    text = _text(data.get('text'), 6000)
    if not text:
        raise LLMError('Model response did not include a text')
    # Trust the text, not the model's claim, for which words were used.
    used = [w for w in words if word_pattern(w).search(text)]
    return {
        'title': _text(data.get('title'), 200) or 'Reading',
        'text': text,
        'level': level,
        'words': words,
        'used_words': used,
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
