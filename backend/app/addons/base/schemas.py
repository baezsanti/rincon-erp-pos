# ==============================================================================
# MÓDULO: BASE
# ARCHIVO: schemas.py
# DESCRIPCIÓN: Validaciones Pydantic para entrada y salida de datos de la API.
# ==============================================================================

from pydantic import BaseModel, EmailStr, ConfigDict
from typing import Dict, Optional
from uuid import UUID

# --- SCHEMAS DE TENANT ---
class TenantBase(BaseModel):
    name: str
    slug: str
    ruc: Optional[str] = None
    address: Optional[str] = None

class TenantCreate(TenantBase):
    pass

class TenantOut(TenantBase):
    id: UUID
    model_config = ConfigDict(from_attributes=True)

# --- SCHEMAS DE ROLES ---
class RoleBase(BaseModel):
    name: str
    permissions: Dict[str, bool] = {}

class RoleResponse(RoleBase):
    id: UUID
    tenant_id: UUID
    model_config = ConfigDict(from_attributes=True)

class RoleUpdatePermissions(BaseModel):
    permissions: Dict[str, bool]


# --- SCHEMAS DE USUARIO ---
class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    pos_pin: Optional[str] = None

class UserCreate(UserBase):
    password: str
    tenant_id: UUID
    role_id: UUID

class UserOut(UserBase):
    id: UUID
    tenant_id: UUID
    role_id: UUID
    model_config = ConfigDict(from_attributes=True)

class UserCreateRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role_id: UUID 

class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    role_id: Optional[UUID] = None
    password: Optional[str] = None

# --- SCHEMAS DE TOKEN ---
class Token(BaseModel):
    access_token: str
    token_type: str
    tenant_name: str