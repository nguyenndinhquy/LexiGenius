from app import create_app
from app.config import Config


def _lists(client):
    return client.get('/api/vocabulary/lists').get_json()['lists']


def test_demo_login_seeds_sample_decks_once(client):
    info = client.get('/api/auth/demo').get_json()
    assert info['enabled'] is True

    res = client.post('/api/auth/demo')
    assert res.status_code == 200
    assert res.get_json()['user']['email'] == info['email']
    first = _lists(client)
    assert len(first) >= 2
    assert all(item['word_count'] > 0 for item in first)

    assert client.post('/api/auth/demo').status_code == 200
    assert len(_lists(client)) == len(first)

    login = client.post('/api/auth/login', json={'email': info['email'], 'password': info['password']})
    assert login.status_code == 200


def test_demo_disabled(app):
    class DisabledConfig(Config):
        TESTING = True
        DEMO_MODE = False
        SQLALCHEMY_DATABASE_URI = app.config['SQLALCHEMY_DATABASE_URI']
        SECRET_KEY = app.config['SECRET_KEY']
        JWT_SECRET_KEY = app.config['JWT_SECRET_KEY']

    client = create_app(DisabledConfig).test_client()
    assert client.get('/api/auth/demo').get_json() == {'enabled': False}
    assert client.post('/api/auth/demo').status_code == 404


def test_seed_command(app):
    result = app.test_cli_runner().invoke(args=['demo', 'seed'])
    assert result.exit_code == 0
    assert 'demo@lexigenius.local' in result.output
