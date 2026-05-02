import uuid6
from backend.app.db.session import SessionLocal
from backend.app.models.tenants import Tenant

def create_initial_tenant():
    db = SessionLocal()
    try:
        # Generamos un nuevo ID UUID v7 para el tenant
        new_id = uuid6.uuid7()

        # Creamos tu primera sucursal real
        matriz = Tenant(
            id=new_id,
            name="Rincón del Sabor - Sucursal Itauguá",
            slug="rincon-sabor-itaugua",
            config={
                "theme": {
                    "primary_color": "#10B981", # El verde esmeralda que elegiste
                    "border_radius": "18px",
                    "shadow": "0 8px 32px 0 rgba(31, 38, 135, 0.07)"
                }
            }
        )
        db.add(matriz)
        db.commit()
        db.refresh(matriz)
        print(f"--- TENANT CREADO CON ÉXITO ---")
        print(f"Nombre: {matriz.name}")
        print(f"ID Único (UUID v7): {matriz.id}")
        print(f"-------------------------------")
        print("Copia este ID para usarlo en tus pruebas de Swagger.")
        
    except Exception as e:
        print(f"Error al crear el tenant: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    create_initial_tenant()