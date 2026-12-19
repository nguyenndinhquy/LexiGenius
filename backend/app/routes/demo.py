"""A ready-made demo account, so the app can be tried without signing up.

Enabled by ``DEMO_MODE`` (on by default outside production). The account gets the
built-in sample decks the first time it is used.
"""

import click
from flask import Blueprint, current_app, jsonify

from ..extensions import db, limiter
from ..http import json_error
from ..models import User, VocabList
from .auth import _auth_response
from .transfer import add_deck, load_decks

demo_bp = Blueprint('demo', __name__)


def ensure_demo_user():
    """Create the demo user if needed and give it the sample decks once."""
    email = current_app.config['DEMO_EMAIL'].lower()
    user = User.query.filter(db.func.lower(User.email) == email).first()
    if user is None:
        user = User(email=email, is_verified=True)
        user.set_password(current_app.config['DEMO_PASSWORD'])
        db.session.add(user)
        db.session.commit()
    if not db.session.query(VocabList.query.filter_by(user_id=user.id).exists()).scalar():
        for deck in load_decks().values():
            add_deck(user, deck)
    return user


@demo_bp.get('/demo')
def demo_info():
    if not current_app.config['DEMO_MODE']:
        return jsonify(enabled=False)
    return jsonify(
        enabled=True,
        email=current_app.config['DEMO_EMAIL'],
        password=current_app.config['DEMO_PASSWORD'],
    )


@demo_bp.post('/demo')
@limiter.limit('10 per minute')
def demo_login():
    if not current_app.config['DEMO_MODE']:
        return json_error('Demo mode is disabled', 404)
    return _auth_response(ensure_demo_user(), 200)


@demo_bp.cli.command('seed')
def seed_demo():
    """Create the demo account with the sample decks: flask --app wsgi demo seed."""
    user = ensure_demo_user()
    lists = VocabList.query.filter_by(user_id=user.id).count()
    click.echo(f'Demo account: {user.email} / {current_app.config["DEMO_PASSWORD"]} ({lists} lists)')
