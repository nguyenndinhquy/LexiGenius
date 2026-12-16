from datetime import timedelta

from flask import Blueprint, jsonify, request
from sqlalchemy import case, func
from sqlalchemy.orm import selectinload

from ..clock import utcnow
from ..extensions import db
from ..http import json_error, pagination_meta, parse_pagination, parse_schema
from ..models import Review, ReviewLog, VocabList, Word
from ..schemas import ReviewGradeRequest
from ..services.dates import (
    as_date,
    local_date_expr,
    local_day_start_utc,
    local_now,
    resolve_timezone,
)
from ..services.srs import AGAIN, apply_rating, preview_intervals, quality_to_rating
from .auth import login_required

review_bp = Blueprint('review', __name__)


def _new_cards_introduced_since(user, since_utc):
    """How many cards had their very first review at or after ``since_utc``."""
    return (
        db.session.query(func.count(ReviewLog.id))
        .filter(
            ReviewLog.user_id == user.id,
            ReviewLog.was_new.is_(True),
            ReviewLog.reviewed_at >= since_utc,
        )
        .scalar()
        or 0
    )


def _user_reviews(user, list_id):
    query = Review.query.filter(Review.user_id == user.id)
    if list_id is not None:
        query = query.join(Word, Review.word_id == Word.id).filter(Word.list_id == list_id)
    return query


def _review_payload(review, now):
    data = review.to_dict()
    data['intervals'] = preview_intervals(review, now)
    return data


