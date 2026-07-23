# ==============================================================================
# MÓDULO: PURCHASES (COMPRAS)
# ARCHIVO: models.py
# DESCRIPCIÓN: Órdenes de compra a proveedores.
# ==============================================================================

import enum
from sqlalchemy import Column, String, ForeignKey, Float, Enum, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from backend.app.db.session import AuditModel

class POStatus(str, enum.Enum):
    draft = "draft"          # Borrador (recién creado por el empleado)
    approved = "approved"    # Aprobado por un administrador (esperando al camión)
    received = "received"    # Mercadería recibida (Stock y Costos actualizados)
    cancelled = "cancelled"  # Orden anulada

class PurchaseOrder(AuditModel):
    __tablename__ = "purchase_orders"
    
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    supplier_id = Column(UUID(as_uuid=True), ForeignKey("contacts.id"), nullable=False)
    
    order_number = Column(String, nullable=False, index=True)
    status = Column(Enum(POStatus), default=POStatus.draft, nullable=False)
    total_amount = Column(Float, default=0.0)
    notes = Column(Text, nullable=True)

    supplier = relationship("Contact")
    lines = relationship("PurchaseOrderLine", back_populates="order", cascade="all, delete-orphan")

class PurchaseOrderLine(AuditModel):
    __tablename__ = "purchase_order_lines"
    
    order_id = Column(UUID(as_uuid=True), ForeignKey("purchase_orders.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    
    qty = Column(Float, nullable=False)
    unit_price = Column(Float, nullable=False)
    subtotal = Column(Float, nullable=False)

    order = relationship("PurchaseOrder", back_populates="lines")
    product = relationship("Product", foreign_keys=[product_id])