import bcrypt
from sqlalchemy import Index, UniqueConstraint, func

from .clock import iso_utc, utcnow
from .extensions import db


class User(db.Model):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    is_verified = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    timezone = db.Column(db.String(64), nullable=False, default='UTC', server_default='UTC')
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

    def to_dict(self):
        return {
            'id': self.id,
            'email': self.email,
            'is_verified': bool(self.is_verified),
            'timezone': self.timezone or 'UTC',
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

    def to_dict(self, review=None):
        data = {
            'id': self.id,
            'list_id': self.list_id,
            'word': self.word,
            'definition': self.definition or '',
            'example': self.example or '',
            'is_favorite': bool(self.is_favorite),
            'is_learned': bool(self.is_learned),
            'created_at': iso_utc(self.created_at),
        }
        if review is not None:
            data['review_id'] = review.id
        return data


class Review(db.Model):
    __tablename__ = 'reviews'
    __table_args__ = (
        UniqueConstraint('user_id', 'word_id', name='uq_review_user_word'),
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
    ease = db.Column(db.Float, nullable=False, default=2.5)
    interval = db.Column(db.Integer, nullable=False, default=0)
    repetitions = db.Column(db.Integer, nullable=False, default=0)
    due_date = db.Column(db.DateTime, nullable=False, index=True)
    last_reviewed = db.Column(db.DateTime, nullable=True)

    user = db.relationship('User', back_populates='reviews')
    card = db.relationship('Word', back_populates='reviews')

    def to_dict(self):
        return {
            'id': self.id,
            'word_id': self.word_id,
            'ease': self.ease,
            'interval': self.interval,
            'repetitions': self.repetitions,
            'due_date': iso_utc(self.due_date),
            'last_reviewed': iso_utc(self.last_reviewed),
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
    quality = db.Column(db.Integer, nullable=False)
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
