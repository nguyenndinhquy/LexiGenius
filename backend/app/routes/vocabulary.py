import random
from datetime import timedelta

from flask import Blueprint, jsonify, request
from sqlalchemy import case, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload

from ..clock import utcnow
from ..extensions import db
from ..http import json_error, pagination_meta, parse_pagination, parse_schema
from ..models import (
    CEFR_LEVELS,
    TOPICS,
    QuizQuestion,
    Review,
    ReviewLog,
    VocabList,
    Word,
)
from ..schemas import (
    WORD_LIST_FIELDS,
    WORD_TEXT_FIELDS,
    BulkWordsRequest,
    VocabListCreateRequest,
    VocabListUpdateRequest,
    WordCreateRequest,
    WordUpdateRequest,
    clean_level,
    clean_topic,
)
from ..services.dates import as_date, local_date_expr, local_now, resolve_timezone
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
    # A word's schedule shown in lists is its recognition card's.
    reviews = Review.query.filter(
        Review.user_id == user.id,
        Review.word_id.in_(word_ids),
        Review.card_type == 'recognition',
    ).all()
    return {review.word_id: review for review in reviews}


def filter_words(query):
    """Apply ``?level=B1,B2`` and ``?topic=Travel`` filters (``level=none``: no level yet; empty: any)."""
    raw_levels = [p for p in (request.args.get('level') or '').split(',') if p.strip()]
    if raw_levels:
        levels = []
        for part in raw_levels:
            if part.strip().lower() == 'none':
                levels.append('')
            else:
                try:
                    levels.append(clean_level(part))
                except ValueError:
                    continue
        query = query.filter(Word.level.in_(levels or ['?']))
    topic = clean_topic((request.args.get('topic') or '')[:60])
    if topic:
        query = query.filter(func.lower(Word.topic) == topic.lower())
    return query


def _duplicate_word(list_id, term, exclude_id=None):
    query = Word.query.filter(
        Word.list_id == list_id,
        func.lower(Word.word) == term.lower(),
    )
    if exclude_id is not None:
        query = query.filter(Word.id != exclude_id)
    return query.first()


def _set_questions(word, questions):
    word.questions = [
        QuizQuestion(
            question=q.question,
            options=list(q.options),
            answer_index=q.answer_index,
            explanation=q.explanation or '',
        )
        for q in questions or []
    ]


def _apply_word_fields(word, payload, fields):
    for field in fields:
        value = getattr(payload, field)
        if field in WORD_TEXT_FIELDS:
            setattr(word, field, value or '')
        elif field in WORD_LIST_FIELDS:
            setattr(word, field, list(value or []))
        elif field == 'questions':
            _set_questions(word, value)
        else:
            setattr(word, field, value)


def new_word(user, vocab_list, payload):
    """Build a Word (and its new Review card) from a WordCreateRequest; caller commits."""
    word = Word(list_id=vocab_list.id, word=payload.word)
    _apply_word_fields(
        word,
        payload,
        (*WORD_TEXT_FIELDS, *WORD_LIST_FIELDS, 'questions', 'is_favorite', 'is_learned'),
    )
    review = Review(
        user_id=user.id,
        card=word,
        ease=2.5,
        interval=0,
        repetitions=0,
        state=1,
        step=0,
        due_date=utcnow(),
    )
    db.session.add(word)
    db.session.add(review)
    return word, review


