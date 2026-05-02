from enum import Enum
from sqlalchemy import Column, String, Float, ForeignKey, Text, Enum as SQLEnum
from sqlalchemy.orm import relationship
from backend.app.models.base_class import AuditModel

class StockMoveType(str, Enum):
    IN = "entrada"
    OUT = "salida"
    ADJUST = "ajuste"
    WASTE = "merma"

class Category(AuditModel):
    __tablename__ = "categories"
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    products = relationship("Product", back_populates="category")

class StockMove(AuditModel):
    __tablename__ = "stock_moves"
    product_id = Column(ForeignKey("products.id"), nullable=False)
    # Cambiado a Float para consistencia con el CRUD y la DB
    quantity = Column(Float, nullable=False) 
    unit_cost = Column(Float, nullable=True) # Agregado para el CPP
    type = Column(SQLEnum(StockMoveType), nullable=False)
    description = Column(String, nullable=True)
    
    product = relationship("Product", backref="moves")