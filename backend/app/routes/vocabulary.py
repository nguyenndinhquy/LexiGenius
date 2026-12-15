from datetime import timedelta

from flask import Blueprint, jsonify
from sqlalchemy.exc import IntegrityError

from ..clock import utcnow
from ..extensions import db
from ..http import json_error, read_json
from ..models import Review, ReviewLog, VocabList, Word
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
        db.func.lower(Word.word) == term.lower(),
    )
    if exclude_id is not None:
        query = query.filter(Word.id != exclude_id)
    return query.first()


def _read_term(data):
    term = data.get('word')
    if not isinstance(term, str):
        return None
    term = term.strip()
    if not term or len(term) > 200:
        return None
    return term


def _read_optional_text(data, field, limit):
    if field not in data or data[field] is None:
        return ''
    value = data[field]
    if not isinstance(value, str):
        return None
    value = value.strip()
    if len(value) > limit:
        return None
    return value


@vocabulary_bp.get('/lists')
@login_required
def list_lists(user):
    lists = (
        VocabList.query.filter_by(user_id=user.id)
        .order_by(VocabList.created_at.desc())
        .all()
    )
    return jsonify(lists=[item.to_dict() for item in lists])


@vocabulary_bp.post('/lists')
@login_required
def create_list(user):
    data = read_json()
    if data is None:
        return json_error('JSON object is required', 400)

    name = data.get('name')
    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 120:
        return json_error('List name is required', 400)
    description = _read_optional_text(data, 'description', 2000)
    if description is None:
        return json_error('Description is too long', 400)

    vocab_list = VocabList(user_id=user.id, name=name.strip(), description=description)
    db.session.add(vocab_list)
    db.session.commit()
    return jsonify(list=vocab_list.to_dict()), 201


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

    data = read_json()
    if data is None:
        return json_error('JSON object is required', 400)
    if 'name' not in data and 'description' not in data:
        return json_error('Nothing to update', 400)

    if 'name' in data:
        name = data.get('name')
        if not isinstance(name, str) or not name.strip() or len(name.strip()) > 120:
            return json_error('List name is required', 400)
        vocab_list.name = name.strip()
    if 'description' in data:
        description = _read_optional_text(data, 'description', 2000)
        if description is None:
            return json_error('Description is too long', 400)
        vocab_list.description = description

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
    words = (
        Word.query.filter_by(list_id=vocab_list.id)
        .order_by(Word.created_at.asc())
        .all()
    )
    reviews = _reviews_by_word(user, words)
    return jsonify(words=[word.to_dict(reviews.get(word.id)) for word in words])


@vocabulary_bp.post('/lists/<int:list_id>/words')
@login_required
def create_word(user, list_id):
    vocab_list = _owned_list(user, list_id)
    if vocab_list is None:
        return json_error('List not found', 404)

    data = read_json()
    if data is None:
        return json_error('JSON object is required', 400)
    term = _read_term(data)
    if term is None:
        return json_error('Word is required', 400)
    definition = _read_optional_text(data, 'definition', 5000)
    example = _read_optional_text(data, 'example', 5000)
    if definition is None or example is None:
        return json_error('Definition or example is too long', 400)
    if _duplicate_word(vocab_list.id, term) is not None:
        return json_error('This word is already in the list', 409)

    is_favorite = data.get('is_favorite', False)
    is_learned = data.get('is_learned', False)
    if not isinstance(is_favorite, bool) or not isinstance(is_learned, bool):
        return json_error('is_favorite and is_learned must be booleans', 400)

    word = Word(
        list_id=vocab_list.id,
        word=term,
        definition=definition,
        example=example,
        is_favorite=is_favorite,
        is_learned=is_learned,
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

    data = read_json()
    if data is None:
        return json_error('JSON object is required', 400)
    if not any(
        field in data
        for field in ('word', 'definition', 'example', 'is_favorite', 'is_learned')
    ):
        return json_error('Nothing to update', 400)

    if 'word' in data:
        term = _read_term(data)
        if term is None:
            return json_error('Word is required', 400)
        if _duplicate_word(word.list_id, term, exclude_id=word.id) is not None:
            return json_error('This word is already in the list', 409)
        word.word = term
    if 'definition' in data:
        definition = _read_optional_text(data, 'definition', 5000)
        if definition is None:
            return json_error('Definition is too long', 400)
        word.definition = definition
    if 'example' in data:
        example = _read_optional_text(data, 'example', 5000)
        if example is None:
            return json_error('Example is too long', 400)
        word.example = example
    if 'is_favorite' in data:
        if not isinstance(data['is_favorite'], bool):
            return json_error('is_favorite must be a boolean', 400)
        word.is_favorite = data['is_favorite']
    if 'is_learned' in data:
        if not isinstance(data['is_learned'], bool):
            return json_error('is_learned must be a boolean', 400)
        word.is_learned = data['is_learned']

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
    words = (
        Word.query.join(VocabList)
        .filter(VocabList.user_id == user.id)
        .order_by(Word.created_at.desc())
        .all()
    )
    reviews = _reviews_by_word(user, words)
    return jsonify(words=[word.to_dict(reviews.get(word.id)) for word in words])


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


@vocabulary_bp.get('/stats')
@login_required
def user_stats(user):
    now = utcnow()
    today = now.date()

    list_count = VocabList.query.filter_by(user_id=user.id).count()
    words = (
        Word.query.join(VocabList)
        .filter(VocabList.user_id == user.id)
        .all()
    )
    total_words = len(words)
    learned_words = sum(1 for w in words if w.is_learned)
    favorite_words = sum(1 for w in words if w.is_favorite)

    reviews = Review.query.filter_by(user_id=user.id).all()
    due_cards = sum(1 for r in reviews if r.due_date <= now)

    logs = ReviewLog.query.filter_by(user_id=user.id).all()
    reviewed_dates = {log.reviewed_at.date() for log in logs}
    reviewed_today = sum(1 for log in logs if log.reviewed_at.date() == today)
    passed = sum(1 for log in logs if log.passed)
    accuracy_rate = round((passed / len(logs)) * 100) if logs else 0

    return jsonify(
        stats={
            'list_count': list_count,
            'total_words': total_words,
            'learned_words': learned_words,
            'favorite_words': favorite_words,
            'due_cards': due_cards,
            'reviewed_today': reviewed_today,
            'accuracy_rate': accuracy_rate,
            'days_active': len(reviewed_dates),
            'streak_days': _compute_streak(reviewed_dates, today),
        }
    )
