def register_blueprints(app):
    from .ai_tools import ai_bp
    from .auth import auth_bp
    from .demo import demo_bp
    from .reading import reading_bp
    from .review import review_bp
    from .transfer import transfer_bp
    from .vocabulary import vocabulary_bp

    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(demo_bp, url_prefix='/api/auth')
    app.register_blueprint(vocabulary_bp, url_prefix='/api/vocabulary')
    app.register_blueprint(transfer_bp, url_prefix='/api/vocabulary')
    app.register_blueprint(review_bp, url_prefix='/api/review')
    app.register_blueprint(ai_bp, url_prefix='/api/ai')
    app.register_blueprint(reading_bp, url_prefix='/api/reading')
