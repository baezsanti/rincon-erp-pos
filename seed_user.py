from backend.app.db.session import SessionLocal
from backend.app.models.users import User
from backend.app.models.tenants import Tenant
from backend.app.core.security import get_password_hash
import uuid

def create_admin_user():
    db = SessionLocal()
    tenant_id = "019de640-6e25-7039-a926-f867710ba242" # El ID que obtuviste antes
    
    try:
        user = User(
            email="santi@rinconsabor.com",
            hashed_password=get_password_hash("Ingenieria2026"), # Contraseña hasheada
            full_name="Santiago Admin",
            role="owner",
            tenant_id=tenant_id
        )
        db.add(user)
        db.commit()
        print(f"Usuario creado con éxito para el tenant {tenant_id}")
    except Exception as e:
        print(f"Error: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    create_admin_user()