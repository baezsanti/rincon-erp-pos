from sqlalchemy import Column, String, Boolean
from backend.app.models.base_class import AuditModel

class User(AuditModel):
    """
    Usuarios del sistema vinculados a un Tenant específico.
    Hereda automáticamente el campo 'tenant_id' de AuditModel.
    """
    __tablename__ = "users"

    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String)
    
    # Roles típicos para auditoría informática: owner, admin, cashier
    role = Column(String, default="cashier")
    
    # Flag para desactivar accesos sin borrar el registro (integridad referencial)
    is_active = Column(Boolean, default=True)