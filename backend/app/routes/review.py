from flask import Blueprint, jsonify

from ..clock import utcnow
from ..extensions import db
from ..http import json_error, read_json
from ..models import Review, ReviewLog
from ..services.anki_algorithm import apply_sm2
from .auth import login_required

review_bp = Blueprint('review', __name__)


def _parse_quality(value):
    if isinstance(value, bool):
        return None
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    if not isinstance(value, int) or value < 0 or value > 5:
        return None
    return value


@review_bp.get('/due')
@login_required
def due_reviews(user):
    reviews = (
        Review.query.filter(Review.user_id == user.id, Review.due_date <= utcnow())
        .order_by(Review.due_date.asc(), Review.id.asc())
        .all()
    )
    return jsonify(reviews=[review.to_dict() for review in reviews])


@review_bp.post('/<int:review_id>')
@login_required
def grade_review(user, review_id):
    review = db.session.get(Review, review_id)
    if review is None or review.user_id != user.id:
        return json_error('Review not found', 404)

    data = read_json()
    if data is None:
        return json_error('JSON object is required', 400)
    quality = _parse_quality(data.get('quality'))
    if quality is None:
        return json_error('quality must be an integer from 0 to 5', 400)

    updated = apply_sm2(
        review.ease,
        review.interval,
        review.repetitions,
        quality,
    )
    review.ease = updated['ease']
    review.interval = updated['interval']
    review.repetitions = updated['repetitions']
    review.due_date = updated['due_date']
    review.last_reviewed = updated['last_reviewed']
    if review.card is not None:
        review.card.is_learned = quality >= 3
    db.session.add(
        ReviewLog(
            user_id=user.id,
            review_id=review.id,
            word_id=review.word_id,
            quality=quality,
            passed=quality >= 3,
            reviewed_at=updated['last_reviewed'],
        )
    )
    db.session.commit()
    return jsonify(review=review.to_dict())
