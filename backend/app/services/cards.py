"""Card types: which flashcards a word produces, and creating the missing ones.

A word can be studied in several directions (see docs/flashcard-methods.md). Each
direction is its own Review row with its own FSRS schedule. Rows are created lazily,
the first time the user studies, so words added by import, sample decks or before a
card type was switched on get their cards too.
"""

from sqlalchemy import and_, exists, false, func, or_, true
from sqlalchemy.orm import aliased

from ..clock import utcnow
from ..extensions import db
from ..models import Review, VocabList, Word


def eligible_clause(card_type):
    """SQL condition on Word: the word has what this card type needs."""
    if card_type == 'production':
        # The prompt is the Vietnamese meaning or the definition.
        return or_(Word.meaning_vi != '', Word.definition != '')
    if card_type == 'cloze':
        # The example sentence must contain the word, so it can be blanked out.
        return and_(
            Word.example != '',
            func.lower(Word.example).contains(func.lower(Word.word)),
        )
    if card_type in ('recognition', 'listening'):
        return true()
    return false()


def enabled_clause(user):
    """SQL condition on Review joined with Word: an enabled, still-eligible card."""
    return or_(
        *(and_(Review.card_type == t, eligible_clause(t)) for t in user.card_types)
    )


def ensure_cards(user):
    """Create the missing cards of every enabled type for the user's words."""
    now = utcnow()
    created = 0
    for card_type in user.card_types:
        existing = aliased(Review)
        word_ids = [
            word_id
            for (word_id,) in db.session.query(Word.id)
            .join(VocabList, Word.list_id == VocabList.id)
            .filter(
                VocabList.user_id == user.id,
                eligible_clause(card_type),
                ~exists().where(
                    existing.user_id == user.id,
                    existing.word_id == Word.id,
                    existing.card_type == card_type,
                ),
            )
        ]
        db.session.add_all(
            Review(
                user_id=user.id,
                word_id=word_id,
                card_type=card_type,
                ease=2.5,
                interval=0,
                repetitions=0,
                state=1,
                step=0,
                lapses=0,
                due_date=now,
            )
            for word_id in word_ids
        )
        created += len(word_ids)
    if created:
        db.session.commit()
    return created
