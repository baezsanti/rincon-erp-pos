from pydantic import BaseModel
from uuid import UUID
from typing import List, Optional

class SaleItemCreate(BaseModel):
    product_id: UUID
    quantity: float # Cambiado a float
    unit_price: float # Cambiado a float

class SaleCreate(BaseModel):
    client_name: Optional[str] = "Cliente Ocasional"
    items: List[SaleItemCreate]