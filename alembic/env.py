import sys
import os
from logging.config import fileConfig
from sqlalchemy import create_engine
from alembic import context

# 1. Añadir el directorio raíz al path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

# 2. Importar tu configuración central (que lee el .env automáticamente)
from backend.app.core.config import settings

# 3. Importar la Base y TODOS tus modelos para que Alembic los detecte
from backend.app.db.session import Base
from backend.app.addons.base.models import *
from backend.app.addons.pos.models import *
from backend.app.addons.inventory.models import *
from backend.app.addons.partners.models import *

from backend.app.addons.accounting.models import *
from backend.app.addons.einvoicing.models import *
from backend.app.addons.purchases.models import *

# Configuración básica de Alembic
config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# 🌟 AQUÍ ESTÁN LOS "PLANOS" DE TUS TABLAS
target_metadata = Base.metadata

def run_migrations_offline() -> None:
    context.configure(
        url=settings.DATABASE_URL,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()

def run_migrations_online() -> None:
    # Usamos la URL directamente desde tu archivo .env
    connectable = create_engine(settings.DATABASE_URL)

    with connectable.connect() as connection:
        context.configure(
            connection=connection, 
            target_metadata=target_metadata # 🌟 Le pasamos los planos a Alembic
        )

        with context.begin_transaction():
            context.run_migrations()

if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()