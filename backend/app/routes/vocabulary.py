from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from flask import Blueprint, jsonify, request
from sqlalchemy import case, func
from sqlalchemy.exc import IntegrityError

from ..clock import utcnow
from ..extensions import db
from ..http import json_error, pagination_meta, parse_pagination, parse_schema
from ..models import Review, ReviewLog, VocabList, Word
from ..schemas import (
    VocabListCreateRequest,
    VocabListUpdateRequest,
    WordCreateRequest,
    WordUpdateRequest,
    validate_timezone_name,
)
from .auth import login_required

vocabulary_bp = Blueprint('vocabulary', __name__)


def _owned_list(user, list_id):
    vocab_list = db.session.get(VocabList, list_id)
    if vocab_list is None or vocab_list.user_id != user.id:
        return None
    return vocab_list


def _owned_word(user, word_id):
    word = db.session.get(Word, word_id)
    if word is None or word.vocab_list is None or word.vocab_list.user_id != user.id:
        return None
    return word


def _reviews_by_word(user, words):
    word_ids = [word.id for word in words]
    if not word_ids:
        return {}
    reviews = Review.query.filter(
        Review.user_id == user.id,
        Review.word_id.in_(word_ids),
    ).all()
    return {review.word_id: review for review in reviews}


def _duplicate_word(list_id, term, exclude_id=None):
    query = Word.query.filter(
        Word.list_id == list_id,
        func.lower(Word.word) == term.lower(),
    )
    if exclude_id is not None:
        query = query.filter(Word.id != exclude_id)
    return query.first()


@vocabulary_bp.get('/lists')
@login_required
def list_lists(user):
    rows = (
        db.session.query(VocabList, func.count(Word.id).label('word_count'))
        .outerjoin(Word, Word.list_id == VocabList.id)
        .filter(VocabList.user_id == user.id)
        .group_by(VocabList.id)
        .order_by(VocabList.created_at.desc())
        .all()
    )
    return jsonify(lists=[item.to_dict(word_count=count) for item, count in rows])


@vocabulary_bp.post('/lists')
@login_required
def create_list(user):
    payload, err = parse_schema(VocabListCreateRequest)
    if err is not None:
        return err

    vocab_list = VocabList(
        user_id=user.id,
        name=payload.name,
        description=payload.description or '',
    )
    db.session.add(vocab_list)
    db.session.commit()
    return jsonify(list=vocab_list.to_dict(word_count=0)), 201


@vocabulary_bp.get('/lists/<int:list_id>')
@login_required
def get_list(user, list_id):
    vocab_list = _owned_list(user, list_id)
    if vocab_list is None:
        return json_error('List not found', 404)
    return jsonify(list=vocab_list.to_dict())


@vocabulary_bp.put('/lists/<int:list_id>')
@login_required
def update_list(user, list_id):
    vocab_list = _owned_list(user, list_id)
    if vocab_list is None:
        return json_error('List not found', 404)

    payload, err = parse_schema(VocabListUpdateRequest)
    if err is not None:
        return err

    if 'name' in payload.model_fields_set:
        vocab_list.name = payload.name
    if 'description' in payload.model_fields_set:
        vocab_list.description = payload.description or ''

    db.session.commit()
    return jsonify(list=vocab_list.to_dict())


@vocabulary_bp.delete('/lists/<int:list_id>')
@login_required
def delete_list(user, list_id):
    vocab_list = _owned_list(user, list_id)
    if vocab_list is None:
        return json_error('List not found', 404)
    db.session.delete(vocab_list)
    db.session.commit()
    return '', 204


@vocabulary_bp.get('/lists/<int:list_id>/words')
@login_required
def list_words(user, list_id):
    vocab_list = _owned_list(user, list_id)
    if vocab_list is None:
        return json_error('List not found', 404)

    params, err = parse_pagination()
    if err is not None:
        return err

    base_query = Word.query.filter_by(list_id=vocab_list.id)
    total = base_query.count()
    words = (
        base_query.order_by(Word.created_at.asc(), Word.id.asc())
        .offset(params.offset)
        .limit(params.limit)
        .all()
    )
    reviews = _reviews_by_word(user, words)
    return jsonify(
        words=[word.to_dict(reviews.get(word.id)) for word in words],
        pagination=pagination_meta(total, params),
    )


@vocabulary_bp.post('/lists/<int:list_id>/words')
@login_required
def create_word(user, list_id):
    vocab_list = _owned_list(user, list_id)
    if vocab_list is None:
        return json_error('List not found', 404)

    payload, err = parse_schema(WordCreateRequest)
    if err is not None:
        return err

    if _duplicate_word(vocab_list.id, payload.word) is not None:
        return json_error('This word is already in the list', 409)

    word = Word(
        list_id=vocab_list.id,
        word=payload.word,
        definition=payload.definition or '',
        example=payload.example or '',
        is_favorite=payload.is_favorite,
        is_learned=payload.is_learned,
    )
    review = Review(
        user_id=user.id,
        card=word,
        ease=2.5,
        interval=0,
        repetitions=0,
        due_date=utcnow(),
    )
    db.session.add(word)
    db.session.add(review)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return json_error('This word is already in the list', 409)

    return jsonify(word=word.to_dict(review)), 201


@vocabulary_bp.get('/words/<int:word_id>')
@login_required
def get_word(user, word_id):
    word = _owned_word(user, word_id)
    if word is None:
        return json_error('Word not found', 404)
    review = Review.query.filter_by(user_id=user.id, word_id=word.id).first()
    return jsonify(word=word.to_dict(review))


