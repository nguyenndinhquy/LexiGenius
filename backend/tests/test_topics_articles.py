"""CEFR level / topic / word family, related words, article search and AI reading."""

import io
from datetime import timedelta
from types import SimpleNamespace

import pytest

from app.clock import utcnow
from app.extensions import db
from app.models import AiCache
from app.services import articles as articles_service
from app.services import llm_service


def _list(client, headers, name='Core'):
    res = client.post('/api/vocabulary/lists', json={'name': name}, headers=headers)
    assert res.status_code == 201
    return res.get_json()['list']['id']


def _word(client, headers, list_id, word, **fields):
    res = client.post(
        f'/api/vocabulary/lists/{list_id}/words', json={'word': word, **fields}, headers=headers
    )
    assert res.status_code == 201, res.get_json()
    return res.get_json()['word']


def _words(client, headers, query=''):
    res = client.get(f'/api/vocabulary/words{query}', headers=headers)
    assert res.status_code == 200, res.get_json()
    return sorted(w['word'] for w in res.get_json()['words'])


# --- Level, topic and word family on words -----------------------------------


def test_level_topic_family_validation(client, auth_headers):
    list_id = _list(client, auth_headers)
    word = _word(
        client,
        auth_headers,
        list_id,
        'decide',
        level=' b1 ',
        topic='  work  &   business ',
        word_family=['decision (n)', ' decisive (adj) ', ''],
    )
    assert word['level'] == 'B1'
    assert word['topic'] == 'work & business'
    assert word['word_family'] == ['decision (n)', 'decisive (adj)']

    bad = client.post(
        f'/api/vocabulary/lists/{list_id}/words',
        json={'word': 'x', 'level': 'D1'},
        headers=auth_headers,
    )
    assert bad.status_code == 400

    cleared = client.put(
        f"/api/vocabulary/words/{word['id']}", json={'level': ''}, headers=auth_headers
    )
    assert cleared.status_code == 200
    assert cleared.get_json()['word']['level'] == ''
    assert cleared.get_json()['word']['topic'] == 'work & business'


def test_filters_and_facets(client, auth_headers):
    core = _list(client, auth_headers)
    other = _list(client, auth_headers, 'Other')
    _word(client, auth_headers, core, 'apple', level='A1', topic='Food & drink')
    _word(client, auth_headers, core, 'cuisine', level='B2', topic='food & drink')
    _word(client, auth_headers, core, 'budget', level='B1', topic='Money & finance')
    _word(client, auth_headers, core, 'thing')
    _word(client, auth_headers, other, 'invoice', level='B2', topic='Money & finance')

    assert _words(client, auth_headers, '?level=B1,b2') == ['budget', 'cuisine', 'invoice']
    assert _words(client, auth_headers, '?level=none') == ['thing']
    assert _words(client, auth_headers, '?level=Z9') == []
    assert _words(client, auth_headers, '?topic=FOOD %26 DRINK') == ['apple', 'cuisine']
    assert _words(client, auth_headers, '?level=B2&topic=Money %26 finance') == ['invoice']
    assert len(_words(client, auth_headers, '?topic=&level=')) == 5

    in_list = client.get(
        f'/api/vocabulary/lists/{core}/words?level=A1', headers=auth_headers
    ).get_json()['words']
    assert [w['word'] for w in in_list] == ['apple']

    facets = client.get('/api/vocabulary/facets', headers=auth_headers).get_json()
    assert facets['levels'] == {'A1': 1, 'A2': 0, 'B1': 1, 'B2': 2, 'C1': 0, 'C2': 0, 'none': 1}
    assert [(t['topic'].lower(), t['count']) for t in facets['topics']] == [
        ('food & drink', 2),
        ('money & finance', 2),
        ('', 1),
    ]
    assert 'Travel' in facets['suggested_topics']

    one = client.get(f'/api/vocabulary/facets?list_id={other}', headers=auth_headers).get_json()
    assert one['levels']['B2'] == 1
    assert one['topics'] == [{'topic': 'Money & finance', 'count': 1}]


