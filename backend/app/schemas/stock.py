from pydantic import BaseModel
from uuid import UUID
from typing import Optional
from backend.app.models.inventory import StockMoveType
from backend.app.models.products import Product

class StockMoveCreate(BaseModel):
    product_id: UUID
    quantity: float # Cambiado a float para coincidir con la DB
    type: StockMoveType
    description: Optional[str] = None
    # Este campo es la "llave" para la Fase 2 (Costo Promedio)
    unit_cost: Optional[float] = None