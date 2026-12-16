"""AI word fields, saved quiz questions, AI cache, FSRS scheduling, daily new limit

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-12-16 16:00:00.000000

"""
import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision = 'c3d4e5f6a7b8'
down_revision = 'b2c3d4e5f6a7'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('daily_new_limit', sa.Integer(), nullable=False, server_default='20')
        )

    with op.batch_alter_table('words', schema=None) as batch_op:
        batch_op.add_column(sa.Column('ipa', sa.String(120), nullable=False, server_default=''))
        batch_op.add_column(sa.Column('meaning_vi', sa.Text(), nullable=False, server_default=''))
        # Plain ADD COLUMN with a default: no table rebuild on SQLite.
        batch_op.add_column(sa.Column('synonyms', sa.JSON(), nullable=False, server_default='[]'))
        batch_op.add_column(sa.Column('antonyms', sa.JSON(), nullable=False, server_default='[]'))

    op.create_table(
        'quiz_questions',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column(
            'word_id',
            sa.Integer(),
            sa.ForeignKey('words.id', ondelete='CASCADE'),
            nullable=False,
        ),
        sa.Column('question', sa.Text(), nullable=False),
        sa.Column('options', sa.JSON(), nullable=False),
        sa.Column('answer_index', sa.Integer(), nullable=False),
        sa.Column('explanation', sa.Text(), nullable=False, server_default=''),
        sa.Column('created_at', sa.DateTime(), nullable=False),
    )
    op.create_index('ix_quiz_questions_word_id', 'quiz_questions', ['word_id'])

    op.create_table(
        'ai_cache',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('cache_key', sa.String(64), nullable=False),
        sa.Column('kind', sa.String(32), nullable=False),
        sa.Column('payload', sa.JSON(), nullable=False),
        sa.Column('hits', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(), nullable=False),
    )
    op.create_index('ix_ai_cache_cache_key', 'ai_cache', ['cache_key'], unique=True)

    with op.batch_alter_table('reviews', schema=None) as batch_op:
        batch_op.add_column(sa.Column('state', sa.Integer(), nullable=False, server_default='1'))
        batch_op.add_column(sa.Column('step', sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column('stability', sa.Float(), nullable=True))
        batch_op.add_column(sa.Column('difficulty', sa.Float(), nullable=True))

    # Carry SM-2 progress over: graduated cards enter FSRS "Review" with stability ~ interval;
    # difficulty is derived from ease (2.5 -> 5, 1.3 -> 10, higher ease -> easier).
    op.execute(
        """
        UPDATE reviews
        SET state = 2,
            step = NULL,
            stability = CASE WHEN interval > 1 THEN interval ELSE 1 END,
            difficulty = CASE
                WHEN 5 + (2.5 - ease) * 4.2 > 10 THEN 10
                WHEN 5 + (2.5 - ease) * 4.2 < 1 THEN 1
                ELSE 5 + (2.5 - ease) * 4.2
            END
        WHERE repetitions > 0 AND last_reviewed IS NOT NULL
        """
    )
    op.execute(
        'UPDATE reviews SET state = 1, step = 0 '
        'WHERE repetitions = 0 OR last_reviewed IS NULL'
    )

    with op.batch_alter_table('review_logs', schema=None) as batch_op:
        batch_op.alter_column('quality', existing_type=sa.Integer(), nullable=True)
        batch_op.add_column(sa.Column('rating', sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column('state', sa.Integer(), nullable=True))
        batch_op.add_column(
            sa.Column('was_new', sa.Boolean(), nullable=False, server_default=sa.false())
        )
    # Logs from before FSRS: first log per review counts as introducing a new card.
    op.execute(
        """
        UPDATE review_logs SET was_new = :t
        WHERE id IN (SELECT MIN(id) FROM review_logs GROUP BY review_id)
        """.replace(':t', 'TRUE' if op.get_bind().dialect.name == 'postgresql' else '1')
    )


def downgrade():
    with op.batch_alter_table('review_logs', schema=None) as batch_op:
        batch_op.drop_column('was_new')
        batch_op.drop_column('state')
        batch_op.drop_column('rating')
    op.execute('UPDATE review_logs SET quality = 0 WHERE quality IS NULL')
    with op.batch_alter_table('review_logs', schema=None) as batch_op:
        batch_op.alter_column('quality', existing_type=sa.Integer(), nullable=False)

    with op.batch_alter_table('reviews', schema=None) as batch_op:
        batch_op.drop_column('difficulty')
        batch_op.drop_column('stability')
        batch_op.drop_column('step')
        batch_op.drop_column('state')

    op.drop_index('ix_ai_cache_cache_key', table_name='ai_cache')
    op.drop_table('ai_cache')
    op.drop_index('ix_quiz_questions_word_id', table_name='quiz_questions')
    op.drop_table('quiz_questions')

    with op.batch_alter_table('words', schema=None) as batch_op:
        batch_op.drop_column('antonyms')
        batch_op.drop_column('synonyms')
        batch_op.drop_column('meaning_vi')
        batch_op.drop_column('ipa')

    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_column('daily_new_limit')
