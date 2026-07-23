# ==============================================================================
# MÓDULO: PARTNERS (CRM)
# ARCHIVO: models.py
# DESCRIPCIÓN: Directorio de clientes, proveedores y auditoría de WhatsApp.
# ==============================================================================

from sqlalchemy import Column, String, Float, Boolean, ForeignKey, Text, DateTime, Integer
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.app.db.session import AuditModel

class Contact(AuditModel):
    """Maneja tanto a Clientes como a Proveedores (Al estilo 'res.partner' de Odoo)"""
    __tablename__ = "contacts"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)

    name = Column(String, nullable=False)
    document_number = Column(String, nullable=True) # RUC o Cédula
    email = Column(String, nullable=True)
    phone = Column(String, nullable=True) # Vital para el WhatsApp

    is_customer = Column(Boolean, default=True)
    is_supplier = Column(Boolean, default=False)

    store_credit_balance = Column(Float, default=0.0)
    loyalty_points = Column(Integer, default=0)

   
    price_list_id = Column(UUID(as_uuid=True), ForeignKey("price_lists.id", ondelete="SET NULL"), nullable=True)

    # Relaciones
    whatsapp_logs = relationship("WhatsAppLog", back_populates="contact", cascade="all, delete-orphan")
    # Nota: Las relaciones con Ventas (SalesOrder) ya están definidas en el módulo POS.

class WhatsAppLog(AuditModel):
    """Historial inmutable de comunicaciones con el cliente"""
    __tablename__ = "whatsapp_logs"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    contact_id = Column(UUID(as_uuid=True), ForeignKey("contacts.id"), nullable=False)

    direction = Column(String, nullable=False) # "IN" (Recibido) o "OUT" (Enviado)
    message_body = Column(Text, nullable=False)
    sent_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    status = Column(String, default="sent") # sent, delivered, read, failed

    contact = relationship("Contact", back_populates="whatsapp_logs")