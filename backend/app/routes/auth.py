import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from functools import wraps

from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_jwt,
    get_jwt_identity,
    jwt_required,
    set_access_cookies,
    set_refresh_cookies,
    unset_jwt_cookies,
)
from sqlalchemy.exc import IntegrityError

from ..clock import utcnow
from ..extensions import db, limiter
from ..http import json_error, parse_schema
from ..models import AccountToken, TokenBlocklist, User
from ..schemas import (
    ChangePasswordRequest,
    EmailOnlyRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenOnlyRequest,
    UpdateProfileRequest,
)
from ..services.email_service import send_password_reset_email, send_verification_email

auth_bp = Blueprint('auth', __name__)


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


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode('utf-8')).hexdigest()


def _create_account_token(user_id: int, purpose: str, ttl: timedelta) -> str:
    raw_token = secrets.token_urlsafe(32)
    record = AccountToken(
        user_id=user_id,
        token_hash=_hash_token(raw_token),
        purpose=purpose,
        expires_at=utcnow() + ttl,
    )
    db.session.add(record)
    db.session.commit()
    return raw_token


def _consume_account_token(raw_token: str, purpose: str):
    token_hash = _hash_token(raw_token)
    record = AccountToken.query.filter_by(token_hash=token_hash, purpose=purpose).first()
    if record is None or record.used_at is not None or record.expires_at <= utcnow():
        return None
    return record


def _revoke_jwt_payload(jwt_payload):
    if not jwt_payload:
        return
    jti = jwt_payload.get('jti')
    if not jti:
        return
    if db.session.query(TokenBlocklist.id).filter_by(jti=jti).first() is not None:
        return
    exp_ts = jwt_payload.get('exp')
    expires_at = (
        datetime.fromtimestamp(exp_ts, tz=timezone.utc).replace(tzinfo=None)
        if isinstance(exp_ts, (int, float))
        else None
    )
    sub = jwt_payload.get('sub')
    try:
        user_id = int(sub) if sub is not None else None
    except (TypeError, ValueError):
        user_id = None
    db.session.add(
        TokenBlocklist(
            jti=jti,
            token_type=jwt_payload.get('type', 'access'),
            user_id=user_id,
            expires_at=expires_at,
        )
    )


def _auth_response(user, status):
    access_token = create_access_token(identity=str(user.id))
    refresh_token = create_refresh_token(identity=str(user.id))
    response = jsonify(
        access_token=access_token,
        refresh_token=refresh_token,
        user=user.to_dict(),
    )
    set_access_cookies(response, access_token)
    set_refresh_cookies(response, refresh_token)
    return response, status


@auth_bp.post('/register')
@limiter.limit('10 per minute')
def register():
    payload, err = parse_schema(RegisterRequest)
    if err is not None:
        return err

    existing = User.query.filter(db.func.lower(User.email) == payload.email).first()
    if existing is not None:
        return json_error('Email is already registered', 409)

    user = User(email=payload.email, timezone=payload.timezone)
    user.set_password(payload.password)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return json_error('Email is already registered', 409)

    verify_token = _create_account_token(user.id, 'verify_email', timedelta(hours=24))
    send_verification_email(user.email, verify_token)
    return _auth_response(user, 201)


@auth_bp.post('/login')
@limiter.limit('10 per minute')
def login():
    payload, err = parse_schema(LoginRequest)
    if err is not None:
        return err

    user = User.query.filter(db.func.lower(User.email) == payload.email).first()
    if user is None or not user.check_password(payload.password):
        return json_error('Invalid email or password', 401)

    return _auth_response(user, 200)


@auth_bp.post('/refresh')
@jwt_required(refresh=True)
def refresh():
    user = get_current_user()
    if user is None:
        return json_error('User not found', 401)

    access_token = create_access_token(identity=str(user.id))
    response = jsonify(access_token=access_token, user=user.to_dict())
    set_access_cookies(response, access_token)
    return response, 200


@auth_bp.post('/logout')
@jwt_required(optional=True)
def logout():
    jwt_payload = get_jwt()
    if jwt_payload:
        _revoke_jwt_payload(jwt_payload)

    refresh_cookie_name = current_app.config.get('JWT_REFRESH_COOKIE_NAME', 'lexi_refresh_token')
    body = request.get_json(silent=True) or {}
    raw_refresh = request.cookies.get(refresh_cookie_name) or (
        body.get('refresh_token') if isinstance(body, dict) else None
    )
    if raw_refresh:
        try:
            refresh_payload = decode_token(raw_refresh, allow_expired=True)
            _revoke_jwt_payload(refresh_payload)
        except Exception:
            pass

    db.session.commit()
    response = jsonify(message='Logged out')
    unset_jwt_cookies(response)
    return response, 200


@auth_bp.get('/me')
@login_required
def me(user):
    return jsonify(user=user.to_dict())


@auth_bp.route('/me', methods=['PUT', 'PATCH'])
@login_required
def update_me(user):
    payload, err = parse_schema(UpdateProfileRequest)
    if err is not None:
        return err

    if payload.timezone is not None:
        user.timezone = payload.timezone
    if payload.daily_new_limit is not None:
        user.daily_new_limit = payload.daily_new_limit
    if payload.card_types is not None:
        user.card_types = payload.card_types
    db.session.commit()
    return jsonify(user=user.to_dict())


@auth_bp.post('/change-password')
@login_required
def change_password(user):
    payload, err = parse_schema(ChangePasswordRequest)
    if err is not None:
        return err

    if not user.check_password(payload.current_password):
        return json_error('Current password is incorrect', 400)

    user.set_password(payload.new_password)
    db.session.commit()
    return jsonify(message='Password updated'), 200


@auth_bp.post('/verify-email')
def verify_email():
    payload, err = parse_schema(TokenOnlyRequest)
    if err is not None:
        return err

    record = _consume_account_token(payload.token, 'verify_email')
    if record is None:
        return json_error('Invalid or expired verification token', 400)

    record.used_at = utcnow()
    record.user.is_verified = True
    db.session.commit()
    return jsonify(message='Email verified', user=record.user.to_dict()), 200


@auth_bp.post('/resend-verification')
@limiter.limit('5 per minute')
def resend_verification():
    payload, err = parse_schema(EmailOnlyRequest)
    if err is not None:
        return err

    user = User.query.filter(db.func.lower(User.email) == payload.email).first()
    if user is not None and not user.is_verified:
        verify_token = _create_account_token(user.id, 'verify_email', timedelta(hours=24))
        send_verification_email(user.email, verify_token)

    return jsonify(message='If your account exists and is unverified, a verification email has been sent.'), 200


@auth_bp.post('/forgot-password')
@limiter.limit('5 per minute')
def forgot_password():
    payload, err = parse_schema(EmailOnlyRequest)
    if err is not None:
        return err

    user = User.query.filter(db.func.lower(User.email) == payload.email).first()
    if user is not None:
        reset_token = _create_account_token(user.id, 'reset_password', timedelta(hours=1))
        send_password_reset_email(user.email, reset_token)

    return jsonify(message='If an account with that email exists, a password reset link has been sent.'), 200


@auth_bp.post('/reset-password')
@limiter.limit('10 per minute')
def reset_password():
    payload, err = parse_schema(ResetPasswordRequest)
    if err is not None:
        return err

    record = _consume_account_token(payload.token, 'reset_password')
    if record is None:
        return json_error('Invalid or expired reset token', 400)

    record.used_at = utcnow()
    record.user.set_password(payload.new_password)
    db.session.commit()
    return jsonify(message='Password has been reset'), 200
