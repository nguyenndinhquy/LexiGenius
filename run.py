"""Điểm vào khi chạy local từ thư mục gốc của dự án.

Trong Docker, gunicorn dùng backend/wsgi.py.
"""

import os

from backend.app import create_app

app = create_app()

if __name__ == "__main__":
    app.run(
        debug=True,
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "5002")),
    )
