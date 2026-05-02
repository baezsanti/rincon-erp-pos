from datetime import datetime, timedelta, timezone
from typing import Any, Union
from jose import jwt
from passlib.context import CryptContext

# 1. IMPORTANTE: Traemos la configuración centralizada (el .env)
from backend.app.core.config import settings

# Configuración de hashing (algoritmo bcrypt)
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Tiempo de expiración (lo dejamos aquí por si no lo tenés en el .env)
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7 # 7 días

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifica si la contraseña ingresada coincide con el hash de la DB."""
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    """Transforma una contraseña en un hash irreversible."""
    return pwd_context.hash(password)

def create_access_token(subject: Union[str, Any], tenant_id: str) -> str:
    """Genera el token JWT e inyecta el tenant_id para el aislamiento de datos."""
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode = {
        "exp": expire, 
        "sub": str(subject), 
        "tenant_id": str(tenant_id) # Esto garantiza el multitenancy
    }
    
    # 2. USAMOS LA LLAVE DEL .ENV: settings.SECRET_KEY y settings.ALGORITHM
    encoded_jwt = jwt.encode(
        to_encode, 
        settings.SECRET_KEY, 
        algorithm=settings.ALGORITHM
    )
    return encoded_jwt