from flask import Flask
from flask_cors import CORS
from .views import main_blueprint
from .routes.vocabulary import vocabulary_bp
from .routes.auth import auth_bp
from .extensions import db
from .config import Config

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    
    # Enable CORS for frontend communication
    CORS(app, origins=['http://localhost:5173', 'http://127.0.0.1:5173'])
    
    # Initialize extensions
    db.init_app(app)
    
    # Register blueprints
    app.register_blueprint(main_blueprint)
    app.register_blueprint(vocabulary_bp)
    app.register_blueprint(auth_bp)
    
    # Create tables
    with app.app_context():
        db.create_all()
    
    return app