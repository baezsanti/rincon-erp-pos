# ==============================================================================
# MÓDULO: PURCHASES
# ARCHIVO: schemas.py
# ==============================================================================

from pydantic import BaseModel, ConfigDict
from uuid import UUID
from typing import List, Optional
from datetime import datetime

class POLineCreate(BaseModel):
    product_id: UUID
    qty: float
    unit_price: float

class POCreate(BaseModel):
    supplier_id: UUID
    notes: Optional[str] = None
    lines: List[POLineCreate]

class POLineResponse(BaseModel):
    id: UUID
    product_id: UUID
    qty: float
    unit_price: float
    subtotal: float
    model_config = ConfigDict(from_attributes=True)

class POResponse(BaseModel):
    id: UUID
    supplier_id: Optional[UUID] = None # 🌟 FIX: Blindado contra datos antiguos nulos
    order_number: str
    status: str
    total_amount: float = 0.0
    notes: Optional[str] = None
    created_at: datetime
    lines: List[POLineResponse] = [] # 🌟 FIX: Lista vacía por defecto
    model_config = ConfigDict(from_attributes=True)