def test_due_queue_filters_by_level(client, auth_headers):
    list_id = _list(client, auth_headers)
    _word(client, auth_headers, list_id, 'apple', level='A1')
    _word(client, auth_headers, list_id, 'ubiquitous', level='C2')

    res = client.get('/api/review/due?level=C2', headers=auth_headers)
    assert res.status_code == 200
    assert {r['word']['word'] for r in res.get_json()['reviews']} == {'ubiquitous'}


def test_related_words(client, auth_headers):
    a = _list(client, auth_headers)
    b = _list(client, auth_headers, 'Other')
    decide = _word(
        client,
        auth_headers,
        a,
        'decide',
        level='B1',
        topic='Work & business',
        word_family=['decision (n)'],
        synonyms=['determine'],
    )
    _word(client, auth_headers, b, 'decision', level='B1')
    _word(client, auth_headers, a, 'decisive', word_family=['decide (v)'])
    _word(client, auth_headers, a, 'determine', level='B2')
    _word(client, auth_headers, a, 'hesitate', antonyms=['decide'])
    _word(client, auth_headers, a, 'agenda', level='B2', topic='work & business')
    _word(client, auth_headers, a, 'colleague', level='B1', topic='Work & business')
    _word(client, auth_headers, a, 'banana', level='A1', topic='Food & drink')

    res = client.get(f"/api/vocabulary/words/{decide['id']}/related", headers=auth_headers)
    assert res.status_code == 200
    data = res.get_json()
    assert [w['word'] for w in data['family']] == ['decision', 'decisive']
    assert data['family'][0]['list_id'] == b
    assert [w['word'] for w in data['meaning']] == ['determine', 'hesitate']
    # Same level first.
    assert [w['word'] for w in data['topic']] == ['colleague', 'agenda']


def test_related_words_of_other_user_is_404(client, auth_headers, app):
    list_id = _list(client, auth_headers)
    word = _word(client, auth_headers, list_id, 'mine')
    other = client.post(
        '/api/auth/register',
        json={'username': 'other', 'email': 'other@example.com', 'password': 'Password123!'},
    )
    token = other.get_json()['access_token']
    res = client.get(
        f"/api/vocabulary/words/{word['id']}/related",
        headers={'Authorization': f'Bearer {token}'},
    )
    assert res.status_code == 404


def test_csv_keeps_level_topic_family(client, auth_headers):
    list_id = _list(client, auth_headers)
    _word(
        client,
        auth_headers,
        list_id,
        'decide',
        level='B1',
        topic='Work & business',
        word_family=['decision (n)', 'decisive (adj)'],
    )
    exported = client.get(
        f'/api/vocabulary/lists/{list_id}/export?format=csv', headers=auth_headers
    )
    target = _list(client, auth_headers, 'Copy')
    res = client.post(
        f'/api/vocabulary/lists/{target}/import',
        data={'file': (io.BytesIO(exported.data), 'copy.csv')},
        headers=auth_headers,
        content_type='multipart/form-data',
    )
    assert res.status_code == 201, res.get_json()
    word = client.get(
        f'/api/vocabulary/lists/{target}/words', headers=auth_headers
    ).get_json()['words'][0]
    assert (word['level'], word['topic']) == ('B1', 'Work & business')
    assert word['word_family'] == ['decision (n)', 'decisive (adj)']

    # Vietnamese headers and a bad level.
    csv = 'từ,trình độ,chủ đề,họ từ\nrefund,b1,Money & finance,refundable (adj)\nodd,Z3,,\n'
    res = client.post(
        f'/api/vocabulary/lists/{target}/import',
        data={'file': (io.BytesIO(csv.encode('utf-8')), 'vi.csv')},
        headers=auth_headers,
        content_type='multipart/form-data',
    )
    assert res.status_code == 201, res.get_json()
    words = {
        w['word']: w
        for w in client.get(
            f'/api/vocabulary/lists/{target}/words', headers=auth_headers
        ).get_json()['words']
    }
    assert words['refund']['level'] == 'B1'
    assert words['refund']['word_family'] == ['refundable (adj)']
    assert words['odd']['level'] == ''


