import json
import logging
import time
import uuid
from pathlib import Path

from flask import Flask, g, has_request_context, jsonify, request
from flask_cors import CORS
from flask_talisman import Talisman
from werkzeug.exceptions import HTTPException

from .config import DEV_SECRET_PLACEHOLDERS, Config, normalize_database_url
from .extensions import db, jwt, limiter, migrate

MIGRATIONS_DIR = Path(__file__).resolve().parent.parent / 'migrations'


class _JsonLogFormatter(logging.Formatter):
    def format(self, record):
        payload = {
            'timestamp': self.formatTime(record, '%Y-%m-%dT%H:%M:%S%z'),
            'level': record.levelname,
            'logger': record.name,
            'message': record.getMessage(),
        }
        if has_request_context() and getattr(g, 'request_id', None):
            payload['request_id'] = g.request_id
        for field in ('method', 'path', 'status', 'duration_ms'):
            val = getattr(record, field, None)
            if val is not None:
                payload[field] = val
        if record.exc_info:
            payload['exception'] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


def _configure_logging(app):
    handler = logging.StreamHandler()
    handler.setFormatter(_JsonLogFormatter())
    app.logger.handlers = [handler]
    app.logger.setLevel(logging.INFO)
    app.logger.propagate = False


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    _configure_logging(app)
    _validate_secrets(app)
    app.config['SQLALCHEMY_DATABASE_URI'] = normalize_database_url(
        app.config['SQLALCHEMY_DATABASE_URI']
    )
    if app.config['SQLALCHEMY_DATABASE_URI'].startswith('postgresql'):
        app.config['SQLALCHEMY_ENGINE_OPTIONS'] = {'pool_pre_ping': True}
    app.json.ensure_ascii = False

    db.init_app(app)
    jwt.init_app(app)
    # Absolute, so `flask db` works from the repository root as well as backend/.
    migrate.init_app(app, db, directory=str(MIGRATIONS_DIR))
    limiter.init_app(app)
    CORS(
        app,
        resources={r'/api/*': {'origins': app.config['CORS_ORIGINS']}},
        supports_credentials=True,
    )
    if app.config.get('APP_ENV') == 'production' and not app.config.get('TESTING'):
        Talisman(
            app,
            force_https=app.config.get('FORCE_HTTPS', True),
            content_security_policy={
                'default-src': "'self'",
                'img-src': ["'self'", 'data:'],
                'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
                'font-src': ["'self'", 'https://fonts.gstatic.com'],
                'script-src': ["'self'"],
            },
        )

    from . import models  # noqa: F401
    from .routes import register_blueprints

    register_blueprints(app)
    _register_request_hooks(app)
    _register_error_handlers(app)

    @app.get('/api/health')
    def health():
        return jsonify(status='ok')

    return app


def _register_request_hooks(app):
    @app.before_request
    def start_request():
        incoming_id = (request.headers.get('X-Request-ID') or '').strip()
        g.request_id = incoming_id[:64] if incoming_id else uuid.uuid4().hex
        g.request_started_at = time.monotonic()

    @app.after_request
    def finish_request(response):
        request_id = getattr(g, 'request_id', None)
        if request_id:
            response.headers['X-Request-ID'] = request_id
        started = getattr(g, 'request_started_at', None)
        duration_ms = round((time.monotonic() - started) * 1000, 2) if started else None
        app.logger.info(
            'http_request',
            extra={
                'method': request.method,
                'path': request.path,
                'status': response.status_code,
                'duration_ms': duration_ms,
            },
        )
        return response


def _register_error_handlers(app):
    @app.errorhandler(404)
    def not_found(_error):
        return jsonify(error='Not found', request_id=getattr(g, 'request_id', None)), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify(
            error='Method not allowed',
            request_id=getattr(g, 'request_id', None),
        ), 405

    @app.errorhandler(429)
    def rate_limit_exceeded(_error):
        return jsonify(
            error='Too many requests. Please try again later.',
            request_id=getattr(g, 'request_id', None),
        ), 429

    @app.errorhandler(500)
    def internal_error(error):
        app.logger.exception('Unhandled server error: %s', error)
        return jsonify(
            error='Internal server error',
            request_id=getattr(g, 'request_id', None),
        ), 500

    @app.errorhandler(Exception)
    def unhandled_exception(error):
        if isinstance(error, HTTPException):
            return jsonify(
                error=error.description or error.name,
                request_id=getattr(g, 'request_id', None),
            ), error.code
        app.logger.exception('Unhandled exception: %s', error)
        return jsonify(
            error='Internal server error',
            request_id=getattr(g, 'request_id', None),
        ), 500


def _validate_secrets(app):
    if app.config.get('TESTING'):
        return
    if app.config.get('APP_ENV') != 'production':
        return
    for key in ('SECRET_KEY', 'JWT_SECRET_KEY'):
        val = (app.config.get(key) or '').strip()
        if val in DEV_SECRET_PLACEHOLDERS:
            raise RuntimeError(f'{key} must be set to a secure value in production')
