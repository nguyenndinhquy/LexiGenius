import re
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    field_validator,
    model_validator,
)

from .models import CARD_TYPES, CEFR_LEVELS

EMAIL_PATTERN = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')


def validate_timezone_name(value: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError('Timezone must be a non-empty string')
    tz_name = value.strip()
    try:
        ZoneInfo(tz_name)
    except ZoneInfoNotFoundError as exc:
        raise ValueError(f'Unknown timezone: {tz_name}') from exc
    return tz_name


class AppBaseModel(BaseModel):
    model_config = ConfigDict(extra='ignore')


class RegisterRequest(AppBaseModel):
    email: str
    password: str
    timezone: str = 'UTC'

    @field_validator('email')
    @classmethod
    def check_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if not EMAIL_PATTERN.match(cleaned):
            raise ValueError('A valid email is required')
        return cleaned

    @field_validator('password')
    @classmethod
    def check_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError('Password must be at least 8 characters')
        if len(v.encode('utf-8')) > 72:
            raise ValueError('Password must be at most 72 bytes')
        return v

    @field_validator('timezone')
    @classmethod
    def check_timezone(cls, v: str) -> str:
        return validate_timezone_name(v)


class LoginRequest(AppBaseModel):
    email: str
    password: str

    @field_validator('email')
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


class UpdateProfileRequest(AppBaseModel):
    timezone: str | None = None
    daily_new_limit: int | None = Field(default=None, ge=0, le=500)
    card_types: list[str] | None = Field(default=None, max_length=len(CARD_TYPES))

    @field_validator('card_types')
    @classmethod
    def check_card_types(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        unknown = [t for t in v if t not in CARD_TYPES]
        if unknown:
            raise ValueError(f'Unknown card type: {unknown[0]}')
        if not v:
            raise ValueError('Choose at least one card type')
        return [t for t in CARD_TYPES if t in v]

    @field_validator('timezone')
    @classmethod
    def check_timezone(cls, v: str | None) -> str | None:
        return None if v is None else validate_timezone_name(v)

    @model_validator(mode='after')
    def require_any_field(self):
        if self.timezone is None and self.daily_new_limit is None and self.card_types is None:
            raise ValueError('Nothing to update')
        return self


def _validate_password_value(v: str) -> str:
    if len(v) < 8:
        raise ValueError('Password must be at least 8 characters')
    if len(v.encode('utf-8')) > 72:
        raise ValueError('Password must be at most 72 bytes')
    return v


class ChangePasswordRequest(AppBaseModel):
    current_password: str
    new_password: str

    @field_validator('new_password')
    @classmethod
    def check_new_password(cls, v: str) -> str:
        return _validate_password_value(v)


class EmailOnlyRequest(AppBaseModel):
    email: str

    @field_validator('email')
    @classmethod
    def check_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if not EMAIL_PATTERN.match(cleaned):
            raise ValueError('A valid email is required')
        return cleaned


class TokenOnlyRequest(AppBaseModel):
    token: str

    @field_validator('token')
    @classmethod
    def check_token(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError('Token is required')
        return cleaned


class ResetPasswordRequest(AppBaseModel):
    token: str
    new_password: str

    @field_validator('token')
    @classmethod
    def check_token(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError('Token is required')
        return cleaned

    @field_validator('new_password')
    @classmethod
    def check_new_password(cls, v: str) -> str:
        return _validate_password_value(v)


class VocabListCreateRequest(AppBaseModel):
    name: str
    description: str | None = ''

    @field_validator('name')
    @classmethod
    def check_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned or len(cleaned) > 120:
            raise ValueError('List name is required (max 120 characters)')
        return cleaned

    @field_validator('description')
    @classmethod
    def check_description(cls, v: str | None) -> str:
        if v is None:
            return ''
        cleaned = v.strip()
        if len(cleaned) > 2000:
            raise ValueError('Description is too long (max 2000 characters)')
        return cleaned


class VocabListUpdateRequest(AppBaseModel):
    name: str | None = None
    description: str | None = None

    @field_validator('name')
    @classmethod
    def check_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned or len(cleaned) > 120:
            raise ValueError('List name is required (max 120 characters)')
        return cleaned

    @field_validator('description')
    @classmethod
    def check_description(cls, v: str | None) -> str | None:
        if v is None:
            return ''
        cleaned = v.strip()
        if len(cleaned) > 2000:
            raise ValueError('Description is too long (max 2000 characters)')
        return cleaned

    @model_validator(mode='after')
    def require_any_field(self):
        if not self.model_fields_set:
            raise ValueError('Nothing to update')
        if 'name' in self.model_fields_set and self.name is None:
            raise ValueError('List name is required')
        return self


def _clean_term(v: str | None) -> str | None:
    if v is None:
        return None
    cleaned = v.strip()
    if not cleaned or len(cleaned) > 200:
        raise ValueError('Word is required (max 200 characters)')
    return cleaned


def _clean_long_text(v: str | None) -> str:
    if v is None:
        return ''
    cleaned = v.strip()
    if len(cleaned) > 5000:
        raise ValueError('Text field is too long (max 5000 characters)')
    return cleaned


def _clean_word_list(v: list[str] | None) -> list[str]:
    out = []
    seen = set()
    for item in v or []:
        if not isinstance(item, str):
            raise ValueError('Synonyms, antonyms and word forms must be strings')
        text = item.strip()[:100]
        if text and text.lower() not in seen:
            seen.add(text.lower())
            out.append(text)
    if len(out) > 20:
        raise ValueError('At most 20 synonyms, antonyms or word forms')
    return out


class QuizQuestionInput(AppBaseModel):
    question: str
    options: list[str]
    answer_index: int
    explanation: str | None = ''

    @field_validator('question')
    @classmethod
    def check_question(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned or len(cleaned) > 1000:
            raise ValueError('Question text is required (max 1000 characters)')
        return cleaned

    @field_validator('options')
    @classmethod
    def check_options(cls, v: list[str]) -> list[str]:
        cleaned = [o.strip()[:300] for o in v if isinstance(o, str)]
        if not 2 <= len(cleaned) <= 6 or not all(cleaned):
            raise ValueError('A question needs 2 to 6 non-empty options')
        return cleaned

    @field_validator('explanation')
    @classmethod
    def check_explanation(cls, v: str | None) -> str:
        return (v or '').strip()[:2000]

    @model_validator(mode='after')
    def check_answer(self):
        if not 0 <= self.answer_index < len(self.options):
            raise ValueError('answer_index must point at one of the options')
        return self


WORD_TEXT_FIELDS = ('definition', 'example', 'ipa', 'meaning_vi', 'mnemonic', 'level', 'topic')
WORD_LIST_FIELDS = ('synonyms', 'antonyms', 'word_family')
WORD_FIELDS = ('word', *WORD_TEXT_FIELDS, *WORD_LIST_FIELDS, 'questions', 'is_favorite', 'is_learned')


def clean_level(v: str | None) -> str:
    """'' or one of the CEFR levels, case-insensitive."""
    cleaned = (v or '').strip().upper()
    if cleaned and cleaned not in CEFR_LEVELS:
        raise ValueError('level must be one of ' + ', '.join(CEFR_LEVELS))
    return cleaned


def clean_topic(v: str | None) -> str:
    cleaned = ' '.join((v or '').split())
    if len(cleaned) > 60:
        raise ValueError('Topic is too long (max 60 characters)')
    return cleaned


class _WordFieldsMixin(AppBaseModel):
    @field_validator('word', check_fields=False)
    @classmethod
    def check_word(cls, v: str | None) -> str | None:
        return _clean_term(v)

    @field_validator(*WORD_TEXT_FIELDS, check_fields=False)
    @classmethod
    def check_text(cls, v: str | None) -> str:
        return _clean_long_text(v)

    @field_validator('level', check_fields=False)
    @classmethod
    def check_level(cls, v: str | None) -> str:
        return clean_level(v)

    @field_validator('topic', check_fields=False)
    @classmethod
    def check_topic(cls, v: str | None) -> str:
        return clean_topic(v)

    @field_validator(*WORD_LIST_FIELDS, check_fields=False)
    @classmethod
    def check_lists(cls, v: list[str] | None) -> list[str]:
        return _clean_word_list(v)


class WordCreateRequest(_WordFieldsMixin):
    word: str
    definition: str | None = ''
    example: str | None = ''
    ipa: str | None = ''
    meaning_vi: str | None = ''
    mnemonic: str | None = ''
    level: str | None = ''
    topic: str | None = ''
    word_family: list[str] | None = None
    synonyms: list[str] | None = None
    antonyms: list[str] | None = None
    questions: list[QuizQuestionInput] | None = Field(default=None, max_length=10)
    is_favorite: StrictBool = False
    is_learned: StrictBool = False


class WordUpdateRequest(_WordFieldsMixin):
    word: str | None = None
    definition: str | None = None
    example: str | None = None
    ipa: str | None = None
    meaning_vi: str | None = None
    mnemonic: str | None = None
    level: str | None = None
    topic: str | None = None
    word_family: list[str] | None = None
    synonyms: list[str] | None = None
    antonyms: list[str] | None = None
    questions: list[QuizQuestionInput] | None = Field(default=None, max_length=10)
    is_favorite: StrictBool | None = None
    is_learned: StrictBool | None = None

    @model_validator(mode='after')
    def require_any_field(self):
        if not (self.model_fields_set & set(WORD_FIELDS)):
            raise ValueError('Nothing to update')
        if 'word' in self.model_fields_set and self.word is None:
            raise ValueError('Word is required')
        if 'is_favorite' in self.model_fields_set and self.is_favorite is None:
            raise ValueError('is_favorite must be a boolean')
        if 'is_learned' in self.model_fields_set and self.is_learned is None:
            raise ValueError('is_learned must be a boolean')
        return self


class BulkWordsRequest(AppBaseModel):
    words: list[WordCreateRequest] = Field(min_length=1, max_length=500)


class ReviewGradeRequest(AppBaseModel):
    """FSRS rating 1-4 (Again/Hard/Good/Easy). Legacy SM-2 ``quality`` 0-5 is still accepted."""

    rating: int | None = None
    quality: int | None = None

    @field_validator('rating', 'quality', mode='before')
    @classmethod
    def check_int(cls, v):
        if v is None:
            return None
        if isinstance(v, bool):
            raise ValueError('must be an integer')
        if isinstance(v, float) and v.is_integer():
            v = int(v)
        if not isinstance(v, int):
            raise ValueError('must be an integer')
        return v

    @model_validator(mode='after')
    def check_one(self):
        if self.rating is not None:
            if not 1 <= self.rating <= 4:
                raise ValueError('rating must be an integer from 1 to 4')
        elif self.quality is not None:
            if not 0 <= self.quality <= 5:
                raise ValueError('quality must be an integer from 0 to 5')
        else:
            raise ValueError('rating is required')
        return self


class AIGenerateRequest(AppBaseModel):
    word: str

    @field_validator('word')
    @classmethod
    def check_word(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned or len(cleaned) > 200:
            raise ValueError('Word is required (max 200 characters)')
        return cleaned


class AIClassifyRequest(AppBaseModel):
    list_id: int


class AITopicListRequest(AppBaseModel):
    topic: str
    count: int = Field(default=10, ge=3, le=30)
    level: str = 'intermediate'

    @field_validator('topic')
    @classmethod
    def check_topic(cls, v: str) -> str:
        cleaned = ' '.join(v.split())
        if not cleaned or len(cleaned) > 120:
            raise ValueError('Topic is required (max 120 characters)')
        return cleaned

    @field_validator('level')
    @classmethod
    def check_level(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in {'beginner', 'intermediate', 'advanced'}:
            raise ValueError('level must be beginner, intermediate or advanced')
        return cleaned


class PaginationParams(AppBaseModel):
    limit: int = Field(default=50, ge=1, le=200)
    offset: int = Field(default=0, ge=0)
