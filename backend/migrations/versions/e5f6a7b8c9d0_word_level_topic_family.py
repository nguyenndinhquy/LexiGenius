"""Word CEFR level, topic and word family

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-12-19 18:30:00.000000

"""
import sqlalchemy as sa
from alembic import op

revision = 'e5f6a7b8c9d0'
down_revision = 'd4e5f6a7b8c9'
branch_labels = None
depends_on = None

# SQLite rebuilds the table for some ALTERs, and a rebuild loses this expression index.
RESTORE_LOWER_WORD_INDEX = 'CREATE INDEX IF NOT EXISTS ix_words_lower_word ON words (lower(word))'


def upgrade():
    # Plain ADD COLUMNs with literal defaults, so SQLite needs no table rebuild.
    op.add_column(
        'words', sa.Column('level', sa.String(length=2), nullable=False, server_default='')
    )
    op.add_column(
        'words', sa.Column('topic', sa.String(length=60), nullable=False, server_default='')
    )
    op.add_column(
        'words', sa.Column('word_family', sa.JSON(), nullable=False, server_default='[]')
    )
    op.execute(RESTORE_LOWER_WORD_INDEX)


def downgrade():
    with op.batch_alter_table('words', schema=None) as batch_op:
        batch_op.drop_column('word_family')
        batch_op.drop_column('topic')
        batch_op.drop_column('level')
    op.execute(RESTORE_LOWER_WORD_INDEX)
