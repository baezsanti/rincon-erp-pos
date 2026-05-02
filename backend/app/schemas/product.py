from pydantic import BaseModel, ConfigDict
from typing import Optional, Dict, Any
from uuid import UUID
from datetime import datetime

class ProductBase(BaseModel):
    name: str
    description: Optional[str] = None
    price: float
    cost: float = 0.0 # Necesario para el margen de ganancia
    stock_quantity: float = 0.0 # Cambiado a float para kg, litros, etc.
    sku: Optional[str] = None
    barcode: Optional[str] = None
    category_id: Optional[UUID] = None
    # Campo flexible para panadería/pizzería
    attributes: Dict[str, Any] = {} 

class ProductCreate(ProductBase):
    pass

class ProductResponse(ProductBase):
    id: UUID
    tenant_id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)