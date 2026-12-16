from flask import jsonify, request
from pydantic import ValidationError

from .schemas import PaginationParams


def json_error(message, status, **extra):
    payload = {'error': message, **extra}
    return jsonify(payload), status


def read_json():
    data = request.get_json(force=True, silent=True)
    if not isinstance(data, dict):
        return None
    return data


def _format_validation_error(exc: ValidationError) -> str:
    first = exc.errors()[0]
    msg = first.get('msg', 'Invalid request data')
    if msg.startswith('Value error, '):
        msg = msg[len('Value error, '):]
    loc = [str(part) for part in first.get('loc', ()) if part != '__root__']
    if loc and 'is required' not in msg.lower() and loc[0] not in msg:
        return f'{loc[0]}: {msg}'
    return msg


def parse_schema(schema_cls):
    data = read_json()
    if data is None:
        return None, json_error('JSON object is required', 400)
    try:
        return schema_cls.model_validate(data), None
    except ValidationError as exc:
        return None, json_error(_format_validation_error(exc), 400)


def parse_pagination():
    try:
        params = PaginationParams.model_validate(
            {
                'limit': request.args.get('limit', 50),
                'offset': request.args.get('offset', 0),
            }
        )
        return params, None
    except ValidationError as exc:
        return None, json_error(_format_validation_error(exc), 400)


def pagination_meta(total: int, params: PaginationParams) -> dict:
    return {
        'total': total,
        'limit': params.limit,
        'offset': params.offset,
        'has_more': params.offset + params.limit < total,
    }
