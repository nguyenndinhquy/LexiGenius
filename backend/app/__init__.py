import os
import time

from flask import Flask, jsonify
from flask_cors import CORS
from flask_migrate import upgrade
from sqlalchemy.exc import OperationalError

from .config import BASE_DIR, DEV_SECRET_PLACEHOLDERS, Config, normalize_database_url
from .extensions import db, jwt, migrate


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    _validate_secrets(app)
    app.config['SQLALCHEMY_DATABASE_URI'] = normalize_database_url(
        app.config['SQLALCHEMY_DATABASE_URI']
    )
    if app.config['SQLALCHEMY_DATABASE_URI'].startswith('postgresql'):
        app.config['SQLALCHEMY_ENGINE_OPTIONS'] = {'pool_pre_ping': True}
    app.json.ensure_ascii = False

    db.init_app(app)
    jwt.init_app(app)
    migrate.init_app(app, db)
    CORS(
        app,
        resources={r'/api/*': {'origins': app.config['CORS_ORIGINS']}},
    )

    from . import models  # noqa: F401
    from .routes import register_blueprints

    register_blueprints(app)
    _register_error_handlers(app)
    _init_database(app)

    @app.get('/api/health')
    def health():
        return jsonify(status='ok')

    return app


def _register_error_handlers(app):
    @app.errorhandler(404)
    def not_found(_error):
        return jsonify(error='Not found'), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify(error='Method not allowed'), 405


def _validate_secrets(app):
    if app.config.get('TESTING'):
        return
    if app.config.get('APP_ENV') != 'production':
        return
    for key in ('SECRET_KEY', 'JWT_SECRET_KEY'):
        val = (app.config.get(key) or '').strip()
        if val in DEV_SECRET_PLACEHOLDERS:
            raise RuntimeError(f'{key} must be set to a secure value in production')


def _init_database(app):
    uri = app.config['SQLALCHEMY_DATABASE_URI']
    attempts = 1 if uri.startswith('sqlite') else app.config.get('DB_INIT_RETRIES', 15)
    delay = app.config.get('DB_INIT_DELAY', 1)
    migrations_dir = os.path.join(BASE_DIR, 'migrations')
    versions_dir = os.path.join(migrations_dir, 'versions')
    has_migrations = os.path.isdir(versions_dir) and any(
        name.endswith('.py') for name in os.listdir(versions_dir)
    )
    for attempt in range(attempts):
        try:
            with app.app_context():
                if has_migrations:
                    upgrade(directory=migrations_dir)
                elif not os.path.isdir(migrations_dir):
                    db.create_all()
            return
        except OperationalError:
            if attempt >= attempts - 1:
                raise
            time.sleep(delay)
