# ==============================================================================
# MÓDULO: BASE
# ARCHIVO: router.py
# DESCRIPCIÓN: Autenticación y Login.
# ==============================================================================

from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from typing import Optional, List
import logging

from backend.app.core.rate_limit import limiter
from backend.app.db.session import get_db
from backend.app.core.security import verify_password, create_access_token, get_password_hash
from backend.app.core.deps import get_current_user, require_permission 
from .crud import get_user_by_email
from .models import User, Role
from . import schemas

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/login")
@limiter.limit("5/minute")
def login(
    request: Request,
    db: Session = Depends(get_db),
    form_data: OAuth2PasswordRequestForm = Depends()
):
    user = get_user_by_email(db, email=form_data.username)
    
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email o contraseña incorrectos",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token = create_access_token(subject=str(user.id), tenant_id=str(user.tenant_id))
    
    user_role = user.role.name.lower() if user.role and user.role.name else "cashier"
    
    return {
        "access_token": access_token, 
        "token_type": "bearer",
        "tenant_name": user.tenant.name if user.tenant else "Mi Empresa",
        "role": user_role,
        "user_name": user.full_name or user.email
    }

# 🌟 MEJORA FASE 3.2: Endpoints para gestionar Roles y Permisos
@router.get("/roles", response_model=List[schemas.RoleResponse], dependencies=[Depends(require_permission("can_manage_users"))])
def get_roles(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Role).filter(Role.tenant_id == current_user.tenant_id).order_by(Role.name).all()

@router.put("/roles/{role_id}/permissions", response_model=schemas.RoleResponse, dependencies=[Depends(require_permission("can_manage_users"))])
def update_role_permissions(
    role_id: str, 
    payload: schemas.RoleUpdatePermissions, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    role = db.query(Role).filter(Role.id == role_id, Role.tenant_id == current_user.tenant_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Rol no encontrado")
        
    role.permissions = payload.permissions
    db.commit()
    db.refresh(role)
    return role


# --- GESTIÓN DE USUARIOS ---

@router.get("/users")
def get_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    users = db.query(User).filter(
        User.tenant_id == current_user.tenant_id,
        User.is_active == True
    ).all()
    
    return [
        {
            "id": str(u.id), 
            "email": u.email, 
            "full_name": getattr(u, 'full_name', u.email),
            "role_id": str(u.role_id),
            "role_name": u.role.name if u.role else "Desconocido"
        } 
        for u in users
    ]

@router.post("/users", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_permission("can_manage_users"))])
def create_new_user(
    payload: schemas.UserCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    existing_user = db.query(User).filter(User.email == payload.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Este correo electrónico ya está registrado.")

    # 🌟 MEJORA FASE 3.3: Exigimos un UUID válido de la base de datos
    role_obj = db.query(Role).filter(Role.id == payload.role_id, Role.tenant_id == current_user.tenant_id).first()
    if not role_obj:
        raise HTTPException(status_code=400, detail="El Rol seleccionado no es válido o no existe.")

    new_user = User(
        email=payload.email,
        hashed_password=get_password_hash(payload.password),
        full_name=payload.full_name,
        tenant_id=current_user.tenant_id,
        role_id=role_obj.id, 
        is_active=True
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    return {"status": "success", "message": f"Usuario {new_user.full_name} creado exitosamente."}

@router.put("/users/{user_id}", dependencies=[Depends(require_permission("can_manage_users"))])
def update_user(
    user_id: str,
    payload: schemas.UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    user_to_update = db.query(User).filter(User.id == user_id, User.tenant_id == current_user.tenant_id).first()

    if not user_to_update:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    if payload.full_name: user_to_update.full_name = payload.full_name
    if payload.email: user_to_update.email = payload.email
    if payload.password: user_to_update.hashed_password = get_password_hash(payload.password)
    
    if payload.role_id:
        role_obj = db.query(Role).filter(Role.id == payload.role_id, Role.tenant_id == current_user.tenant_id).first()
        if not role_obj:
            raise HTTPException(status_code=400, detail="El Rol seleccionado no es válido.")
        user_to_update.role_id = role_obj.id

    db.commit()
    db.refresh(user_to_update)
    return {"status": "success", "message": "Usuario actualizado correctamente."}

@router.patch("/users/{user_id}/deactivate", dependencies=[Depends(require_permission("can_manage_users"))])
def deactivate_user(
    user_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if str(current_user.id) == user_id:
        raise HTTPException(status_code=400, detail="No puedes desactivar tu propio usuario.")
        
    user_to_deactivate = db.query(User).filter(User.id == user_id, User.tenant_id == current_user.tenant_id).first()

    if not user_to_deactivate:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    user_to_deactivate.is_active = False
    db.commit()
    
    return {"status": "success", "message": f"Usuario {user_to_deactivate.full_name} desactivado correctamente."}