def test_sample_deck_has_levels_and_topics(client, auth_headers):
    res = client.post('/api/vocabulary/decks/toeic/import', headers=auth_headers)
    assert res.status_code == 201
    list_id = res.get_json()['list']['id']
    facets = client.get(
        f'/api/vocabulary/facets?list_id={list_id}', headers=auth_headers
    ).get_json()
    assert facets['levels']['none'] == 0
    assert all(t['topic'] for t in facets['topics'])


# --- Articles ----------------------------------------------------------------


GUARDIAN = {
    'response': {
        'status': 'ok',
        'results': [
            {
                'webTitle': 'Firms cut their budget',
                'webUrl': 'https://www.theguardian.com/a',
                'sectionName': 'Business',
                'webPublicationDate': '2026-11-02T08:00:00Z',
                'fields': {
                    'bodyText': 'Prices rose. The firm will refund buyers and cut its budget. '
                    'Nothing else.'
                },
            },
            {
                'webTitle': 'Budgets in schools',
                'webUrl': 'https://www.theguardian.com/b',
                'sectionName': 'Education',
                'webPublicationDate': '2026-10-01T08:00:00Z',
                'fields': {'bodyText': 'Schools plan <b>budgets</b> early.'},
            },
            {
                'webTitle': 'Unrelated',
                'webUrl': 'https://www.theguardian.com/c',
                'fields': {'bodyText': 'Weather today.'},
            },
            {
                'webTitle': 'Duplicate',
                'webUrl': 'https://www.theguardian.com/a',
                'fields': {'bodyText': 'budget'},
            },
        ],
    }
}

WIKIPEDIA = {
    'query': {
        'search': [
            {'title': 'Tax refund', 'snippet': 'A <span>refund</span> of tax &amp; fees.'},
        ]
    }
}


@pytest.fixture()
def fake_fetch(app, monkeypatch):
    """Replace HTTP: map host -> response (dict) or exception."""
    calls = []
    responses = {}

    def fetch(url, params):
        calls.append((url, params))
        for host, response in responses.items():
            if host in url:
                if isinstance(response, Exception):
                    raise response
                return response
        raise AssertionError(f'unexpected URL {url}')

    monkeypatch.setattr(articles_service, '_fetch_json', fetch)
    return SimpleNamespace(calls=calls, responses=responses)


def test_word_pattern_matches_inflections_only():
    pattern = articles_service.word_pattern('budget')
    assert pattern.search('Two Budgets were cut')
    assert pattern.search('budgeted')
    assert not pattern.search('budgetary')
    phrase = articles_service.word_pattern('take   off')
    assert phrase.search('planes take\noff')
    assert not phrase.search('takeoff')


def test_articles_for_word_ranked_and_cached(client, auth_headers, fake_fetch, app):
    app.config['GUARDIAN_API_KEY'] = 'k'
    fake_fetch.responses['guardian'] = GUARDIAN
    list_id = _list(client, auth_headers)
    word = _word(client, auth_headers, list_id, 'budget')

    res = client.get(f"/api/reading/articles?word_id={word['id']}", headers=auth_headers)
    assert res.status_code == 200, res.get_json()
    data = res.get_json()
    assert data['source'] == 'guardian'
    assert data['cached'] is False
    assert data['words'] == ['budget']
    assert [a['url'] for a in data['articles']] == [
        'https://www.theguardian.com/a',
        'https://www.theguardian.com/b',
    ]
    first = data['articles'][0]
    assert first['snippet'] == 'The firm will refund buyers and cut its budget.'
    assert first['published'] == '2026-11-02'
    assert data['articles'][1]['snippet'] == 'Schools plan budgets early.'
    assert fake_fetch.calls[0][1]['api-key'] == 'k'

    again = client.get(f"/api/reading/articles?word_id={word['id']}", headers=auth_headers)
    assert again.get_json()['cached'] is True
    assert len(fake_fetch.calls) == 1

    # A day later the cache entry is stale.
    with app.app_context():
        entry = db.session.query(AiCache).filter_by(kind='articles').one()
        entry.created_at = utcnow() - timedelta(days=2)
        db.session.commit()
    client.get(f"/api/reading/articles?word_id={word['id']}", headers=auth_headers)
    assert len(fake_fetch.calls) == 2


