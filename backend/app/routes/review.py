from flask import Blueprint, jsonify

from ..clock import utcnow
from ..extensions import db
from ..http import json_error, pagination_meta, parse_pagination, parse_schema
from ..models import Review, ReviewLog
from ..schemas import ReviewGradeRequest
from ..services.anki_algorithm import apply_sm2
from .auth import login_required

review_bp = Blueprint('review', __name__)


@review_bp.get('/due')
@login_required
def due_reviews(user):
    params, err = parse_pagination()
    if err is not None:
        return err

    base_query = Review.query.filter(
        Review.user_id == user.id,
        Review.due_date <= utcnow(),
    )
    total = base_query.count()
    reviews = (
        base_query.order_by(Review.due_date.asc(), Review.id.asc())
        .offset(params.offset)
        .limit(params.limit)
        .all()
    )
    return jsonify(
        reviews=[review.to_dict() for review in reviews],
        pagination=pagination_meta(total, params),
    )


@review_bp.post('/<int:review_id>')
@login_required
def grade_review(user, review_id):
    review = db.session.get(Review, review_id)
    if review is None or review.user_id != user.id:
        return json_error('Review not found', 404)

    payload, err = parse_schema(ReviewGradeRequest)
    if err is not None:
        return err

    updated = apply_sm2(
        review.ease,
        review.interval,
        review.repetitions,
        payload.quality,
    )
    review.ease = updated['ease']
    review.interval = updated['interval']
    review.repetitions = updated['repetitions']
    review.due_date = updated['due_date']
    review.last_reviewed = updated['last_reviewed']
    if review.card is not None:
        review.card.is_learned = payload.quality >= 3
    db.session.add(
        ReviewLog(
            user_id=user.id,
            review_id=review.id,
            word_id=review.word_id,
            quality=payload.quality,
            passed=payload.quality >= 3,
            reviewed_at=updated['last_reviewed'],
        )
    )
    db.session.commit()
    return jsonify(review=review.to_dict())
