from flask import Blueprint, send_from_directory
import os

main_blueprint = Blueprint('main', __name__)

@main_blueprint.route('/')
def home():
    # Đường dẫn tuyệt đối tới thư mục public của frontend
    frontend_public = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../frontend/public'))
    return send_from_directory(frontend_public, 'index.html')