def test_articles_rank_by_words_used(client, auth_headers, fake_fetch, app):
    app.config['GUARDIAN_API_KEY'] = 'k'
    fake_fetch.responses['guardian'] = GUARDIAN
    list_id = _list(client, auth_headers)
    _word(client, auth_headers, list_id, 'budget')
    _word(client, auth_headers, list_id, 'refund')
    _word(client, auth_headers, list_id, 'learned', is_learned=True)

    data = client.get(
        f'/api/reading/articles?list_id={list_id}', headers=auth_headers
    ).get_json()
    assert data['words'][:2] == ['refund', 'budget']
    assert data['articles'][0]['matched'] == ['refund', 'budget']
    assert fake_fetch.calls[0][1]['q'] == 'refund OR budget OR learned'


def test_articles_fall_back_to_wikipedia(client, auth_headers, fake_fetch, app):
    app.config['GUARDIAN_API_KEY'] = 'k'
    fake_fetch.responses['guardian'] = articles_service.ArticleSourceError('down')
    fake_fetch.responses['wikipedia'] = WIKIPEDIA
    list_id = _list(client, auth_headers)
    word = _word(client, auth_headers, list_id, 'refund')

    data = client.get(
        f"/api/reading/articles?word_id={word['id']}", headers=auth_headers
    ).get_json()
    assert data['source'] == 'wikipedia'
    assert data['articles'][0]['url'] == 'https://en.wikipedia.org/wiki/Tax_refund'
    assert data['articles'][0]['snippet'] == 'A refund of tax & fees.'
    # Not cached while a source was failing.
    with app.app_context():
        assert db.session.query(AiCache).filter_by(kind='articles').count() == 0


def test_articles_without_guardian_key_use_wikipedia(client, auth_headers, fake_fetch):
    fake_fetch.responses['wikipedia'] = WIKIPEDIA
    list_id = _list(client, auth_headers)
    word = _word(client, auth_headers, list_id, 'refund')
    data = client.get(
        f"/api/reading/articles?word_id={word['id']}", headers=auth_headers
    ).get_json()
    assert data['source'] == 'wikipedia'
    assert all('wikipedia' in url for url, _ in fake_fetch.calls)


def test_articles_unavailable_and_errors(client, auth_headers, fake_fetch):
    fake_fetch.responses['wikipedia'] = articles_service.ArticleSourceError('down')
    list_id = _list(client, auth_headers)
    word = _word(client, auth_headers, list_id, 'refund')

    res = client.get(f"/api/reading/articles?word_id={word['id']}", headers=auth_headers)
    assert res.status_code == 502
    assert client.get('/api/reading/articles?word_id=999', headers=auth_headers).status_code == 404

    empty = _list(client, auth_headers, 'Empty')
    data = client.get(f'/api/reading/articles?list_id={empty}', headers=auth_headers).get_json()
    assert data == {'articles': [], 'words': [], 'source': None, 'cached': False}


# --- AI: reading and classification ------------------------------------------


@pytest.fixture()
def fake_completion(app, monkeypatch):
    app.config['OPENAI_API_KEY'] = 'test-key'
    calls = []

    def install(make):
        def completion(schema, system, user):
            calls.append(user)
            return make(user)

        monkeypatch.setattr(llm_service, '_structured_completion', completion)
        return calls

    return install


