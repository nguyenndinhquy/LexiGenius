import pytest

from app import create_app
from app.config import Config
from app.services.anki_algorithm import apply_sm2
from app.services.llm_service import parse_study_pack


def test_sm2_progression_and_reset():
    first = apply_sm2(2.5, 0, 0, 5)
    assert first['interval'] == 1
    assert first['repetitions'] == 1
    assert abs(first['ease'] - 2.6) < 1e-9

    second = apply_sm2(first['ease'], first['interval'], first['repetitions'], 5)
    assert second['interval'] == 6
    assert second['repetitions'] == 2

    third = apply_sm2(second['ease'], second['interval'], second['repetitions'], 5)
    assert third['interval'] == max(1, int(round(6 * second['ease'])))
    assert third['repetitions'] == 3

    failed = apply_sm2(2.5, 6, 3, 2)
    assert failed['repetitions'] == 0
    assert failed['interval'] == 1

    ease = 1.3
    for _ in range(5):
        result = apply_sm2(ease, 1, 0, 0)
        ease = result['ease']
        assert result['repetitions'] == 0
        assert result['interval'] == 1
    assert ease == 1.3


def test_parse_study_pack():
    pack = parse_study_pack(
        'resilient',
        """```json
        {"definition": "Able to recover quickly.", "example": "She is resilient.",
         "questions": [{"question": "What does resilient mean?", "answer": "Able to recover."}]}
        ```""",
    )
    assert pack['word'] == 'resilient'
    assert pack['questions'][0]['answer'].startswith('Able')


def test_production_requires_secret_key():
    class ProdNoSecret(Config):
        TESTING = False
        APP_ENV = 'production'
        SECRET_KEY = 'dev-only-not-for-production-use-key'
        JWT_SECRET_KEY = 'dev-only-not-for-production-use-key'

    with pytest.raises(RuntimeError, match='SECRET_KEY'):
        create_app(ProdNoSecret)


def test_health_and_auth_flow(client):
    assert client.get('/api/health').status_code == 200
    assert client.get('/api/auth/me').status_code == 401

    created = client.post(
        '/api/auth/register',
        json={'email': 'Alex@Example.com', 'password': 'password1'},
    )
    assert created.status_code == 201
    payload = created.get_json()
    assert payload['user']['email'] == 'alex@example.com'
    headers = {'Authorization': f"Bearer {payload['access_token']}"}

    dup = client.post(
        '/api/auth/register',
        json={'email': 'alex@example.com', 'password': 'password1'},
    )
    assert dup.status_code == 409

    me = client.get('/api/auth/me', headers=headers)
    assert me.status_code == 200
    assert me.get_json()['user']['email'] == 'alex@example.com'

    bad_login = client.post(
        '/api/auth/login',
        json={'email': 'alex@example.com', 'password': 'wrongpassword'},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        '/api/auth/login',
        json={'email': 'alex@example.com', 'password': 'password1'},
    )
    assert good_login.status_code == 200


def test_vocabulary_favorites_learned_and_review_accuracy(client, auth_headers):
    lst = client.post('/api/vocabulary/lists', json={'name': 'Core'}, headers=auth_headers)
    assert lst.status_code == 201
    list_id = lst.get_json()['list']['id']

    created_word = client.post(
        f'/api/vocabulary/lists/{list_id}/words',
        json={
            'word': 'Resilient',
            'definition': 'Able to recover quickly.',
            'example': 'She is resilient.',
        },
        headers=auth_headers,
    )
    assert created_word.status_code == 201
    word = created_word.get_json()['word']
    assert word['is_favorite'] is False
    assert word['is_learned'] is False

    updated = client.put(
        f"/api/vocabulary/words/{word['id']}",
        json={'is_favorite': True},
        headers=auth_headers,
    )
    assert updated.status_code == 200
    assert updated.get_json()['word']['is_favorite'] is True

    all_words = client.get('/api/vocabulary/words', headers=auth_headers)
    assert all_words.status_code == 200
    assert len(all_words.get_json()['words']) == 1

    due = client.get('/api/review/due', headers=auth_headers)
    assert due.status_code == 200
    reviews = due.get_json()['reviews']
    assert len(reviews) == 1
    review_id = reviews[0]['id']

    # First attempt fails (Again -> quality 1), then second attempt passes (Good -> quality 4).
    fail_res = client.post(
        f'/api/review/{review_id}',
        json={'quality': 1},
        headers=auth_headers,
    )
    assert fail_res.status_code == 200
    assert fail_res.get_json()['review']['word']['is_learned'] is False

    pass_res = client.post(
        f'/api/review/{review_id}',
        json={'quality': 4},
        headers=auth_headers,
    )
    assert pass_res.status_code == 200
    assert pass_res.get_json()['review']['word']['is_learned'] is True

    # Historical accuracy across 2 attempts (1 fail, 1 pass) must be 50%, not 100%.
    stats_res = client.get('/api/vocabulary/stats', headers=auth_headers)
    assert stats_res.status_code == 200
    stats = stats_res.get_json()['stats']
    assert stats['list_count'] == 1
    assert stats['total_words'] == 1
    assert stats['learned_words'] == 1
    assert stats['favorite_words'] == 1
    assert stats['due_cards'] == 0
    assert stats['reviewed_today'] == 2
    assert stats['accuracy_rate'] == 50
    assert stats['days_active'] == 1
    assert stats['streak_days'] == 1


def test_ai_generate_requires_key(client, auth_headers):
    res = client.post(
        '/api/ai/generate',
        json={'word': 'resilient'},
        headers=auth_headers,
    )
    assert res.status_code == 503
