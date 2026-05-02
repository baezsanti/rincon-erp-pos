from sqlalchemy import Column, String, ForeignKey, Float
from sqlalchemy.orm import relationship
from backend.app.models.base_class import AuditModel

class Sale(AuditModel):
    __tablename__ = "sales"
    invoice_number = Column(String, unique=True, index=True)
    total = Column(Float, default=0.0) # Cambiado a Float
    client_name = Column(String, default="Cliente Ocasional")
    items = relationship("SaleItem", back_populates="sale", cascade="all, delete-orphan")

class SaleItem(AuditModel):
    __tablename__ = "sale_items"
    sale_id = Column(ForeignKey("sales.id"), nullable=False)
    product_id = Column(ForeignKey("products.id"), nullable=False)
    
    quantity = Column(Float, nullable=False) # Cambiado a Float
    unit_price = Column(Float, nullable=False) # Cambiado a Float
    subtotal = Column(Float, nullable=False) # Cambiado a Float

    sale = relationship("Sale", back_populates="items")
    product = relationship("Product")