def test_generate_reading(client, auth_headers, fake_completion):
    list_id = _list(client, auth_headers)
    _word(client, auth_headers, list_id, 'budget', topic='Money & finance')
    _word(client, auth_headers, list_id, 'refund', topic='Money & finance')
    _word(client, auth_headers, list_id, 'apple', topic='Food & drink')
    calls = fake_completion(
        lambda _: llm_service._Reading(
            title='A small shop',
            text='The shop had a tight budget. It refunded one buyer.',
            used_words=['budget', 'refund', 'apple'],
        )
    )

    payload = {'list_id': list_id, 'level': 'b1', 'topic': 'money & finance'}
    res = client.post('/api/reading/generate', json=payload, headers=auth_headers)
    assert res.status_code == 200, res.get_json()
    data = res.get_json()
    assert data['level'] == 'B1'
    assert data['words'] == ['budget', 'refund']
    assert data['used_words'] == ['budget', 'refund']
    assert 'Level: B1' in calls[0]

    again = client.post('/api/reading/generate', json=payload, headers=auth_headers)
    assert again.get_json()['cached'] is True
    assert len(calls) == 1


def test_generate_reading_bad_requests(client, auth_headers):
    bad = client.post('/api/reading/generate', json={'level': 'X9'}, headers=auth_headers)
    assert bad.status_code == 400
    none = client.post('/api/reading/generate', json={'word_ids': [999]}, headers=auth_headers)
    assert none.status_code == 400


def test_generate_reading_without_key(client, auth_headers, app):
    app.config['OPENAI_API_KEY'] = ''
    list_id = _list(client, auth_headers)
    _word(client, auth_headers, list_id, 'budget')
    res = client.post('/api/reading/generate', json={'list_id': list_id}, headers=auth_headers)
    assert res.status_code == 503


def test_classify_list(client, auth_headers, fake_completion, app):
    list_id = _list(client, auth_headers)
    _word(client, auth_headers, list_id, 'budget', topic='My topic')
    _word(client, auth_headers, list_id, 'apple')
    _word(client, auth_headers, list_id, 'known', level='C1')

    def classify(user_msg):
        return llm_service._Classification(
            words=[
                llm_service._WordClass(
                    word='Budget',
                    level='b1',
                    topic='money & finance',
                    word_family=['budgetary (adj)', 'budget (v)', 'Budget'],
                ),
                llm_service._WordClass(
                    word='apple', level='A1', topic='Food & drink', word_family=[]
                ),
                llm_service._WordClass(word='known', level='A1', topic='x', word_family=[]),
            ]
        )

    calls = fake_completion(classify)
    res = client.post('/api/ai/classify', json={'list_id': list_id}, headers=auth_headers)
    assert res.status_code == 200, res.get_json()
    assert res.get_json() == {'updated': 2, 'remaining': 0}
    assert 'known' not in calls[0]

    words = {
        w['word']: w
        for w in client.get(
            f'/api/vocabulary/lists/{list_id}/words', headers=auth_headers
        ).get_json()['words']
    }
    assert words['budget']['level'] == 'B1'
    assert words['budget']['topic'] == 'My topic'  # the learner's own topic is kept
    assert words['budget']['word_family'] == ['budgetary (adj)', 'budget (v)']
    assert (words['apple']['level'], words['apple']['topic']) == ('A1', 'Food & drink')
    assert words['known']['level'] == 'C1'

    # Each word asked about is cached on its own; extra words in the reply are ignored.
    with app.app_context():
        assert db.session.query(AiCache).filter_by(kind='classify').count() == 2
    again = client.post('/api/ai/classify', json={'list_id': list_id}, headers=auth_headers)
    assert again.get_json() == {'updated': 0, 'remaining': 0}

    assert (
        client.post('/api/ai/classify', json={'list_id': 999}, headers=auth_headers).status_code
        == 404
    )
