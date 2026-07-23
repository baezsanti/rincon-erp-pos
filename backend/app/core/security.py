from datetime import datetime, timedelta, timezone
from typing import Any, Union
from jose import jwt
from passlib.context import CryptContext

# IMPORTANTE: Traemos la configuración centralizada (el .env)
from backend.app.core.config import settings

# Configuración de hashing (algoritmo bcrypt)
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifica si la contraseña ingresada coincide con el hash de la DB."""
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    """Transforma una contraseña en un hash irreversible."""
    return pwd_context.hash(password)

def create_access_token(subject: Union[str, Any], tenant_id: str) -> str:
    """Genera el token JWT e inyecta el tenant_id para el aislamiento de datos."""
    
    # 🔴 FIX FASE 4.3: Leemos el tiempo de expiración desde .env vía Pydantic Settings
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode = {
        "exp": expire, 
        "sub": str(subject), 
        "tenant_id": str(tenant_id)
    }
    
    encoded_jwt = jwt.encode(
        to_encode, 
        settings.SECRET_KEY, 
        algorithm=settings.ALGORITHM
    )
    return encoded_jwt