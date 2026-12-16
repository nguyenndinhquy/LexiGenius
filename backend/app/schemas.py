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
    timezone: str

    @field_validator('timezone')
    @classmethod
    def check_timezone(cls, v: str) -> str:
        return validate_timezone_name(v)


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


class WordCreateRequest(AppBaseModel):
    word: str
    definition: str | None = ''
    example: str | None = ''
    is_favorite: StrictBool = False
    is_learned: StrictBool = False

    @field_validator('word')
    @classmethod
    def check_word(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned or len(cleaned) > 200:
            raise ValueError('Word is required (max 200 characters)')
        return cleaned

    @field_validator('definition', 'example')
    @classmethod
    def check_optional_text(cls, v: str | None) -> str:
        if v is None:
            return ''
        cleaned = v.strip()
        if len(cleaned) > 5000:
            raise ValueError('Definition or example is too long (max 5000 characters)')
        return cleaned


class WordUpdateRequest(AppBaseModel):
    word: str | None = None
    definition: str | None = None
    example: str | None = None
    is_favorite: StrictBool | None = None
    is_learned: StrictBool | None = None

    @field_validator('word')
    @classmethod
    def check_word(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned or len(cleaned) > 200:
            raise ValueError('Word is required (max 200 characters)')
        return cleaned

    @field_validator('definition', 'example')
    @classmethod
    def check_optional_text(cls, v: str | None) -> str | None:
        if v is None:
            return ''
        cleaned = v.strip()
        if len(cleaned) > 5000:
            raise ValueError('Definition or example is too long (max 5000 characters)')
        return cleaned

    @model_validator(mode='after')
    def require_any_field(self):
        allowed = {'word', 'definition', 'example', 'is_favorite', 'is_learned'}
        if not (self.model_fields_set & allowed):
            raise ValueError('Nothing to update')
        if 'word' in self.model_fields_set and self.word is None:
            raise ValueError('Word is required')
        if 'is_favorite' in self.model_fields_set and self.is_favorite is None:
            raise ValueError('is_favorite must be a boolean')
        if 'is_learned' in self.model_fields_set and self.is_learned is None:
            raise ValueError('is_learned must be a boolean')
        return self


class ReviewGradeRequest(AppBaseModel):
    quality: int

    @field_validator('quality', mode='before')
    @classmethod
    def check_quality(cls, v):
        if isinstance(v, bool):
            raise ValueError('quality must be an integer from 0 to 5')
        if isinstance(v, float) and v.is_integer():
            v = int(v)
        if not isinstance(v, int) or v < 0 or v > 5:
            raise ValueError('quality must be an integer from 0 to 5')
        return v


class AIGenerateRequest(AppBaseModel):
    word: str

    @field_validator('word')
    @classmethod
    def check_word(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned or len(cleaned) > 200:
            raise ValueError('Word is required (max 200 characters)')
        return cleaned


class PaginationParams(AppBaseModel):
    limit: int = Field(default=50, ge=1, le=200)
    offset: int = Field(default=0, ge=0)
