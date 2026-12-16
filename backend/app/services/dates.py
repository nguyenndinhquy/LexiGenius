"""Helpers for grouping UTC timestamps by the user's local calendar day."""

from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from flask import request
from sqlalchemy import func

from ..clock import utcnow
from ..extensions import db
from ..schemas import validate_timezone_name


def resolve_timezone(user):
    """Timezone from ``?tz=`` if given (validated), else the user's setting."""
    requested = request.args.get('tz')
    if requested is not None:
        return validate_timezone_name(requested)
    return user.timezone or 'UTC'


def local_now(tz_name):
    return utcnow().replace(tzinfo=timezone.utc).astimezone(ZoneInfo(tz_name))


def local_day_start_utc(tz_name, day: date):
    """Naive-UTC instant at which ``day`` starts in ``tz_name``."""
    start = datetime.combine(day, time.min, tzinfo=ZoneInfo(tz_name))
    return start.astimezone(timezone.utc).replace(tzinfo=None)


def local_date_expr(column, tz_name, now_local: datetime):
    """SQL expression for the local calendar date of a naive-UTC ``column``.

    PostgreSQL converts properly per row (DST-aware). SQLite has no tz database,
    so it applies the current UTC offset, which is fine for dev and tests.
    """
    if db.engine.dialect.name == 'postgresql':
        return func.date(func.timezone(tz_name, func.timezone('UTC', column)))
    offset_seconds = int((now_local.utcoffset() or timedelta(0)).total_seconds())
    return func.date(column, f'{offset_seconds:+d} seconds')


def as_date(value):
    return value if isinstance(value, date) else date.fromisoformat(str(value))
