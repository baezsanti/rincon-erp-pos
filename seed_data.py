from backend.app.db.session import SessionLocal
from backend.app.models.tenants import Tenant
from backend.app.models.users import User
from backend.app.core.security import get_password_hash
import uuid6

def seed():
    db = SessionLocal()
    try:
        # 1. Crear el Tenant (La sucursal)
        tenant_id = uuid6.uuid7()
        new_tenant = Tenant(
            id=tenant_id,
            name="El Rincón del Sabor - San Lorenzo",
            slug="rincon-sl",
            config={"theme": {"primary_color": "#10B981"}}
        )
        db.add(new_tenant)
        
        # 2. Crear el Usuario Admin
        admin_user = User(
            email="admin@rincon.com",
            hashed_password=get_password_hash("santi2026"), # Cambiala después
            full_name="Santiago Admin",
            role="owner",
            tenant_id=tenant_id
        )
        db.add(admin_user)
        
        db.commit()
        print("✅ Base de datos inicializada: Tenant y Usuario creados con éxito.")
    except Exception as e:
        print(f"❌ Error al inicializar: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed()