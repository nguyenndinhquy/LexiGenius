import os
from datetime import timedelta
from pathlib import Path

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))


def load_local_env():
    try:
        from dotenv import load_dotenv
    except ImportError:
        return
    load_dotenv(Path(BASE_DIR).parent / '.env')


load_local_env()


def normalize_database_url(url):
    if url.startswith('postgres://'):
        return 'postgresql://' + url[len('postgres://'):]
    return url


def default_database_url():
    configured = os.environ.get('DATABASE_URL')
    if configured:
        return normalize_database_url(configured)
    return 'postgresql://postgres:postgres@localhost:5432/lexigenius_db'


DEV_SECRET_PLACEHOLDERS = {'', 'dev', 'dev-only-not-for-production-use-key'}


class Config:
    APP_ENV = os.environ.get('APP_ENV', os.environ.get('FLASK_ENV', 'development')).lower()
    DEBUG = os.environ.get('FLASK_DEBUG', '').lower() in ('1', 'true', 'yes')
    SECRET_KEY = os.environ.get('SECRET_KEY', 'dev-only-not-for-production-use-key')
    JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY') or SECRET_KEY
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=int(os.environ.get('JWT_ACCESS_MINUTES', '15')))
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(days=int(os.environ.get('JWT_REFRESH_DAYS', '7')))
    JWT_TOKEN_LOCATION = ['cookies', 'headers']
    JWT_ACCESS_COOKIE_NAME = 'lexi_access_token'
    JWT_REFRESH_COOKIE_NAME = 'lexi_refresh_token'
    JWT_ACCESS_COOKIE_PATH = '/api/'
    JWT_REFRESH_COOKIE_PATH = '/api/auth'
    JWT_COOKIE_SECURE = APP_ENV == 'production'
    JWT_COOKIE_HTTPONLY = True
    JWT_COOKIE_SAMESITE = 'Lax'
    JWT_COOKIE_CSRF_PROTECT = False
    RATELIMIT_STORAGE_URI = os.environ.get('RATELIMIT_STORAGE_URI', 'memory://')
    RATELIMIT_HEADERS_ENABLED = True
    FORCE_HTTPS = os.environ.get('FORCE_HTTPS', 'true').lower() in ('1', 'true', 'yes')
    SMTP_HOST = os.environ.get('SMTP_HOST', '')
    SMTP_PORT = int(os.environ.get('SMTP_PORT', '587'))
    SMTP_USER = os.environ.get('SMTP_USER', '')
    SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD', '')
    SMTP_FROM = os.environ.get('SMTP_FROM', 'noreply@lexigenius.local')
    FRONTEND_URL = os.environ.get('FRONTEND_URL', 'http://localhost:5173').rstrip('/')
    SQLALCHEMY_DATABASE_URI = default_database_url()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    MAX_CONTENT_LENGTH = 10 * 1024 * 1024  # uploads (CSV/.apkg imports)
    DB_INIT_RETRIES = int(os.environ.get('DB_INIT_RETRIES', '15'))
    DB_INIT_DELAY = float(os.environ.get('DB_INIT_DELAY', '1'))
    OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY', '')
    OPENAI_BASE_URL = os.environ.get('OPENAI_BASE_URL', 'https://api.openai.com/v1').rstrip('/')
    OPENAI_MODEL = os.environ.get('OPENAI_MODEL', 'gpt-4o-mini')
    # The Guardian's "test" key works for development; register a free key for production.
    # Empty disables The Guardian, leaving Wikipedia as the only article source.
    GUARDIAN_API_KEY = os.environ.get('GUARDIAN_API_KEY', 'test')
    # One-click demo account with the sample decks. On by default outside production.
    DEMO_MODE = os.environ.get('DEMO_MODE', str(APP_ENV != 'production')).lower() in ('1', 'true', 'yes')
    DEMO_EMAIL = os.environ.get('DEMO_EMAIL', 'demo@lexigenius.local')
    DEMO_PASSWORD = os.environ.get('DEMO_PASSWORD', 'demo12345')
    CORS_ORIGINS = [
        origin.strip()
        for origin in os.environ.get(
            'CORS_ORIGINS',
            'http://localhost:5173,http://127.0.0.1:5173',
        ).split(',')
        if origin.strip()
    ]