@vocabulary_bp.put('/words/<int:word_id>')
@login_required
def update_word(user, word_id):
    word = _owned_word(user, word_id)
    if word is None:
        return json_error('Word not found', 404)

    payload, err = parse_schema(WordUpdateRequest)
    if err is not None:
        return err

    if 'word' in payload.model_fields_set:
        if _duplicate_word(word.list_id, payload.word, exclude_id=word.id) is not None:
            return json_error('This word is already in the list', 409)
        word.word = payload.word
    if 'definition' in payload.model_fields_set:
        word.definition = payload.definition or ''
    if 'example' in payload.model_fields_set:
        word.example = payload.example or ''
    if 'is_favorite' in payload.model_fields_set:
        word.is_favorite = payload.is_favorite
    if 'is_learned' in payload.model_fields_set:
        word.is_learned = payload.is_learned

    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return json_error('This word is already in the list', 409)

    review = Review.query.filter_by(user_id=user.id, word_id=word.id).first()
    return jsonify(word=word.to_dict(review))


@vocabulary_bp.delete('/words/<int:word_id>')
@login_required
def delete_word(user, word_id):
    word = _owned_word(user, word_id)
    if word is None:
        return json_error('Word not found', 404)
    db.session.delete(word)
    db.session.commit()
    return '', 204


@vocabulary_bp.get('/words')
@login_required
def list_all_words(user):
    params, err = parse_pagination()
    if err is not None:
        return err

    base_query = Word.query.join(VocabList).filter(VocabList.user_id == user.id)
    total = base_query.count()
    words = (
        base_query.order_by(Word.created_at.desc(), Word.id.desc())
        .offset(params.offset)
        .limit(params.limit)
        .all()
    )
    reviews = _reviews_by_word(user, words)
    return jsonify(
        words=[word.to_dict(reviews.get(word.id)) for word in words],
        pagination=pagination_meta(total, params),
    )


def _compute_streak(review_dates, today):
    if not review_dates:
        return 0
    cursor = today if today in review_dates else today - timedelta(days=1)
    if cursor not in review_dates:
        return 0
    streak = 0
    while cursor in review_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def _local_review_date_expr(tz_name: str, local_now: datetime):
    if db.engine.dialect.name == 'postgresql':
        return func.date(func.timezone(tz_name, func.timezone('UTC', ReviewLog.reviewed_at)))
    offset_seconds = int((local_now.utcoffset() or timedelta(0)).total_seconds())
    return func.date(ReviewLog.reviewed_at, f'{offset_seconds:+d} seconds')


@vocabulary_bp.get('/stats')
@login_required
def user_stats(user):
    requested_tz = request.args.get('tz')
    if requested_tz is not None:
        try:
            tz_name = validate_timezone_name(requested_tz)
        except ValueError as exc:
            return json_error(str(exc), 400)
    else:
        tz_name = user.timezone or 'UTC'

    now_utc = utcnow()
    local_now = now_utc.replace(tzinfo=timezone.utc).astimezone(ZoneInfo(tz_name))
    today = local_now.date()

    list_count = (
        db.session.query(func.count(VocabList.id))
        .filter(VocabList.user_id == user.id)
        .scalar()
        or 0
    )

    word_agg = (
        db.session.query(
            func.count(Word.id),
            func.coalesce(func.sum(case((Word.is_learned.is_(True), 1), else_=0)), 0),
            func.coalesce(func.sum(case((Word.is_favorite.is_(True), 1), else_=0)), 0),
        )
        .join(VocabList, Word.list_id == VocabList.id)
        .filter(VocabList.user_id == user.id)
        .one()
    )
    total_words, learned_words, favorite_words = (int(v or 0) for v in word_agg)

    due_cards = (
        db.session.query(func.count(Review.id))
        .filter(Review.user_id == user.id, Review.due_date <= now_utc)
        .scalar()
        or 0
    )

    day_expr = _local_review_date_expr(tz_name, local_now)
    daily_rows = (
        db.session.query(
            day_expr.label('day'),
            func.count(ReviewLog.id),
            func.coalesce(func.sum(case((ReviewLog.passed.is_(True), 1), else_=0)), 0),
        )
        .filter(ReviewLog.user_id == user.id)
        .group_by(day_expr)
        .all()
    )

    reviewed_dates = set()
    reviewed_today = 0
    total_logs = 0
    passed_logs = 0
    for day_val, count_val, passed_val in daily_rows:
        parsed_day = (
            day_val if isinstance(day_val, date) else date.fromisoformat(str(day_val))
        )
        count_int = int(count_val or 0)
        passed_int = int(passed_val or 0)
        reviewed_dates.add(parsed_day)
        total_logs += count_int
        passed_logs += passed_int
        if parsed_day == today:
            reviewed_today = count_int

    accuracy_rate = round((passed_logs / total_logs) * 100) if total_logs else 0

    return jsonify(
        stats={
            'list_count': int(list_count),
            'total_words': total_words,
            'learned_words': learned_words,
            'favorite_words': favorite_words,
            'due_cards': int(due_cards),
            'reviewed_today': reviewed_today,
            'accuracy_rate': accuracy_rate,
            'days_active': len(reviewed_dates),
            'streak_days': _compute_streak(reviewed_dates, today),
            'timezone': tz_name,
        }
    )
