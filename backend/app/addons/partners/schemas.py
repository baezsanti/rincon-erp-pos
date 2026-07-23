# ==============================================================================
# MÓDULO: PARTNERS (CRM)
# ARCHIVO: schemas.py
# ==============================================================================

from pydantic import BaseModel, ConfigDict, EmailStr
from uuid import UUID
from typing import Optional

class ContactBase(BaseModel):
    name: str
    document_number: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    is_customer: bool = True
    is_supplier: bool = False
    store_credit_balance: float = 0.0
    loyalty_points: int = 0 # NUEVO
    price_list_id: Optional[UUID] = None

class ContactCreate(ContactBase):
    pass

class ContactUpdate(BaseModel):
    name: Optional[str] = None
    document_number: Optional[str] = None
    phone: Optional[str] = None
    store_credit_balance: Optional[float] = None

class ContactResponse(ContactBase):
    id: UUID
    tenant_id: UUID
    model_config = ConfigDict(from_attributes=True)

# Schema para el payload del envío de WhatsApp
class WhatsAppSendRequest(BaseModel):
    message: str