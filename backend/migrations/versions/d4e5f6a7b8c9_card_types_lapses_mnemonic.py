"""Card types per word, lapse counting (leeches), word mnemonics

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-12-19 18:00:00.000000

"""
import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision = 'd4e5f6a7b8c9'
down_revision = 'c3d4e5f6a7b8'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                'card_types',
                sa.String(100),
                nullable=False,
                server_default='recognition,production',
            )
        )

    with op.batch_alter_table('words', schema=None) as batch_op:
        batch_op.add_column(sa.Column('mnemonic', sa.Text(), nullable=False, server_default=''))

    # Existing cards are all "recognition" cards; a word may now have one card per type.
    with op.batch_alter_table('reviews', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('card_type', sa.String(16), nullable=False, server_default='recognition')
        )
        batch_op.add_column(sa.Column('lapses', sa.Integer(), nullable=False, server_default='0'))
        batch_op.drop_constraint('uq_review_user_word', type_='unique')
        batch_op.create_unique_constraint(
            'uq_review_user_word_type', ['user_id', 'word_id', 'card_type']
        )

    # Backfill lapses: Again ratings given while the card was in the Review state (2).
    op.execute(
        """
        UPDATE reviews SET lapses = (
            SELECT COUNT(*) FROM review_logs
            WHERE review_logs.review_id = reviews.id
              AND review_logs.rating = 1
              AND review_logs.state = 2
        )
        """
    )


def downgrade():
    # Only the original recognition cards fit the old one-card-per-word constraint.
    op.execute("DELETE FROM reviews WHERE card_type <> 'recognition'")
    with op.batch_alter_table('reviews', schema=None) as batch_op:
        batch_op.drop_constraint('uq_review_user_word_type', type_='unique')
        batch_op.create_unique_constraint('uq_review_user_word', ['user_id', 'word_id'])
        batch_op.drop_column('lapses')
        batch_op.drop_column('card_type')

    with op.batch_alter_table('words', schema=None) as batch_op:
        batch_op.drop_column('mnemonic')

    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_column('card_types')
