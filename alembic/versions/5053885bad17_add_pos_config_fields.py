"""add_pos_config_fields

Revision ID: 5053885bad17
Revises: 424420c76f19
Create Date: 2026-07-01 15:14:19.058463

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '5053885bad17'
down_revision: Union[str, Sequence[str], None] = '424420c76f19'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Agregamos manualmente las columnas de pos_configs
    op.add_column('pos_configs', sa.Column('access_level', sa.String(), server_default='basic', nullable=False))
    op.add_column('pos_configs', sa.Column('assigned_user_id', sa.UUID(), nullable=True))
    op.add_column('pos_configs', sa.Column('establishment_code', sa.String(length=3), server_default='001', nullable=True))
    op.add_column('pos_configs', sa.Column('emission_point_code', sa.String(length=3), server_default='001', nullable=True))
    op.add_column('pos_configs', sa.Column('current_sequence', sa.Integer(), server_default='1', nullable=True))
    op.add_column('pos_configs', sa.Column('iot_box_ip', sa.String(), nullable=True))
    op.add_column('pos_configs', sa.Column('use_epos_printer', sa.Boolean(), server_default='false', nullable=True))
    op.add_column('pos_configs', sa.Column('epos_printer_id', sa.String(), nullable=True))
    op.add_column('pos_configs', sa.Column('allow_dine_in', sa.Boolean(), server_default='true', nullable=True))
    op.add_column('pos_configs', sa.Column('allow_takeaway', sa.Boolean(), server_default='true', nullable=True))
    op.add_column('pos_configs', sa.Column('allow_delivery', sa.Boolean(), server_default='false', nullable=True))
    op.add_column('pos_configs', sa.Column('enable_qr_kiosk', sa.Boolean(), server_default='false', nullable=True))
    op.add_column('pos_configs', sa.Column('qr_service_type', sa.String(), server_default='table_service', nullable=True))
    op.add_column('pos_configs', sa.Column('qr_language', sa.String(), server_default='es', nullable=True))
    op.add_column('pos_configs', sa.Column('qr_splash_screen_text', sa.String(), nullable=True))


def downgrade() -> None:
    # En caso de revertir, borramos estas columnas
    op.drop_column('pos_configs', 'qr_splash_screen_text')
    op.drop_column('pos_configs', 'qr_language')
    op.drop_column('pos_configs', 'qr_service_type')
    op.drop_column('pos_configs', 'enable_qr_kiosk')
    op.drop_column('pos_configs', 'allow_delivery')
    op.drop_column('pos_configs', 'allow_takeaway')
    op.drop_column('pos_configs', 'allow_dine_in')
    op.drop_column('pos_configs', 'epos_printer_id')
    op.drop_column('pos_configs', 'use_epos_printer')
    op.drop_column('pos_configs', 'iot_box_ip')
    op.drop_column('pos_configs', 'current_sequence')
    op.drop_column('pos_configs', 'emission_point_code')
    op.drop_column('pos_configs', 'establishment_code')
    op.drop_column('pos_configs', 'assigned_user_id')
    op.drop_column('pos_configs', 'access_level')