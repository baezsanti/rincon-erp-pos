import os
from logging.config import fileConfig
from sqlalchemy import engine_from_config, pool
from alembic import context

# 1. Importamos la configuración centralizada (Fuente única de verdad)
from backend.app.core.config import settings
from backend.app.db.session import Base

# 2. Importamos los modelos para que Alembic "vea" las tablas
# No quitar estos imports, son vitales para el autogenerate.
from backend.app.models.tenants import Tenant
from backend.app.models.users import User
from backend.app.models.products import Product
from backend.app.models.inventory import Category, StockMove
from backend.app.models.sales import Sale, SaleItem

# Interpretación del archivo de logging
config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# 3. Asignamos los metadatos de nuestros modelos
target_metadata = Base.metadata

def run_migrations_offline() -> None:
    """Ejecutar migraciones en modo 'offline'."""
    # Usamos la URL de nuestra configuración de Pydantic
    url = settings.DATABASE_URL
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()

def run_migrations_online() -> None:
    """Ejecutar migraciones en modo 'online'."""
    # Creamos la configuración dinámica para conectar a la DB
    configuration = config.get_section(config.config_ini_section)
    configuration["sqlalchemy.url"] = settings.DATABASE_URL
    
    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection, 
            target_metadata=target_metadata
        )

        with context.begin_transaction():
            context.run_migrations()

if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()