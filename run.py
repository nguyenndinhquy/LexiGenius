# File này chỉ dùng để chuyển hướng chạy Flask app theo cấu trúc mới (MVC)
# Vui lòng sử dụng backend/app/__init__.py và backend/app/views.py để phát triển ứng dụng

from backend.app import create_app

app = create_app()

if __name__ == "__main__":
    app.run(debug=True)