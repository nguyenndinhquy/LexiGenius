import bcrypt
from sqlalchemy import Index, UniqueConstraint, func

from .clock import iso_utc, utcnow
from .extensions import db

# Kinds of flashcard a word can produce; each has its own FSRS schedule.
# recognition: word -> meaning; production: meaning -> type the word;
# cloze: example sentence with the word blanked; listening: hear the word -> type it.
CARD_TYPES = ('recognition', 'production', 'cloze', 'listening')
DEFAULT_CARD_TYPES = ('recognition', 'production')
# A card forgotten this many times after it was learned is a "leech" (Anki's default).
LEECH_THRESHOLD = 8

# Common European Framework levels, easiest first.
CEFR_LEVELS = ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')
# Topics the AI picks from, so lists group cleanly. Users may still type their own.
TOPICS = (
    'Daily life',
    'Food & drink',
    'Home',
    'Travel',
    'Work & business',
    'Money & finance',
    'Education',
    'Science',
    'Technology',
    'Health',
    'Environment',
    'Society',
    'Politics & law',
    'Arts & culture',
    'Media',
    'Sports',
    'Feelings & personality',
    'Relationships',
    'Academic',
)


class User(db.Model):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    is_verified = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    timezone = db.Column(db.String(64), nullable=False, default='UTC', server_default='UTC')
    daily_new_limit = db.Column(db.Integer, nullable=False, default=20, server_default='20')
    # Comma-separated subset of CARD_TYPES the user studies.
    card_types_raw = db.Column(
        'card_types',
        db.String(100),
        nullable=False,
        default=','.join(DEFAULT_CARD_TYPES),
        server_default=','.join(DEFAULT_CARD_TYPES),
    )
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    lists = db.relationship(
        'VocabList',
        back_populates='owner',
        cascade='all, delete-orphan',
    )
    reviews = db.relationship(
        'Review',
        back_populates='user',
        cascade='all, delete-orphan',
    )

    def set_password(self, password):
        hashed = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
        self.password_hash = hashed.decode('utf-8')

    def check_password(self, password):
        if not self.password_hash:
            return False
        try:
            return bcrypt.checkpw(
                password.encode('utf-8'),
                self.password_hash.encode('utf-8'),
            )
        except (ValueError, TypeError):
            return False

    @property
    def card_types(self):
        chosen = {t for t in (self.card_types_raw or '').split(',') if t in CARD_TYPES}
        return [t for t in CARD_TYPES if t in chosen] or list(DEFAULT_CARD_TYPES)

    @card_types.setter
    def card_types(self, values):
        chosen = {t for t in values or () if t in CARD_TYPES}
        self.card_types_raw = ','.join(t for t in CARD_TYPES if t in chosen)

    def to_dict(self):
        return {
            'id': self.id,
            'email': self.email,
            'is_verified': bool(self.is_verified),
            'timezone': self.timezone or 'UTC',
            'daily_new_limit': int(self.daily_new_limit if self.daily_new_limit is not None else 20),
            'card_types': self.card_types,
            'created_at': iso_utc(self.created_at),
        }


class VocabList(db.Model):
    __tablename__ = 'vocab_lists'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey('users.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    name = db.Column(db.String(120), nullable=False)
    description = db.Column(db.Text, nullable=False, default='')
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    owner = db.relationship('User', back_populates='lists')
    words = db.relationship(
        'Word',
        back_populates='vocab_list',
        cascade='all, delete-orphan',
    )

    def to_dict(self, word_count=None):
        if word_count is None:
            word_count = (
                db.session.query(func.count(Word.id))
                .filter(Word.list_id == self.id)
                .scalar()
                or 0
            )
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description or '',
            'word_count': int(word_count),
            'created_at': iso_utc(self.created_at),
        }


