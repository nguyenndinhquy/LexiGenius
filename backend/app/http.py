from flask import jsonify, request


def json_error(message, status):
    return jsonify(error=message), status


def read_json():
    data = request.get_json(force=True, silent=True)
    if not isinstance(data, dict):
        return None
    return data
