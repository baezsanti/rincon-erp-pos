# ==============================================================================
# MÓDULO: BASE
# ARCHIVO: models.py
# DESCRIPCIÓN: Tablas de Inquilinos (Tenants), Roles y Usuarios.
# ==============================================================================

from sqlalchemy import Column, String, JSON, ForeignKey, Float, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
# 🌟 FIX: Importamos BaseAuditModel para evitar el error de llave foránea recursiva
from backend.app.db.session import AuditModel, BaseAuditModel 

class Tenant(BaseAuditModel):
    """Representa una sucursal o negocio independiente."""
    __tablename__ = "tenants"

    # Tenant no usa tenant_id de AuditModel para evitar bucles.
    name = Column(String, nullable=False)
    slug = Column(String, unique=True, index=True, nullable=False)
    ruc = Column(String) # Añadido para futura facturación SET
    address = Column(String) # Añadido para tickets y facturas
    config = Column(JSON, nullable=True, default=lambda: {
        "theme": {"primary_color": "#10B981", "border_radius": "18px"},
        "currency": "PYG"
    })

    # Relaciones
    users = relationship("User", back_populates="tenant")


class Role(AuditModel):
    """Tabla de roles dinámicos en lugar de Enum duro para máxima escalabilidad."""
    __tablename__ = "roles"

    name = Column(String, unique=True, nullable=False) # Ej: "Admin", "Cashier"
    permissions = Column(JSON, default={}) # Ej: {"can_discount": true, "can_void": false}

    # Relaciones
    users = relationship("User", back_populates="role")


class User(AuditModel):
    """Usuarios del sistema vinculados a un Tenant específico."""
    __tablename__ = "users"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    role_id = Column(UUID(as_uuid=True), ForeignKey("roles.id"), nullable=False)

    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String)
    pos_pin = Column(String) # Añadido: Vital para el login rápido en el frontend del POS

    # Relaciones
    tenant = relationship("Tenant", back_populates="users")
    role = relationship("Role", back_populates="users")

class Currency(AuditModel):
    """Permite al ERP transaccionar en USD, BRL, ARS aplicando conversiones."""
    __tablename__ = "currencies"
    
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(10), nullable=False) # Ej: USD, PYG, BRL
    symbol = Column(String(5), nullable=False) # Ej: $, Gs, R$
    exchange_rate = Column(Float, default=1.0) # Tasa actual de conversión
    is_base = Column(Boolean, default=False) # Indica si es la moneda por defecto del Tenant