class Word(db.Model):
    __tablename__ = 'words'

    id = db.Column(db.Integer, primary_key=True)
    list_id = db.Column(
        db.Integer,
        db.ForeignKey('vocab_lists.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    word = db.Column(db.String(200), nullable=False)
    definition = db.Column(db.Text, nullable=False, default='')
    example = db.Column(db.Text, nullable=False, default='')
    ipa = db.Column(db.String(120), nullable=False, default='', server_default='')
    meaning_vi = db.Column(db.Text, nullable=False, default='', server_default='')
    # A memory hook (keyword method / personal association), shown on the card's back.
    mnemonic = db.Column(db.Text, nullable=False, default='', server_default='')
    # CEFR level (A1-C2), or '' when unknown.
    level = db.Column(db.String(2), nullable=False, default='', server_default='')
    topic = db.Column(db.String(60), nullable=False, default='', server_default='')
    # Other forms of the word, e.g. ["decide (v)", "decision (n)", "decisive (adj)"].
    word_family = db.Column(db.JSON, nullable=False, default=list, server_default='[]')
    synonyms = db.Column(db.JSON, nullable=False, default=list)
    antonyms = db.Column(db.JSON, nullable=False, default=list)
    is_favorite = db.Column(db.Boolean, nullable=False, default=False)
    is_learned = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    __table_args__ = (
        Index('ix_words_lower_word', func.lower(word)),
    )

    vocab_list = db.relationship('VocabList', back_populates='words')
    reviews = db.relationship(
        'Review',
        back_populates='card',
        cascade='all, delete-orphan',
    )
    questions = db.relationship(
        'QuizQuestion',
        back_populates='word',
        cascade='all, delete-orphan',
        order_by='QuizQuestion.id',
    )

    def to_dict(self, review=None):
        data = {
            'id': self.id,
            'list_id': self.list_id,
            'word': self.word,
            'definition': self.definition or '',
            'example': self.example or '',
            'ipa': self.ipa or '',
            'meaning_vi': self.meaning_vi or '',
            'mnemonic': self.mnemonic or '',
            'level': self.level or '',
            'topic': self.topic or '',
            'word_family': list(self.word_family or []),
            'synonyms': list(self.synonyms or []),
            'antonyms': list(self.antonyms or []),
            'questions': [q.to_dict() for q in self.questions],
            'is_favorite': bool(self.is_favorite),
            'is_learned': bool(self.is_learned),
            'created_at': iso_utc(self.created_at),
        }
        if review is not None:
            data['review_id'] = review.id
        return data


class QuizQuestion(db.Model):
    """A saved multiple-choice question about a word (usually AI-generated)."""

    __tablename__ = 'quiz_questions'

    id = db.Column(db.Integer, primary_key=True)
    word_id = db.Column(
        db.Integer,
        db.ForeignKey('words.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    question = db.Column(db.Text, nullable=False)
    options = db.Column(db.JSON, nullable=False, default=list)
    answer_index = db.Column(db.Integer, nullable=False, default=0)
    explanation = db.Column(db.Text, nullable=False, default='', server_default='')
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    word = db.relationship('Word', back_populates='questions')

    def to_dict(self):
        return {
            'id': self.id,
            'question': self.question,
            'options': list(self.options or []),
            'answer_index': self.answer_index,
            'explanation': self.explanation or '',
        }


class Review(db.Model):
    __tablename__ = 'reviews'
    __table_args__ = (
        UniqueConstraint('user_id', 'word_id', 'card_type', name='uq_review_user_word_type'),
        Index('ix_reviews_user_due_date', 'user_id', 'due_date'),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey('users.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    word_id = db.Column(
        db.Integer,
        db.ForeignKey('words.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    card_type = db.Column(
        db.String(16), nullable=False, default='recognition', server_default='recognition'
    )
    ease = db.Column(db.Float, nullable=False, default=2.5)
    interval = db.Column(db.Integer, nullable=False, default=0)
    repetitions = db.Column(db.Integer, nullable=False, default=0)
    due_date = db.Column(db.DateTime, nullable=False, index=True)
    last_reviewed = db.Column(db.DateTime, nullable=True)
    # FSRS memory state. state: 1=learning, 2=review, 3=relearning (fsrs.State).
    # A card that has never been reviewed has last_reviewed = NULL.
    state = db.Column(db.Integer, nullable=False, default=1, server_default='1')
    step = db.Column(db.Integer, nullable=True, default=0)
    stability = db.Column(db.Float, nullable=True)
    difficulty = db.Column(db.Float, nullable=True)
    # Times the card was forgotten (rated Again) after reaching the Review state.
    lapses = db.Column(db.Integer, nullable=False, default=0, server_default='0')

    user = db.relationship('User', back_populates='reviews')
    card = db.relationship('Word', back_populates='reviews')

    def to_dict(self):
        return {
            'id': self.id,
            'word_id': self.word_id,
            'card_type': self.card_type or 'recognition',
            'ease': self.ease,
            'interval': self.interval,
            'repetitions': self.repetitions,
            'due_date': iso_utc(self.due_date),
            'last_reviewed': iso_utc(self.last_reviewed),
            'is_new': self.last_reviewed is None,
            'state': self.state,
            'stability': self.stability,
            'difficulty': self.difficulty,
            'lapses': int(self.lapses or 0),
            'is_leech': int(self.lapses or 0) >= LEECH_THRESHOLD,
            'word': self.card.to_dict() if self.card is not None else None,
        }


class ReviewLog(db.Model):
    __tablename__ = 'review_logs'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey('users.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    review_id = db.Column(
        db.Integer,
        db.ForeignKey('reviews.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    word_id = db.Column(
        db.Integer,
        db.ForeignKey('words.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    quality = db.Column(db.Integer, nullable=True)
    rating = db.Column(db.Integer, nullable=True)
    # Card state before this review (fsrs.State) and whether it was a new card.
    state = db.Column(db.Integer, nullable=True)
    was_new = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    passed = db.Column(db.Boolean, nullable=False)
    reviewed_at = db.Column(db.DateTime, nullable=False, default=utcnow, index=True)


class TokenBlocklist(db.Model):
    __tablename__ = 'token_blocklist'

    id = db.Column(db.Integer, primary_key=True)
    jti = db.Column(db.String(64), nullable=False, unique=True, index=True)
    token_type = db.Column(db.String(16), nullable=False)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey('users.id', ondelete='CASCADE'),
        nullable=True,
        index=True,
    )
    revoked_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    expires_at = db.Column(db.DateTime, nullable=True, index=True)


class AccountToken(db.Model):
    __tablename__ = 'account_tokens'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey('users.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    token_hash = db.Column(db.String(64), nullable=False, unique=True, index=True)
    purpose = db.Column(db.String(32), nullable=False, index=True)
    expires_at = db.Column(db.DateTime, nullable=False, index=True)
    used_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    user = db.relationship('User')


class AiCache(db.Model):
    """Shared cache of AI results. Content is word-level, not user-specific."""

    __tablename__ = 'ai_cache'

    id = db.Column(db.Integer, primary_key=True)
    cache_key = db.Column(db.String(64), nullable=False, unique=True, index=True)
    kind = db.Column(db.String(32), nullable=False)
    payload = db.Column(db.JSON, nullable=False)
    hits = db.Column(db.Integer, nullable=False, default=0, server_default='0')
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
