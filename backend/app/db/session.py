import os
import platform
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from backend.app.core.config import settings # Usamos tus settings auditados

# Solución para Windows (mantenemos tu lógica de DLLs)
if platform.system() == "Windows":
    postgres_bin = r"C:\Program Files\PostgreSQL\16\bin"
    if os.path.exists(postgres_bin):
        os.add_dll_directory(postgres_bin)

# Usamos la URL centralizada
engine = create_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Esta es la ÚNICA Base que debe existir en el proyecto
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()