@review_bp.get('/due')
@login_required
def due_reviews(user):
    """Cards to study now: due reviews first, then new cards up to the daily limit.

    Query: ``list_id`` (study one list only), ``limit``/``offset`` (pagination).
    """
    params, err = parse_pagination()
    if err is not None:
        return err
    list_id = request.args.get('list_id', type=int)
    if list_id is not None:
        owned = db.session.get(VocabList, list_id)
        if owned is None or owned.user_id != user.id:
            return json_error('List not found', 404)
    try:
        tz_name = resolve_timezone(user)
    except ValueError as exc:
        return json_error(str(exc), 400)

    now = utcnow()
    today_start = local_day_start_utc(tz_name, local_now(tz_name).date())
    new_limit = user.daily_new_limit if user.daily_new_limit is not None else 20
    new_remaining = max(0, new_limit - _new_cards_introduced_since(user, today_start))

    due_query = _user_reviews(user, list_id).filter(
        Review.last_reviewed.isnot(None),
        Review.due_date <= now,
    )
    new_query = _user_reviews(user, list_id).filter(Review.last_reviewed.is_(None))

    due_total = due_query.count()
    new_available = new_query.count()
    new_total = min(new_available, new_remaining)
    total = due_total + new_total

    reviews = []
    if params.offset < due_total:
        reviews = (
            due_query.options(selectinload(Review.card).selectinload(Word.questions))
            .order_by(Review.due_date.asc(), Review.id.asc())
            .offset(params.offset)
            .limit(params.limit)
            .all()
        )
    slots = params.limit - len(reviews)
    new_offset = max(0, params.offset - due_total)
    if slots > 0 and new_offset < new_total:
        reviews += (
            new_query.options(selectinload(Review.card).selectinload(Word.questions))
            .order_by(Review.id.asc())
            .offset(new_offset)
            .limit(min(slots, new_total - new_offset))
            .all()
        )

    return jsonify(
        reviews=[_review_payload(r, now) for r in reviews],
        counts={
            'due': due_total,
            'new': new_total,
            'new_available': new_available,
            'new_limit': new_limit,
            'new_remaining_today': new_remaining,
        },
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

    rating = payload.rating if payload.rating is not None else quality_to_rating(payload.quality)
    was_new = review.last_reviewed is None
    state_before = review.state
    now = utcnow()
    apply_rating(review, rating, now)

    passed = rating != AGAIN
    if review.card is not None:
        review.card.is_learned = passed
    db.session.add(
        ReviewLog(
            user_id=user.id,
            review_id=review.id,
            word_id=review.word_id,
            quality=payload.quality,
            rating=rating,
            state=None if was_new else state_before,
            was_new=was_new,
            passed=passed,
            reviewed_at=now,
        )
    )
    db.session.commit()
    # Intervals let the client re-queue short-interval (learning) cards within the session.
    return jsonify(review=_review_payload(review, now))


@review_bp.get('/stats')
@login_required
def progress_stats(user):
    """Progress charts: daily review heatmap, retention, and due-card forecast.

    Query: ``days`` of history (7-366, default 365), ``forecast_days`` (1-90, default 30).
    """
    try:
        tz_name = resolve_timezone(user)
        days = max(7, min(366, int(request.args.get('days', 365))))
        forecast_days = max(1, min(90, int(request.args.get('forecast_days', 30))))
    except ValueError as exc:
        return json_error(str(exc), 400)

    now = utcnow()
    now_local = local_now(tz_name)
    today = now_local.date()
    history_start = local_day_start_utc(tz_name, today - timedelta(days=days - 1))

    day_expr = local_date_expr(ReviewLog.reviewed_at, tz_name, now_local)
    rows = (
        db.session.query(
            day_expr,
            func.count(ReviewLog.id),
            func.coalesce(func.sum(case((ReviewLog.passed.is_(True), 1), else_=0)), 0),
        )
        .filter(ReviewLog.user_id == user.id, ReviewLog.reviewed_at >= history_start)
        .group_by(day_expr)
        .all()
    )
    heatmap = sorted(
        (
            {'date': as_date(day).isoformat(), 'count': int(count), 'passed': int(passed)}
            for day, count, passed in rows
        ),
        key=lambda item: item['date'],
    )

    # Retention = share of mature-card reviews (card was in Review state) that were recalled.
    retention_since = now - timedelta(days=30)
    mature_total, mature_passed = (
        db.session.query(
            func.count(ReviewLog.id),
            func.coalesce(func.sum(case((ReviewLog.passed.is_(True), 1), else_=0)), 0),
        )
        .filter(
            ReviewLog.user_id == user.id,
            ReviewLog.state == 2,
            ReviewLog.reviewed_at >= retention_since,
        )
        .one()
    )
    all_total, all_passed = (
        db.session.query(
            func.count(ReviewLog.id),
            func.coalesce(func.sum(case((ReviewLog.passed.is_(True), 1), else_=0)), 0),
        )
        .filter(ReviewLog.user_id == user.id, ReviewLog.reviewed_at >= retention_since)
        .one()
    )

    # Forecast: cards (already studied) falling due on each upcoming local day.
    forecast_end = local_day_start_utc(tz_name, today + timedelta(days=forecast_days))
    due_expr = local_date_expr(Review.due_date, tz_name, now_local)
    started = Review.query.filter(
        Review.user_id == user.id, Review.last_reviewed.isnot(None)
    )
    overdue = started.filter(Review.due_date <= now).count()
    forecast_rows = (
        db.session.query(due_expr, func.count(Review.id))
        .filter(
            Review.user_id == user.id,
            Review.last_reviewed.isnot(None),
            Review.due_date > now,
            Review.due_date < forecast_end,
        )
        .group_by(due_expr)
        .all()
    )
    by_day = {as_date(day): int(count) for day, count in forecast_rows}
    forecast = []
    for offset in range(forecast_days):
        day = today + timedelta(days=offset)
        count = by_day.get(day, 0) + (overdue if offset == 0 else 0)
        forecast.append({'date': day.isoformat(), 'count': count})

    state_rows = (
        db.session.query(
            case(
                (Review.last_reviewed.is_(None), 0),
                else_=Review.state,
            ),
            func.count(Review.id),
        )
        .filter(Review.user_id == user.id)
        .group_by(case((Review.last_reviewed.is_(None), 0), else_=Review.state))
        .all()
    )
    names = {0: 'new', 1: 'learning', 2: 'review', 3: 'relearning'}
    card_states = {name: 0 for name in names.values()}
    for state, count in state_rows:
        card_states[names.get(int(state), 'learning')] += int(count)

    def pct(passed, total):
        return round(int(passed) / int(total) * 100, 1) if total else None

    return jsonify(
        stats={
            'timezone': tz_name,
            'heatmap': heatmap,
            'retention': {
                'window_days': 30,
                'mature_reviews': int(mature_total),
                'mature_retention': pct(mature_passed, mature_total),
                'all_reviews': int(all_total),
                'pass_rate': pct(all_passed, all_total),
                'target': 90.0,
            },
            'forecast': forecast,
            'card_states': card_states,
        }
    )
