from datetime import timedelta

from app.clock import utcnow
from app.extensions import db
from app.models import LEECH_THRESHOLD, Review


def _list(client, headers):
    res = client.post('/api/vocabulary/lists', json={'name': 'Core'}, headers=headers)
    assert res.status_code == 201
    return res.get_json()['list']['id']


def _word(client, headers, list_id, term, **extra):
    body = {'word': term, 'definition': f'meaning of {term}', **extra}
    res = client.post(f'/api/vocabulary/lists/{list_id}/words', json=body, headers=headers)
    assert res.status_code == 201, res.get_json()
    return res.get_json()['word']


def _set_types(client, headers, types):
    return client.put('/api/auth/me', json={'card_types': types}, headers=headers)


def _due(client, headers):
    res = client.get('/api/review/due', headers=headers)
    assert res.status_code == 200
    return res.get_json()


def _move_to_yesterday(app, word_id):
    """Pretend the word's studied cards were reviewed yesterday and are not due yet."""
    with app.app_context():
        for card in Review.query.filter(
            Review.word_id == word_id, Review.last_reviewed.isnot(None)
        ):
            card.last_reviewed = utcnow() - timedelta(days=1)
            card.due_date = utcnow() + timedelta(days=3)
        db.session.commit()


def test_card_types_setting(client, auth_headers):
    me = client.get('/api/auth/me', headers=auth_headers).get_json()['user']
    assert me['card_types'] == ['recognition', 'production']

    res = _set_types(client, auth_headers, ['cloze', 'recognition'])
    assert res.status_code == 200
    assert res.get_json()['user']['card_types'] == ['recognition', 'cloze']

    assert _set_types(client, auth_headers, ['bogus']).status_code == 400
    assert _set_types(client, auth_headers, []).status_code == 400


def test_cards_are_created_per_enabled_type(client, auth_headers, app):
    _set_types(client, auth_headers, ['recognition', 'production', 'cloze', 'listening'])
    list_id = _list(client, auth_headers)
    apple = _word(client, auth_headers, list_id, 'apple', example='I ate an Apple today.')
    kiwi = _word(client, auth_headers, list_id, 'kiwi', example='Fruit is good.')

    due = _due(client, auth_headers)
    # New words are met first as recognition cards, one card per word.
    assert [(r['word']['word'], r['card_type']) for r in due['reviews']] == [
        ('apple', 'recognition'),
        ('kiwi', 'recognition'),
    ]

    with app.app_context():
        def types(word_id):
            return {r.card_type for r in Review.query.filter_by(word_id=word_id)}

        assert types(apple['id']) == {'recognition', 'production', 'cloze', 'listening'}
        # "kiwi" is not in its example sentence, so it cannot be a cloze card.
        assert types(kiwi['id']) == {'recognition', 'production', 'listening'}

    # Running /due again does not create duplicates.
    _due(client, auth_headers)
    with app.app_context():
        assert Review.query.count() == 7


def test_siblings_are_buried_until_tomorrow(client, auth_headers, app):
    list_id = _list(client, auth_headers)
    word = _word(client, auth_headers, list_id, 'apple')

    due = _due(client, auth_headers)
    assert [r['card_type'] for r in due['reviews']] == ['recognition']
    recognition_id = due['reviews'][0]['id']
    graded = client.post(f'/api/review/{recognition_id}', json={'rating': 4}, headers=auth_headers)
    assert graded.status_code == 200

    # The production card of the same word would be given away today: it waits.
    assert _due(client, auth_headers)['reviews'] == []

    _move_to_yesterday(app, word['id'])
    due = _due(client, auth_headers)
    assert [r['card_type'] for r in due['reviews']] == ['production']
    assert due['reviews'][0]['word']['word'] == 'apple'


def test_disabled_types_are_not_studied(client, auth_headers, app):
    list_id = _list(client, auth_headers)
    word = _word(client, auth_headers, list_id, 'apple')
    _set_types(client, auth_headers, ['production'])

    due = _due(client, auth_headers)
    # Without recognition cards, production cards are offered straight away.
    assert [r['card_type'] for r in due['reviews']] == ['production']
    assert due['counts']['new'] == 1

    # The word list still shows the recognition card's schedule.
    shown = client.get(f"/api/vocabulary/words/{word['id']}", headers=auth_headers)
    assert shown.get_json()['word']['review_id'] == word['review_id']


def test_lapses_are_counted_and_leeches_listed(client, auth_headers, app):
    list_id = _list(client, auth_headers)
    word = _word(client, auth_headers, list_id, 'apple')
    review_id = word['review_id']

    # Again on a new card is not a lapse.
    client.post(f'/api/review/{review_id}', json={'rating': 1}, headers=auth_headers)
    client.post(f'/api/review/{review_id}', json={'rating': 4}, headers=auth_headers)
    with app.app_context():
        card = db.session.get(Review, review_id)
        assert card.state == 2 and card.lapses == 0
        card.due_date = utcnow() - timedelta(minutes=1)
        db.session.commit()

    # Again on a card in Review is.
    res = client.post(f'/api/review/{review_id}', json={'rating': 1}, headers=auth_headers)
    review = res.get_json()['review']
    assert review['lapses'] == 1 and review['is_leech'] is False

    assert client.get('/api/review/leeches', headers=auth_headers).get_json()['reviews'] == []
    with app.app_context():
        db.session.get(Review, review_id).lapses = LEECH_THRESHOLD
        db.session.commit()
    body = client.get('/api/review/leeches', headers=auth_headers).get_json()
    assert body['threshold'] == LEECH_THRESHOLD
    assert [(r['word']['word'], r['is_leech']) for r in body['reviews']] == [('apple', True)]


def test_word_mnemonic(client, auth_headers):
    list_id = _list(client, auth_headers)
    word = _word(client, auth_headers, list_id, 'ambulance', mnemonic='  am bu lăng  ')
    assert word['mnemonic'] == 'am bu lăng'

    res = client.put(
        f"/api/vocabulary/words/{word['id']}",
        json={'mnemonic': 'xe cứu thương chở bu lông'},
        headers=auth_headers,
    )
    assert res.status_code == 200
    assert res.get_json()['word']['mnemonic'] == 'xe cứu thương chở bu lông'

    csv_res = client.get(f'/api/vocabulary/lists/{list_id}/export?format=csv', headers=auth_headers)
    assert csv_res.status_code == 200
    assert 'xe cứu thương chở bu lông' in csv_res.get_data(as_text=True)
