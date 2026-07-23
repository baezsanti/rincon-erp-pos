# ==============================================================================
# MÓDULO: CORE (Núcleo)
# ARCHIVO: config.py
# DESCRIPCIÓN: Configuración centralizada de variables de entorno y Pydantic.
# ==============================================================================
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field
from typing import Optional, List

class Settings(BaseSettings):
    # --- VARIABLES PRINCIPALES ---
    PROJECT_NAME: str = "Rincón ERP"
    DATABASE_URL: str

    # 🌟 MEJORA FASE 0.2: Fail-fast si no hay SECRET_KEY, y mínimo 32 caracteres.
    SECRET_KEY: str = Field(min_length=32)

    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080
    
    SMTP_USER: str = "tucorreo@gmail.com"
    SMTP_PASSWORD: str = "tu_clave_de_aplicacion"
    
    # --- VARIABLES DE BASE DE DATOS ---
    DB_USER: Optional[str] = None
    DB_PASSWORD: Optional[str] = None
    DB_HOST: Optional[str] = None
    DB_PORT: Optional[str] = None
    DB_NAME: Optional[str] = None

    # 🌟 FIX: Se expone la lista para leer de entorno si existe
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://192.168.100.9:5173",
        "https://192.168.100.9:5173"
    ]

    # 🌟 NUEVO: VARIABLES DE WHATSAPP (Limpio y seguro)
    WHATSAPP_PHONE_ID: Optional[str] = None
    WHATSAPP_API_TOKEN: Optional[str] = None

    model_config = SettingsConfigDict(
        env_file=".env", 
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )

settings = Settings()