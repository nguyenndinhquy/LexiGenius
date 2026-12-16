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


def test_pagination_timezone_request_id_and_error_handler(app, client, auth_headers):
    # X-Request-ID roundtrip
    health = client.get('/api/health', headers={'X-Request-ID': 'req-test-123'})
    assert health.status_code == 200
    assert health.headers.get('X-Request-ID') == 'req-test-123'

    # Update user timezone
    tz_res = client.put(
        '/api/auth/me',
        json={'timezone': 'Asia/Ho_Chi_Minh'},
        headers=auth_headers,
    )
    assert tz_res.status_code == 200
    assert tz_res.get_json()['user']['timezone'] == 'Asia/Ho_Chi_Minh'

    bad_tz = client.put(
        '/api/auth/me',
        json={'timezone': 'Invalid/Zone'},
        headers=auth_headers,
    )
    assert bad_tz.status_code == 400

    # Create list and 3 words to test pagination and word_count
    lst = client.post('/api/vocabulary/lists', json={'name': 'Pack'}, headers=auth_headers)
    assert lst.status_code == 201
    list_id = lst.get_json()['list']['id']

    for term in ('alpha', 'beta', 'gamma'):
        res = client.post(
            f'/api/vocabulary/lists/{list_id}/words',
            json={'word': term, 'definition': f'def {term}'},
            headers=auth_headers,
        )
        assert res.status_code == 201

    lists_res = client.get('/api/vocabulary/lists', headers=auth_headers)
    assert lists_res.status_code == 200
    assert lists_res.get_json()['lists'][0]['word_count'] == 3

    page1 = client.get(
        f'/api/vocabulary/lists/{list_id}/words?limit=2&offset=0',
        headers=auth_headers,
    )
    assert page1.status_code == 200
    p1_data = page1.get_json()
    assert len(p1_data['words']) == 2
    assert p1_data['pagination'] == {'total': 3, 'limit': 2, 'offset': 0, 'has_more': True}

    page2 = client.get('/api/vocabulary/words?limit=2&offset=2', headers=auth_headers)
    assert page2.status_code == 200
    p2_data = page2.get_json()
    assert len(p2_data['words']) == 1
    assert p2_data['pagination'] == {'total': 3, 'limit': 2, 'offset': 2, 'has_more': False}

    due_page = client.get('/api/review/due?limit=2&offset=0', headers=auth_headers)
    assert due_page.status_code == 200
    assert due_page.get_json()['pagination']['total'] == 3

    # Stats respects user timezone
    stats = client.get('/api/vocabulary/stats', headers=auth_headers)
    assert stats.status_code == 200
    assert stats.get_json()['stats']['timezone'] == 'Asia/Ho_Chi_Minh'


def test_500_json_handler(app):
    @app.get('/api/test-boom')
    def boom():
        raise RuntimeError('boom')

    app.config['PROPAGATE_EXCEPTIONS'] = False
    boom_res = app.test_client().get('/api/test-boom', headers={'X-Request-ID': 'req-boom'})
    assert boom_res.status_code == 500
    boom_json = boom_res.get_json()
    assert boom_json['error'] == 'Internal server error'
    assert boom_json['request_id'] == 'req-boom'


def _register(client, email='sec@example.com', password='password123'):
    res = client.post('/api/auth/register', json={'email': email, 'password': password})
    assert res.status_code == 201
    return res.get_json()


def test_logout_revokes_tokens(app):
    client = app.test_client(use_cookies=False)
    data = _register(client)
    headers = {'Authorization': f"Bearer {data['access_token']}"}
    assert client.get('/api/auth/me', headers=headers).status_code == 200

    out = client.post(
        '/api/auth/logout', headers=headers, json={'refresh_token': data['refresh_token']}
    )
    assert out.status_code == 200
    assert client.get('/api/auth/me', headers=headers).status_code == 401

    refresh = client.post(
        '/api/auth/refresh',
        headers={'Authorization': f"Bearer {data['refresh_token']}"},
    )
    assert refresh.status_code == 401


def test_refresh_rejects_access_token_and_issues_new_one(app):
    client = app.test_client(use_cookies=False)
    data = _register(client)
    bad = client.post(
        '/api/auth/refresh', headers={'Authorization': f"Bearer {data['access_token']}"}
    )
    assert bad.status_code == 401
    ok = client.post(
        '/api/auth/refresh', headers={'Authorization': f"Bearer {data['refresh_token']}"}
    )
    assert ok.status_code == 200
    assert ok.get_json()['access_token']


def test_change_password(client):
    data = _register(client)
    headers = {'Authorization': f"Bearer {data['access_token']}"}
    wrong = client.post(
        '/api/auth/change-password',
        json={'current_password': 'nope-nope', 'new_password': 'newpassword1'},
        headers=headers,
    )
    assert wrong.status_code == 400
    ok = client.post(
        '/api/auth/change-password',
        json={'current_password': 'password123', 'new_password': 'newpassword1'},
        headers=headers,
    )
    assert ok.status_code == 200
    login = client.post(
        '/api/auth/login', json={'email': 'sec@example.com', 'password': 'newpassword1'}
    )
    assert login.status_code == 200


def test_password_reset_and_email_verification(app, client, monkeypatch):
    sent = {}
    import app.routes.auth as auth_routes

    monkeypatch.setattr(
        auth_routes, 'send_password_reset_email', lambda to, tok: sent.update(reset=tok)
    )
    monkeypatch.setattr(
        auth_routes, 'send_verification_email', lambda to, tok: sent.update(verify=tok)
    )
    _register(client)
    assert 'verify' in sent

    verified = client.post('/api/auth/verify-email', json={'token': sent['verify']})
    assert verified.status_code == 200
    assert verified.get_json()['user']['is_verified'] is True
    again = client.post('/api/auth/verify-email', json={'token': sent['verify']})
    assert again.status_code == 400

    unknown = client.post('/api/auth/forgot-password', json={'email': 'ghost@example.com'})
    assert unknown.status_code == 200
    assert 'reset' not in sent

    known = client.post('/api/auth/forgot-password', json={'email': 'sec@example.com'})
    assert known.status_code == 200
    reset = client.post(
        '/api/auth/reset-password',
        json={'token': sent['reset'], 'new_password': 'resetpass123'},
    )
    assert reset.status_code == 200
    reuse = client.post(
        '/api/auth/reset-password',
        json={'token': sent['reset'], 'new_password': 'another12345'},
    )
    assert reuse.status_code == 400
    login = client.post(
        '/api/auth/login', json={'email': 'sec@example.com', 'password': 'resetpass123'}
    )
    assert login.status_code == 200


def test_login_rate_limited(client):
    from app.extensions import limiter

    limiter.reset()
    codes = [
        client.post(
            '/api/auth/login', json={'email': 'x@example.com', 'password': 'wrongpass1'}
        ).status_code
        for _ in range(12)
    ]
    assert codes[0] == 401
    assert 429 in codes
    limiter.reset()


def test_ai_error_does_not_leak_upstream_detail(client, auth_headers, monkeypatch):
    import app.routes.ai_tools as ai_routes
    from app.services.llm_service import LLMError

    def boom(_word):
        raise LLMError('LLM request failed (401)', 'invalid api key sk-secret')

    monkeypatch.setattr(ai_routes, 'generate_study_pack', boom)
    res = client.post('/api/ai/generate', json={'word': 'resilient'}, headers=auth_headers)
    assert res.status_code == 502
    body = res.get_data(as_text=True)
    assert 'sk-secret' not in body and '401' not in body
