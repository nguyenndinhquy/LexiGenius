"""Add indexes and user timezone

Revision ID: a1b2c3d4e5f6
Revises: f85f02476f8d
Create Date: 2026-12-16 14:15:00.000000

"""
import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision = 'a1b2c3d4e5f6'
down_revision = 'f85f02476f8d'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                'timezone',
                sa.String(length=64),
                nullable=False,
                server_default='UTC',
            )
        )

    with op.batch_alter_table('reviews', schema=None) as batch_op:
        batch_op.create_index(
            'ix_reviews_user_due_date',
            ['user_id', 'due_date'],
            unique=False,
        )

    op.create_index(
        'ix_words_lower_word',
        'words',
        [sa.text('lower(word)')],
        unique=False,
    )


def downgrade():
    op.drop_index('ix_words_lower_word', table_name='words')

    with op.batch_alter_table('reviews', schema=None) as batch_op:
        batch_op.drop_index('ix_reviews_user_due_date')

    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_column('timezone')
