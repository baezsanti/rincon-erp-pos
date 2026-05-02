from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional

class Settings(BaseSettings):
    # Variables que Pydantic detectó en tu .env
    PROJECT_NAME: str = "Rincón ERP"
    DATABASE_URL: str
    SECRET_KEY: str = "CAMBIAME_EN_PRODUCCION_SANTI_2026" # Agregamos valor por defecto
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080
    
    # Declaramos estas para que Pydantic no las vea como "extrañas"
    DB_USER: Optional[str] = None
    DB_PASSWORD: Optional[str] = None
    DB_HOST: Optional[str] = None
    DB_PORT: Optional[str] = None
    DB_NAME: Optional[str] = None

    # Configuración para leer el archivo .env
    model_config = SettingsConfigDict(
        env_file=".env", 
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore" # <--- ESTO ES CLAVE: Ignora variables del .env que no usemos
    )

settings = Settings()