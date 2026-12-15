from flask import jsonify
from flask_jwt_extended import JWTManager
from flask_migrate import Migrate
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import event
from sqlalchemy.engine import Engine

db = SQLAlchemy()
migrate = Migrate()
jwt = JWTManager()


@jwt.unauthorized_loader
def missing_token(_error):
    return jsonify(error='Authentication required'), 401


@jwt.invalid_token_loader
def invalid_token(_error):
    return jsonify(error='Invalid token'), 401


@jwt.expired_token_loader
def expired_token(_header, _payload):
    return jsonify(error='Token expired'), 401


@event.listens_for(Engine, 'connect')
def enable_sqlite_foreign_keys(dbapi_connection, _connection_record):
    if not type(dbapi_connection).__module__.startswith('sqlite3'):
        return
    cursor = dbapi_connection.cursor()
    cursor.execute('PRAGMA foreign_keys=ON')
    cursor.close()
