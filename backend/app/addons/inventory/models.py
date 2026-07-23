# ==============================================================================
# MÓDULO: INVENTORY
# ARCHIVO: models.py
# DESCRIPCIÓN: Catálogo con Variantes, Categorías, Impuestos y Kardex de Stock.
# ==============================================================================

from enum import Enum
from sqlalchemy import Column, String, Float, ForeignKey, Text, DateTime, Enum as SQLEnum, Table, Boolean, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from backend.app.db.session import AuditModel

class StockMoveType(str, Enum):
    IN = "entrada"
    OUT = "salida"
    ADJUST = "ajuste"
    WASTE = "merma"

class Tax(AuditModel):
    __tablename__ = "taxes"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    name = Column(String, nullable=False) # Ej: "IVA 10%"
    rate = Column(Float, nullable=False)  # Ej: 10.0

class Category(AuditModel):
    __tablename__ = "categories"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    color_ui = Column(String, default="#CCCCCC") # Para el frontend
    is_active = Column(Boolean, default=True)
    
    templates = relationship("ProductTemplate", back_populates="category")

# --- SISTEMA DE VARIANTES ---

class ProductAttribute(AuditModel):
    __tablename__ = "product_attributes"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    name = Column(String, nullable=False) # Ej: "Talla"

class ProductAttributeValue(AuditModel):
    __tablename__ = "product_attribute_values"
    attribute_id = Column(UUID(as_uuid=True), ForeignKey("product_attributes.id"), nullable=False)
    value = Column(String, nullable=False) # Ej: "XL"

# Tabla intermedia N:M (Variante <-> Valores de Atributo)
product_variant_values = Table(
    'product_variant_values', AuditModel.metadata,
    Column('product_id', UUID(as_uuid=True), ForeignKey('products.id'), primary_key=True),
    Column('attribute_value_id', UUID(as_uuid=True), ForeignKey('product_attribute_values.id'), primary_key=True)
)



class ProductTemplate(AuditModel):
    """El Producto Base (Ej: 'Remera Casual'). NO tiene stock propio."""
    __tablename__ = "product_templates"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    category_id = Column(UUID(as_uuid=True), ForeignKey("categories.id"))
    tax_id = Column(UUID(as_uuid=True), ForeignKey("taxes.id")) 
    
    name = Column(String, index=True, nullable=False)
    description = Column(String)
    base_price = Column(Float, nullable=False) 
    image_url = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)
    
    category = relationship("Category", back_populates="templates")
    variants = relationship("Product", back_populates="template")

class Product(AuditModel):
    """La Variante Final (Ej: 'Remera Casual - XL'). SÍ tiene stock y código de barras."""
    __tablename__ = "products"

    __table_args__ = (
        UniqueConstraint('tenant_id', 'barcode', name='uq_product_tenant_barcode'),
        UniqueConstraint('tenant_id', 'sku', name='uq_product_tenant_sku'),
    )

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    template_id = Column(UUID(as_uuid=True), ForeignKey("product_templates.id"), nullable=False)
    
    sku = Column(String, index=True) # 🌟 Se eliminó unique=True
    barcode = Column(String, index=True) # 🌟 Se eliminó unique=True
    extra_price = Column(Float, default=0.0) # Sobrecargo por variante
    cost = Column(Float, default=0.0) 
    
    stock_quantity = Column(Float, default=0.0)
    min_stock_alert = Column(Float, default=0.0)
    ideal_stock = Column(Float, nullable=True)
    is_active = Column(Boolean, default=True)
    
    # 🌟 MEJORA: CAMPOS PARA LOGÍSTICA DE PACKS Y DESGLOSES
    is_pack = Column(Boolean, default=False)
    pack_size = Column(Float, default=1.0) 
    parent_product_id = Column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=True)
    
    template = relationship("ProductTemplate", back_populates="variants")
    attribute_values = relationship("ProductAttributeValue", secondary=product_variant_values)
    moves = relationship("StockMove", back_populates="product")
    
    # 🌟 MEJORA: Relación recursiva para encontrar qué unidad suelta trae este pack
    parent_product = relationship("Product", remote_side="Product.id", backref="packs")



# --- CONTROL DE STOCK ---

class StockLot(AuditModel):
    __tablename__ = "stock_lots"
    product_id = Column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    lot_number = Column(String, index=True, nullable=False)
    initial_quantity = Column(Float, nullable=False)
    current_quantity = Column(Float, nullable=False)
    manufacturing_date = Column(DateTime(timezone=True), nullable=True)
    expiration_date = Column(DateTime(timezone=True), nullable=True)
    status = Column(String, default="active")

class StockMove(AuditModel):
    __tablename__ = "stock_moves"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    product_id = Column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    lot_id = Column(UUID(as_uuid=True), ForeignKey("stock_lots.id"), nullable=True)
    quantity = Column(Float, nullable=False) 
    unit_cost = Column(Float, nullable=True)
    type = Column(SQLEnum(StockMoveType), nullable=False)
    description = Column(String, nullable=True)
    reference_document = Column(String, index=True, nullable=True)
    
    product = relationship("Product", back_populates="moves")

class PurchaseOrderDraft(AuditModel):
    __tablename__ = "purchase_order_drafts"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    product_id = Column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    suggested_quantity = Column(Float, nullable=False)
    status = Column(String, default="draft")

# --- SISTEMA DE KITS / COMBOS (LISTA DE MATERIALES) ---

class ProductBundleLine(AuditModel):
    __tablename__ = "product_bundle_lines"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    parent_product_id = Column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    component_product_id = Column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=False)
    quantity = Column(Float, nullable=False, default=1.0)

    parent_product = relationship("Product", foreign_keys=[parent_product_id], backref="bundle_lines")
    component_product = relationship("Product", foreign_keys=[component_product_id])


class PriceList(AuditModel):
    __tablename__ = "price_lists"
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    name = Column(String, nullable=False) 
    is_active = Column(Boolean, default=True)
    
    rules = relationship("PriceListRule", back_populates="pricelist", cascade="all, delete-orphan")

class PriceListRule(AuditModel):
    __tablename__ = "price_list_rules"
    pricelist_id = Column(UUID(as_uuid=True), ForeignKey("price_lists.id", ondelete="CASCADE"), nullable=False)
    
    # Filtros condicionales (Si ambos son nulos, la regla aplica a toda la tienda)
    product_id = Column(UUID(as_uuid=True), ForeignKey("products.id"), nullable=True)
    category_id = Column(UUID(as_uuid=True), ForeignKey("categories.id"), nullable=True)
    
    min_quantity = Column(Float, default=1.0)
    
    compute_type = Column(String, default="discount", nullable=False) # 'fixed' o 'discount'
    fixed_price = Column(Float, nullable=True)
    discount_percentage = Column(Float, default=0.0)

    pricelist = relationship("PriceList", back_populates="rules")
    product = relationship("Product")
    category = relationship("Category")