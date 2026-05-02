from sqlalchemy import Column, String, JSON
from backend.app.models.base_class import AuditModel

class Tenant(AuditModel):
    """
    Representa una sucursal o negocio independiente (El Rincón del Sabor).
    Hereda id, created_at y updated_at de AuditModel.
    """
    __tablename__ = "tenants"

    name = Column(String, nullable=False)
    # El slug sirve para URLs amigables (ej: rincon-itaugua)
    slug = Column(String, unique=True, index=True, nullable=False)
    
    # Configuración flexible (colores, logo, moneda, etc.)
    config = Column(JSON, nullable=True, default={
        "theme": {
            "primary_color": "#10B981",
            "border_radius": "18px"
        },
        "currency": "PYG"
    })