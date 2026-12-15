import re
from functools import wraps

from flask import Blueprint, jsonify
from flask_jwt_extended import create_access_token, get_jwt_identity, jwt_required
from sqlalchemy.exc import IntegrityError

from ..extensions import db
from ..http import json_error, read_json
from ..models import User

auth_bp = Blueprint('auth', __name__)

EMAIL_PATTERN = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')


def login_required(view):
    @wraps(view)
    @jwt_required()
    def wrapper(*args, **kwargs):
        user = get_current_user()
        if user is None:
            return json_error('User not found', 401)
        return view(user, *args, **kwargs)

    return wrapper


def get_current_user():
    identity = get_jwt_identity()
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        return None
    return db.session.get(User, user_id)


def _password_error(password):
    if not isinstance(password, str):
        return 'Password must be a string'
    if len(password) < 8:
        return 'Password must be at least 8 characters'
    if len(password.encode('utf-8')) > 72:
        return 'Password must be at most 72 bytes'
    return None


def _auth_response(user, status):
    token = create_access_token(identity=str(user.id))
    return jsonify(access_token=token, user=user.to_dict()), status


@auth_bp.post('/register')
def register():
    data = read_json()
    if data is None:
        return json_error('JSON object is required', 400)

    email = data.get('email')
    password = data.get('password')
    if not isinstance(email, str) or not EMAIL_PATTERN.match(email.strip().lower()):
        return json_error('A valid email is required', 400)
    email = email.strip().lower()

    password_error = _password_error(password)
    if password_error:
        return json_error(password_error, 400)

    existing = User.query.filter(db.func.lower(User.email) == email).first()
    if existing is not None:
        return json_error('Email is already registered', 409)

    user = User(email=email)
    user.set_password(password)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return json_error('Email is already registered', 409)

    return _auth_response(user, 201)


@auth_bp.post('/login')
def login():
    data = read_json()
    if data is None:
        return json_error('JSON object is required', 400)

    email = data.get('email')
    password = data.get('password')
    if not isinstance(email, str) or not isinstance(password, str):
        return json_error('Email and password are required', 400)

    user = User.query.filter(db.func.lower(User.email) == email.strip().lower()).first()
    if user is None or not user.check_password(password):
        return json_error('Invalid email or password', 401)

    return _auth_response(user, 200)


@auth_bp.get('/me')
@login_required
def me(user):
    return jsonify(user=user.to_dict())
