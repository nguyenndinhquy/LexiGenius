from flask import Flask

def create_app():
    app = Flask(__name__)
    @app.route('/')
    def home():
        return 'Hello, Flask is running!'
    # Register blueprints here
    return app
