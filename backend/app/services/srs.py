"""FSRS spaced repetition (via the ``fsrs`` package).

Cards are stored with naive UTC datetimes; FSRS needs timezone-aware ones, so
conversion happens here and nowhere else.
"""

from datetime import datetime, timezone

from fsrs import Card, Rating, Scheduler, State

from ..clock import utcnow

AGAIN, HARD, GOOD, EASY = (int(r) for r in (Rating.Again, Rating.Hard, Rating.Good, Rating.Easy))
RATINGS = (AGAIN, HARD, GOOD, EASY)
# Review.state values (FSRS State): 1 learning, 2 review, 3 relearning.
REVIEW_STATE = int(State.Review)

_scheduler = Scheduler(desired_retention=0.9, enable_fuzzing=True)
# Previews are shown on the grade buttons; without fuzz they are stable.
_preview_scheduler = Scheduler(desired_retention=0.9, enable_fuzzing=False)


def quality_to_rating(quality):
    """Map a legacy SM-2 quality (0-5) to an FSRS rating (1-4)."""
    if quality <= 2:
        return AGAIN
    if quality == 3:
        return HARD
    if quality == 4:
        return GOOD
    return EASY


def _aware(value):
    if value is None:
        return None
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


def _naive(value: datetime):
    return value.astimezone(timezone.utc).replace(tzinfo=None)


def to_card(review, now=None):
    is_new = review.last_reviewed is None
    state = State.Learning if is_new else State(review.state or 1)
    # FSRS needs a step for (re)learning cards and none for cards in Review.
    step = None if state == State.Review else (0 if is_new else (review.step or 0))
    return Card(
        card_id=review.id or 1,
        state=state,
        step=step,
        stability=None if is_new else review.stability,
        difficulty=None if is_new else review.difficulty,
        due=_aware(review.due_date or now or utcnow()),
        last_review=_aware(review.last_reviewed),
    )


def apply_rating(review, rating, reviewed_at=None):
    """Update ``review`` in place with the FSRS result of ``rating``. Returns the review."""
    if rating not in RATINGS:
        raise ValueError('rating must be an integer from 1 to 4')
    reviewed_at = reviewed_at or utcnow()
    card, _log = _scheduler.review_card(to_card(review, reviewed_at), Rating(rating), _aware(reviewed_at))

    review.state = int(card.state)
    review.step = card.step
    review.stability = card.stability
    review.difficulty = card.difficulty
    review.due_date = _naive(card.due)
    review.last_reviewed = reviewed_at
    review.interval = max(0, (card.due - _aware(reviewed_at)).days)
    if rating == AGAIN:
        review.repetitions = 0
    else:
        review.repetitions = (review.repetitions or 0) + 1
    return review


def preview_intervals(review, now=None):
    """Seconds until the card would be due again for each rating, keyed by rating."""
    now = now or utcnow()
    card = to_card(review, now)
    result = {}
    for rating in RATINGS:
        next_card, _ = _preview_scheduler.review_card(card, Rating(rating), _aware(now))
        result[str(rating)] = max(0, int((next_card.due - _aware(now)).total_seconds()))
    return result


def retrievability(review, now=None):
    if review.last_reviewed is None or review.stability is None:
        return None
    return _scheduler.get_card_retrievability(to_card(review), _aware(now or utcnow()))
