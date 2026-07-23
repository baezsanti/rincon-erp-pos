# ==============================================================================
# MÓDULO: BASE DE DATOS
# ARCHIVO: session.py
# DESCRIPCIÓN: Conexión a PostgreSQL y definición de la Clase Base y AuditModel.
# ==============================================================================

import os
import platform
import uuid6
from datetime import datetime, timezone
from contextvars import ContextVar

from sqlalchemy import create_engine, Column, DateTime, ForeignKey, Boolean, String, event
from sqlalchemy.orm import sessionmaker, declarative_base, Session
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import declared_attr

from backend.app.core.config import settings

# ==============================================================================
# CONFIGURACIÓN DEL ENGINE
# ==============================================================================
if platform.system() == "Windows":
    postgres_bin = r"C:\Program Files\PostgreSQL\16\bin"
    if os.path.exists(postgres_bin):
        os.add_dll_directory(postgres_bin)

engine = create_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# 🌟 LA ÚNICA CLASE BASE DE TODO EL PROYECTO
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# ==============================================================================
# AUDITORÍA FANTASMA (TRAZABILIDAD AUTOMÁTICA)
# ==============================================================================
current_user_id: ContextVar[str | None] = ContextVar("current_user_id", default=None)

@event.listens_for(Session, "before_flush")
def _set_audit_fields(session, flush_context, instances):
    uid = current_user_id.get()
    if not uid:
        return
    for obj in session.new:
        if hasattr(obj, "created_by") and getattr(obj, "created_by", None) is None:
            obj.created_by = str(uid)
        if hasattr(obj, "updated_by") and getattr(obj, "updated_by", None) is None:
            obj.updated_by = str(uid)
    for obj in session.dirty:
        if hasattr(obj, "updated_by"):
            obj.updated_by = str(uid)

# ==============================================================================
# MODELOS BASE (SEPARACIÓN CRÍTICA PARA EVITAR BUCLES DE TENANT)
# ==============================================================================

# 🌟 1. BaseAuditModel: Modelo base SIN tenant_id (Usado exclusivamente por la tabla Tenant)
class BaseAuditModel(Base):
    __abstract__ = True 
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid6.uuid7)
    is_active = Column(Boolean, default=True, index=True)
    created_by = Column(String, nullable=True) 
    updated_by = Column(String, nullable=True)
    
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    @declared_attr
    def __tablename__(cls) -> str:
        return cls.__name__.lower()

# 🌟 2. AuditModel: Modelo base CON tenant_id OBLIGATORIO (Usado por el 99% de las tablas)
class AuditModel(BaseAuditModel):
    __abstract__ = True 
    
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), index=True, nullable=False)