def add_words_skipping_duplicates(user, vocab_list, payloads):
    """Insert many words, skipping terms already in the list. Returns (created, skipped)."""
    existing = {
        term.lower()
        for (term,) in db.session.query(Word.word).filter(Word.list_id == vocab_list.id)
    }
    created = 0
    skipped = []
    for payload in payloads:
        key = payload.word.lower()
        if key in existing:
            skipped.append(payload.word)
            continue
        existing.add(key)
        new_word(user, vocab_list, payload)
        created += 1
    db.session.commit()
    return created, skipped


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

    base_query = filter_words(Word.query.filter_by(list_id=vocab_list.id))
    total = base_query.count()
    words = (
        base_query.options(selectinload(Word.questions))
        .order_by(Word.created_at.asc(), Word.id.asc())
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

    word, review = new_word(user, vocab_list, payload)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return json_error('This word is already in the list', 409)

    return jsonify(word=word.to_dict(review)), 201


@vocabulary_bp.post('/lists/<int:list_id>/words/bulk')
@login_required
def create_words_bulk(user, list_id):
    vocab_list = _owned_list(user, list_id)
    if vocab_list is None:
        return json_error('List not found', 404)

    payload, err = parse_schema(BulkWordsRequest)
    if err is not None:
        return err

    created, skipped = add_words_skipping_duplicates(user, vocab_list, payload.words)
    return jsonify(created=created, skipped=skipped), 201


@vocabulary_bp.get('/words/<int:word_id>')
@login_required
def get_word(user, word_id):
    word = _owned_word(user, word_id)
    if word is None:
        return json_error('Word not found', 404)
    review = Review.query.filter_by(
        user_id=user.id, word_id=word.id, card_type='recognition'
    ).first()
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
    _apply_word_fields(word, payload, payload.model_fields_set)

    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return json_error('This word is already in the list', 409)

    review = Review.query.filter_by(
        user_id=user.id, word_id=word.id, card_type='recognition'
    ).first()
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

    base_query = filter_words(Word.query.join(VocabList).filter(VocabList.user_id == user.id))
    total = base_query.count()
    words = (
        base_query.options(selectinload(Word.questions))
        .order_by(Word.created_at.desc(), Word.id.desc())
        .offset(params.offset)
        .limit(params.limit)
        .all()
    )
    reviews = _reviews_by_word(user, words)
    return jsonify(
        words=[word.to_dict(reviews.get(word.id)) for word in words],
        pagination=pagination_meta(total, params),
    )


@vocabulary_bp.get('/facets')
@login_required
def word_facets(user):
    """Word counts per CEFR level and per topic (optionally within one list)."""
    query = (
        db.session.query(Word.level, Word.topic, func.count(Word.id))
        .join(VocabList)
        .filter(VocabList.user_id == user.id)
    )
    list_id = request.args.get('list_id', type=int)
    if list_id is not None:
        query = query.filter(Word.list_id == list_id)

    levels = dict.fromkeys(CEFR_LEVELS, 0)
    levels['none'] = 0
    topics = {}
    for level, topic, count in query.group_by(Word.level, Word.topic):
        levels[level if level in levels else 'none'] += count
        name = topic or ''
        # Group "travel" and "Travel" together under the first spelling seen.
        key = name.lower()
        if key in topics:
            topics[key]['count'] += count
        else:
            topics[key] = {'topic': name, 'count': count}
    return jsonify(
        levels=levels,
        topics=sorted(topics.values(), key=lambda t: (t['topic'] == '', -t['count'], t['topic'])),
        suggested_topics=list(TOPICS),
    )


def _family_heads(word):
    """Lower-case base forms named in a word family entry like "decision (n)"."""
    return {entry.split(' (')[0].strip().lower() for entry in word.word_family or []}


@vocabulary_bp.get('/words/<int:word_id>/related')
@login_required
def related_words(user, word_id):
    """The learner's other words linked to this one.

    ``family``: same word family; ``meaning``: listed as a synonym/antonym either way;
    ``topic``: same topic (closest level first).
    """
    word = _owned_word(user, word_id)
    if word is None:
        return json_error('Word not found', 404)

    term = word.word.lower()
    family = _family_heads(word)
    linked = {s.lower() for s in (word.synonyms or []) + (word.antonyms or [])}
    level_rank = {lvl: i for i, lvl in enumerate(CEFR_LEVELS)}
    here = level_rank.get(word.level)

    groups = {'family': [], 'meaning': [], 'topic': []}
    seen = {term}
    others = (
        Word.query.join(VocabList)
        .filter(VocabList.user_id == user.id, Word.id != word.id)
        .order_by(Word.id)
        .all()
    )
    topic_matches = []
    for other in others:
        other_term = other.word.lower()
        if other_term in seen:
            continue
        brief = {
            'id': other.id,
            'list_id': other.list_id,
            'word': other.word,
            'meaning_vi': other.meaning_vi or '',
            'level': other.level or '',
            'topic': other.topic or '',
        }
        if other_term in family or term in _family_heads(other):
            groups['family'].append(brief)
        elif other_term in linked or term in {
            s.lower() for s in (other.synonyms or []) + (other.antonyms or [])
        }:
            groups['meaning'].append(brief)
        elif word.topic and (other.topic or '').lower() == word.topic.lower():
            distance = abs(level_rank.get(other.level, 9) - here) if here is not None else 0
            topic_matches.append((distance, brief))
        else:
            continue
        seen.add(other_term)
    groups['topic'] = [b for _, b in sorted(topic_matches, key=lambda x: x[0])[:12]]
    return jsonify(word_id=word.id, **groups)


@vocabulary_bp.get('/quiz')
@login_required
def quiz(user):
    """Multiple-choice quiz: saved (AI) questions first, then definition-matching ones.

    Query: ``list_id`` (optional), ``limit`` (1-50, default 10).
    """
    try:
        limit = max(1, min(50, int(request.args.get('limit', 10))))
        list_id = request.args.get('list_id', type=int)
    except ValueError:
        return json_error('limit must be an integer', 400)

    query = Word.query.join(VocabList).filter(VocabList.user_id == user.id)
    if list_id is not None:
        if _owned_list(user, list_id) is None:
            return json_error('List not found', 404)
        query = query.filter(Word.list_id == list_id)
    words = query.options(selectinload(Word.questions)).all()

    rng = random.Random()
    rng.shuffle(words)
    items = []
    for word in words:
        if word.questions:
            q = rng.choice(word.questions)
            items.append(
                {
                    'word_id': word.id,
                    'word': word.word,
                    'kind': 'saved',
                    'question': q.question,
                    'options': list(q.options),
                    'answer_index': q.answer_index,
                    'explanation': q.explanation or '',
                }
            )
        if len(items) == limit:
            break

    # Fill with "pick the definition" questions using other words as distractors.
    with_definition = [w for w in words if w.definition]
    used = {item['word_id'] for item in items}
    for word in with_definition:
        if len(items) == limit:
            break
        if word.id in used:
            continue
        distractors = [w.definition for w in with_definition if w.id != word.id]
        distractors = list(dict.fromkeys(d for d in distractors if d != word.definition))
        if len(distractors) < 1:
            continue
        options = rng.sample(distractors, min(3, len(distractors))) + [word.definition]
        rng.shuffle(options)
        items.append(
            {
                'word_id': word.id,
                'word': word.word,
                'kind': 'definition',
                'question': word.word,
                'options': options,
                'answer_index': options.index(word.definition),
                'explanation': word.example or '',
            }
        )
    return jsonify(questions=items)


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
    try:
        tz_name = resolve_timezone(user)
    except ValueError as exc:
        return json_error(str(exc), 400)

    now_utc = utcnow()
    now_local = local_now(tz_name)
    today = now_local.date()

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
        .filter(
            Review.user_id == user.id,
            Review.card_type.in_(user.card_types),
            Review.due_date <= now_utc,
            Review.last_reviewed.isnot(None),
        )
        .scalar()
        or 0
    )
    new_cards = (
        db.session.query(func.count(Review.id))
        .filter(
            Review.user_id == user.id,
            Review.card_type.in_(user.card_types),
            Review.last_reviewed.is_(None),
        )
        .scalar()
        or 0
    )

    day_expr = local_date_expr(ReviewLog.reviewed_at, tz_name, now_local)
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
        parsed_day = as_date(day_val)
        count_int = int(count_val or 0)
        reviewed_dates.add(parsed_day)
        total_logs += count_int
        passed_logs += int(passed_val or 0)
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
            'new_cards': int(new_cards),
            'reviewed_today': reviewed_today,
            'accuracy_rate': accuracy_rate,
            'days_active': len(reviewed_dates),
            'streak_days': _compute_streak(reviewed_dates, today),
            'timezone': tz_name,
        }
    )
