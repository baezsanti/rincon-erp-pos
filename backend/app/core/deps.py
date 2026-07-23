# ==============================================================================
# ARCHIVO: backend/app/api/deps.py
# DESCRIPCIÓN: Dependencias inyectables de FastAPI (Autenticación y Seguridad).
# ==============================================================================

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from sqlalchemy.orm import Session
from uuid import UUID

from backend.app.db.session import get_db, current_user_id
from backend.app.core.config import settings
from backend.app.addons.base.models import User

# Este es el esquema que FastAPI usa para saber de dónde sacar el token (del header Authorization)
oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"/api/v1/base/login")

def get_current_user(
    db: Session = Depends(get_db), 
    token: str = Depends(oauth2_scheme)
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="No se pudo validar las credenciales",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        # Decodificamos el token usando la llave secreta
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    # Buscamos al usuario en la base de datos
    user = db.query(User).filter(User.id == UUID(user_id)).first()
    if user is None:
        raise credentials_exception
        
    # Verificamos si sigue activo (Soft Delete)
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Usuario inactivo")
    
    current_user_id.set(user.id)
        
    return user

def require_permission(permission_name: str):
    """
    Fábrica de dependencias de FastAPI.
    Verifica si el rol del usuario actual tiene un permiso específico (True/False) en su JSON de permisos.
    """
    def permission_checker(current_user: User = Depends(get_current_user)):
        # Si no tiene rol, o su diccionario de permisos no tiene el permiso requerido en True, lo bloqueamos
        if not current_user.role or not current_user.role.permissions.get(permission_name):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Acceso denegado. No tienes el privilegio necesario: {permission_name}"
            )
        return current_user
    
    return permission_checker    