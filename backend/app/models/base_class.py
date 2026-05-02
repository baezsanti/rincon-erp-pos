import uuid6
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.ext.declarative import declared_attr
# IMPORTANTE: Importamos la Base que acabamos de definir arriba
from backend.app.db.session import Base 

class AuditModel(Base):
    __abstract__ = True # Esto le dice a SQLAlchemy: "No crees una tabla para mí"
    
    # ID ordenado cronológicamente (UUID v7)
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid6.uuid7)
    
    # Multitenancy
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), index=True, nullable=True)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    server_updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    @declared_attr
    def __tablename__(cls) -> str:
        return cls.__name__.lower()