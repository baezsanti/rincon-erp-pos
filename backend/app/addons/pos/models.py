# ==============================================================================
# MÓDULO: POS
# ARCHIVO: models.py
# DESCRIPCIÓN: Configuración de Cajas, Turnos (Sesiones), Ventas y Pagos.
# ==============================================================================

from sqlalchemy import Column, Integer, String, ForeignKey, Float, DateTime, Boolean, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.app.db.session import AuditModel

class PaymentMethod(AuditModel): 
    __tablename__ = "payment_methods"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True)
    name = Column(String, nullable=False) 
    type = Column(String, nullable=False)
    
    # Nuevos campos Fase 1
    icon = Column(String, default="💳")
    requires_reference = Column(Boolean, default=False)
    allows_change = Column(Boolean, default=False)
    sequence = Column(Integer, default=10)
    is_active = Column(Boolean, default=True)
    journal_id = Column(UUID(as_uuid=True), ForeignKey("account_journals.id"), nullable=True)


class POSConfig(AuditModel):
    __tablename__ = "pos_configs"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    name = Column(String, nullable=False) # Ej: "Caja Principal"
    is_active = Column(Boolean, default=True)
    require_pin_login = Column(Boolean, default=False)
    is_restaurant = Column(Boolean, default=False)

    business_type = Column(String, default="retail")
    printer_transport = Column(String, default="usb")
    
    access_level = Column(String, default="basic", nullable=False)
    assigned_user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True) 
      
    establishment_code = Column(String(3), default="001") 
    emission_point_code = Column(String(3), default="001") 
    current_sequence = Column(Integer, default=1) 

    iot_box_ip = Column(String, nullable=True)
    use_epos_printer = Column(Boolean, default=False)
    epos_printer_id = Column(String, nullable=True)

    allow_dine_in = Column(Boolean, default=True)
    allow_takeaway = Column(Boolean, default=True)
    allow_delivery = Column(Boolean, default=False)
    
    enable_qr_kiosk = Column(Boolean, default=False)
    qr_service_type = Column(String, default="table_service") 
    qr_language = Column(String, default="es")
    qr_splash_screen_text = Column(String, nullable=True)

    sessions = relationship("POSSession", back_populates="config")

class POSSession(AuditModel):
    __tablename__ = "pos_sessions"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    pos_config_id = Column(UUID(as_uuid=True), ForeignKey("pos_configs.id"), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False) 
    
    opened_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    closed_at = Column(DateTime(timezone=True), nullable=True)
    
    opening_balance = Column(Float, default=0.0)
    closing_balance = Column(Float, nullable=True)
    difference_amount = Column(Float, nullable=True)
    
    opening_note = Column(Text, nullable=True)
    closing_note = Column(Text, nullable=True)
    status = Column(String, default="opened") 
    
    config = relationship("POSConfig", back_populates="sessions")
    orders = relationship("SalesOrder", back_populates="session")
    # 🌟 MEJORA FASE 3.2: Relación agregada para N+1 Fix
    user = relationship("User", foreign_keys=[user_id])

class SalesOrder(AuditModel):
    __tablename__ = "sales_orders"

    # 🌟 FIX: Constraints compuestos para evitar colisiones entre distintas empresas
    __table_args__ = (
        UniqueConstraint('tenant_id', 'invoice_number', name='uq_sales_order_tenant_invoice'),
        UniqueConstraint('tenant_id', 'local_id', name='uq_sales_order_tenant_local_id'),
    )

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    session_id = Column(UUID(as_uuid=True), ForeignKey("pos_sessions.id"), nullable=True)
    contact_id = Column(UUID(as_uuid=True), ForeignKey("contacts.id"), nullable=True) 
    
    original_order_id = Column(UUID(as_uuid=True), ForeignKey("sales_orders.id"), nullable=True)
    
    idempotency_key = Column(String, unique=True, index=True, nullable=True)
    # 🌟 FIX: Se quitó el unique=True global
    local_id = Column(String, index=True) 
    invoice_number = Column(String, index=True)
    
    order_type = Column(String, default="pos_regular") 
    global_note = Column(Text, nullable=True)
    status = Column(String, default="paid") 
    total_amount = Column(Float, default=0.0) 

    sifen_cdc = Column(String(44), index=True, nullable=True)
    sifen_status = Column(String, default="no_enviado") 
    sifen_kude_url = Column(String, nullable=True)
    
    session = relationship("POSSession", back_populates="orders")
    items = relationship("SalesOrderLine", back_populates="order", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="order", cascade="all, delete-orphan")
    contact = relationship("Contact", foreign_keys=[contact_id])
class SalesOrderLine(AuditModel):
    __tablename__ = "sales_order_lines"
    order_id = Column(UUID(as_uuid=True), ForeignKey("sales_orders.id"), nullable=False)
    product_id = Column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    
    qty = Column(Float, nullable=False) 
    unit_price = Column(Float, nullable=False) 
    discount_percentage = Column(Float, default=0.0)
    subtotal = Column(Float, nullable=False) 
    line_note = Column(String, nullable=True) 
    
    order = relationship("SalesOrder", back_populates="items")
    # 🌟 MEJORA FASE 3.2: Relación agregada para N+1 Fix
    product = relationship("Product", foreign_keys=[product_id])

class Payment(AuditModel):
    __tablename__ = "payments"
    order_id = Column(UUID(as_uuid=True), ForeignKey("sales_orders.id"), nullable=False)
    payment_method_id = Column(UUID(as_uuid=True), ForeignKey("payment_methods.id"), nullable=False)
    
    amount = Column(Float, nullable=False)
    reference_code = Column(String, nullable=True)
    
    order = relationship("SalesOrder", back_populates="payments")
    # 🌟 MEJORA FASE 3.2: Relación agregada para N+1 Fix
    payment_method = relationship("PaymentMethod", foreign_keys=[payment_method_id])