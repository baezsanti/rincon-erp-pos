from sqlalchemy import Column, String, Float, Boolean, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from backend.app.models.base_class import AuditModel

class Product(AuditModel):
    __tablename__ = "products"

    name = Column(String, index=True, nullable=False)
    description = Column(String)
    sku = Column(String, unique=True, index=True)
    barcode = Column(String, unique=True, index=True)
    price = Column(Float, nullable=False)
    cost = Column(Float, default=0.0) 
    stock_quantity = Column(Float, default=0.0)
    min_stock_alert = Column(Float, default=0.0)
    is_active = Column(Boolean, default=True)
    attributes = Column(JSONB, nullable=True, default={})
    
    category_id = Column(UUID(as_uuid=True), ForeignKey("categories.id")) 
    category = relationship("Category", back_populates="products")