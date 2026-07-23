# ==============================================================================
# MÓDULO: BASE
# ARCHIVO: crud.py
# DESCRIPCIÓN: Operaciones de Base de Datos para Base (Tenants, Users, Roles).
# ==============================================================================

from sqlalchemy.orm import Session
from .models import User, Tenant, Role
from .schemas import UserCreate, TenantCreate
from backend.app.core.security import get_password_hash 

# IMPORTAMOS LOS MODELOS DEL POS PARA LA AUTO-CONFIGURACIÓN
from backend.app.addons.pos.models import POSConfig, PaymentMethod

def get_user_by_email(db: Session, email: str):
    return db.query(User).filter(User.email == email).first()

def create_user(db: Session, user: UserCreate):
    hashed_pwd = get_password_hash(user.password)
    db_user = User(
        email=user.email,
        hashed_password=hashed_pwd,
        full_name=user.full_name,
        pos_pin=user.pos_pin,
        tenant_id=user.tenant_id,
        role_id=user.role_id
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

def create_tenant(db: Session, tenant: TenantCreate):
    # 1. Crear la empresa
    db_tenant = Tenant(**tenant.model_dump())
    db.add(db_tenant)
    db.flush() 

    # 🌟 MEJORA FASE 3.1: Inyección de Roles Base en la nueva Empresa
    admin_role = Role(
        name="Administrador", 
        tenant_id=db_tenant.id,
        permissions={
            "can_manage_users": True,
            "can_manage_inventory": True,
            "can_manage_purchases": True,
            "can_view_financial_reports": True,
            "can_reverse_accounting_entry": True,
            "can_configure_pos": True,
            "can_apply_discounts": True,
            "can_view_advanced_reports": True,     # 🌟 NUEVO
            "can_manage_printers": True,           # 🌟 NUEVO
            "can_configure_business_type": True    # 🌟 NUEVO
        }
    )
    
    cashier_role = Role(
        name="Cajero", 
        tenant_id=db_tenant.id,
        permissions={
            "can_manage_users": False,
            "can_manage_inventory": False,
            "can_manage_purchases": False,
            "can_view_financial_reports": False,
            "can_reverse_accounting_entry": False,
            "can_configure_pos": False,
            "can_apply_discounts": False
        }
    )
    db.add_all([admin_role, cashier_role])
    db.flush()

    # 2. LA MAGIA ODOO: Auto-provisionamiento dinámico
    metodos_base = [
        {"name": "Efectivo", "type": "cash"},
        {"name": "Tarjeta POS", "type": "bank"},
        {"name": "Transferencia", "type": "bank"}
    ]
    for m in metodos_base:
        db.add(PaymentMethod(**m, tenant_id=db_tenant.id))

    db.add(POSConfig(name="Caja Principal", tenant_id=db_tenant.id, is_active=True))

    db.commit()
    db.refresh(db_tenant)
    return db_tenant