from flask import jsonify
from flask_jwt_extended import JWTManager
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_migrate import Migrate
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import event
from sqlalchemy.engine import Engine

db = SQLAlchemy()
migrate = Migrate()
jwt = JWTManager()
limiter = Limiter(key_func=get_remote_address)


@jwt.unauthorized_loader
def missing_token(_error):
    return jsonify(error='Authentication required'), 401


@jwt.invalid_token_loader
def invalid_token(_error):
    return jsonify(error='Invalid token'), 401


@jwt.expired_token_loader
def expired_token(_header, _payload):
    return jsonify(error='Token expired'), 401


@jwt.revoked_token_loader
def revoked_token(_header, _payload):
    return jsonify(error='Token has been revoked'), 401


@jwt.token_in_blocklist_loader
def check_if_token_revoked(_jwt_header, jwt_payload):
    from .models import TokenBlocklist

    jti = jwt_payload.get('jti')
    if not jti:
        return True
    return db.session.query(TokenBlocklist.id).filter_by(jti=jti).first() is not None


@event.listens_for(Engine, 'connect')
def enable_sqlite_foreign_keys(dbapi_connection, _connection_record):
    if not type(dbapi_connection).__module__.startswith('sqlite3'):
        return
    cursor = dbapi_connection.cursor()
    cursor.execute('PRAGMA foreign_keys=ON')
    cursor.close()
