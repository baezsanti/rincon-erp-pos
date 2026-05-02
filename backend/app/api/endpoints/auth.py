from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import timedelta

from backend.app.db.session import SessionLocal
from backend.app.models.users import User
from backend.app.core.security import verify_password, create_access_token

router = APIRouter()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@router.post("/login")
def login(
    db: Session = Depends(get_db),
    form_data: OAuth2PasswordRequestForm = Depends()
):
    # 1. Buscar al usuario por email
    user = db.query(User).filter(User.email == form_data.username).first()
    
    # 2. Verificar existencia y contraseña
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email o contraseña incorrectos",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # 3. Generar el Token con el tenant_id incrustado
    access_token = create_access_token(
        subject=user.id, 
        tenant_id=user.tenant_id
    )
    
    return {
        "access_token": access_token, 
        "token_type": "bearer",
        "tenant_name": "Rincón del Sabor - Itauguá" # Opcional para el UI
    }