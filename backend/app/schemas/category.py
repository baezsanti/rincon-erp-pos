from pydantic import BaseModel, ConfigDict
from typing import Optional
from uuid import UUID
from datetime import datetime

class CategoryBase(BaseModel):
    name: str
    description: Optional[str] = None

class CategoryCreate(CategoryBase):
    pass

class CategoryResponse(CategoryBase):
    id: UUID
    tenant_id: UUID # Cambiado a UUID para consistencia técnica
    created_at: datetime
    
    model_config = ConfigDict(from_attributes=True)