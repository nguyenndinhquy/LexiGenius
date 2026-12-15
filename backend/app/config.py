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
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(days=7)
    SQLALCHEMY_DATABASE_URI = default_database_url()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    DB_INIT_RETRIES = int(os.environ.get('DB_INIT_RETRIES', '15'))
    DB_INIT_DELAY = float(os.environ.get('DB_INIT_DELAY', '1'))
    OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY', '')
    OPENAI_BASE_URL = os.environ.get('OPENAI_BASE_URL', 'https://api.openai.com/v1').rstrip('/')
    OPENAI_MODEL = os.environ.get('OPENAI_MODEL', 'gpt-4o-mini')
    CORS_ORIGINS = [
        origin.strip()
        for origin in os.environ.get(
            'CORS_ORIGINS',
            'http://localhost:5173,http://127.0.0.1:5173',
        ).split(',')
        if origin.strip()
    ]
