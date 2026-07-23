# ==============================================================================
# MÓDULO: EINVOICING (Facturación Electrónica SIFEN)
# ARCHIVO: models.py
# DESCRIPCIÓN: Tabla de encolamiento y reintentos para envíos a la DNIT.
# ==============================================================================

from sqlalchemy import Column, String, ForeignKey, Integer, Text, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from backend.app.db.session import AuditModel
from datetime import datetime, timezone

class SifenSubmissionQueue(AuditModel):
    __tablename__ = "sifen_submission_queue"
    
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    order_id = Column(UUID(as_uuid=True), ForeignKey("sales_orders.id", ondelete="CASCADE"), nullable=False)
    
    status = Column(String, default="pending") # pending, processing, approved, rejected, failed
    attempts = Column(Integer, default=0)
    next_retry_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    
    xml_generado = Column(Text, nullable=True) # El XML crudo antes/después de firmar
    sifen_response = Column(Text, nullable=True) # La respuesta SOAP de la DNIT
    last_error = Column(Text, nullable=True) # Traza de errores internos
    
    order = relationship("SalesOrder")