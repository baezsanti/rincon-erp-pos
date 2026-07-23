# ==============================================================================
# MÓDULO: EINVOICING
# ARCHIVO: schemas.py
# ==============================================================================

from pydantic import BaseModel, ConfigDict
from uuid import UUID
from typing import Optional
from datetime import datetime

class SifenQueueResponse(BaseModel):
    id: UUID
    order_id: UUID
    status: str
    attempts: int
    next_retry_at: datetime
    last_error: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True)