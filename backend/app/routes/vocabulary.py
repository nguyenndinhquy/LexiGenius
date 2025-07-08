from flask import Blueprint, request, jsonify
from ..models import Vocabulary, db
from ..extensions import db

vocabulary_bp = Blueprint('vocabulary', __name__, url_prefix='/api/vocabulary')

@vocabulary_bp.route('/', methods=['GET'])
def get_vocabulary():
    """Get all vocabulary words"""
    try:
        # For now, get all vocabulary words (later can filter by user_id)
        vocabulary_words = Vocabulary.query.all()
        return jsonify([word.to_dict() for word in vocabulary_words]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@vocabulary_bp.route('/', methods=['POST'])
def create_vocabulary():
    """Create a new vocabulary word"""
    try:
        data = request.get_json()
        
        if not data or 'word' not in data or 'definition' not in data:
            return jsonify({'error': 'Word and definition are required'}), 400
        
        vocabulary = Vocabulary(
            word=data['word'],
            definition=data['definition'],
            example=data.get('example', ''),
            user_id=data.get('user_id')  # Optional for now
        )
        
        db.session.add(vocabulary)
        db.session.commit()
        
        return jsonify(vocabulary.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@vocabulary_bp.route('/<int:vocab_id>', methods=['PUT'])
def update_vocabulary(vocab_id):
    """Update a vocabulary word"""
    try:
        vocabulary = Vocabulary.query.get_or_404(vocab_id)
        data = request.get_json()
        
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        if 'word' in data:
            vocabulary.word = data['word']
        if 'definition' in data:
            vocabulary.definition = data['definition']
        if 'example' in data:
            vocabulary.example = data['example']
        if 'is_mastered' in data:
            vocabulary.is_mastered = data['is_mastered']
        
        db.session.commit()
        return jsonify(vocabulary.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@vocabulary_bp.route('/<int:vocab_id>', methods=['DELETE'])
def delete_vocabulary(vocab_id):
    """Delete a vocabulary word"""
    try:
        vocabulary = Vocabulary.query.get_or_404(vocab_id)
        db.session.delete(vocabulary)
        db.session.commit()
        return jsonify({'message': 'Vocabulary word deleted successfully'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@vocabulary_bp.route('/seed', methods=['POST'])
def seed_vocabulary():
    """Seed database with initial vocabulary data"""
    try:
        # Check if vocabulary already exists
        if Vocabulary.query.first():
            return jsonify({'message': 'Vocabulary already exists'}), 200
        
        initial_vocabulary = [
            {
                'word': 'Abundant',
                'definition': 'Existing in large quantities; plentiful.',
                'example': 'The country has an abundant supply of natural resources.'
            },
            {
                'word': 'Diligent',
                'definition': 'Having or showing care and conscientiousness in one\'s work or duties.',
                'example': 'The diligent student spent hours preparing for the exam.'
            },
            {
                'word': 'Eloquent',
                'definition': 'Fluent or persuasive in speaking or writing.',
                'example': 'She delivered an eloquent speech that moved the audience.'
            },
            {
                'word': 'Resilient',
                'definition': 'Able to withstand or recover quickly from difficult conditions.',
                'example': 'Children are often more resilient than adults.'
            },
            {
                'word': 'Vivid',
                'definition': 'Producing powerful feelings or strong, clear images in the mind.',
                'example': 'He gave a vivid description of the scene.'
            },
            {
                'word': 'Meticulous',
                'definition': 'Showing great attention to detail; very careful and precise.',
                'example': 'The artist\'s work was meticulous, with every detail perfectly rendered.'
            },
            {
                'word': 'Profound',
                'definition': 'Very great or intense; having or showing great knowledge or insight.',
                'example': 'The book contains profound truths about the nature of life.'
            },
            {
                'word': 'Serene',
                'definition': 'Calm, peaceful, and untroubled; tranquil.',
                'example': 'The serene lake was a perfect spot for meditation.'
            },
            {
                'word': 'Tenacious',
                'definition': 'Tending to keep a firm hold of something; not readily relinquishing a position, principle, or course of action.',
                'example': 'The tenacious reporter wouldn\'t give up on the story.'
            },
            {
                'word': 'Versatile',
                'definition': 'Able to adapt or be adapted to many different functions or activities.',
                'example': 'The versatile actor could play any role, from comedy to drama.'
            }
        ]
        
        for vocab_data in initial_vocabulary:
            vocabulary = Vocabulary(**vocab_data)
            db.session.add(vocabulary)
        
        db.session.commit()
        return jsonify({'message': f'Successfully seeded {len(initial_vocabulary)} vocabulary words'}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500
