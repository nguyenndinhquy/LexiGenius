import os
import sys
import tempfile

import pytest

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app
from app.config import Config
from app.extensions import db


@pytest.fixture()
def app():
    fd, db_path = tempfile.mkstemp(prefix='lexigenius-test-', suffix='.sqlite3')
    os.close(fd)

    class TestConfig(Config):
        TESTING = True
        SQLALCHEMY_DATABASE_URI = 'sqlite:///' + db_path.replace('\\', '/')
        OPENAI_API_KEY = ''
        GUARDIAN_API_KEY = ''
        SECRET_KEY = 'test-secret-key-at-least-32-bytes-long!'
        JWT_SECRET_KEY = 'test-secret-key-at-least-32-bytes-long!'

    flask_app = create_app(TestConfig)
    with flask_app.app_context():
        db.create_all()
    yield flask_app

    with flask_app.app_context():
        db.session.remove()
        db.engine.dispose()
    if os.path.exists(db_path):
        os.remove(db_path)


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def auth_headers(client):
    res = client.post(
        '/api/auth/register',
        json={'email': 'alex@example.com', 'password': 'password123'},
    )
    assert res.status_code == 201
    token = res.get_json()['access_token']
    return {'Authorization': f'Bearer {token}'}
