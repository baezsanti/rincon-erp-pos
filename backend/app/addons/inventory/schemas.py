# ==============================================================================
# MÓDULO: INVENTORY
# ARCHIVO: schemas.py
# DESCRIPCIÓN: Pydantic schemas para validación de API.
# ==============================================================================

from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List
from uuid import UUID
from datetime import datetime
from .models import StockMoveType

class TaxBase(BaseModel):
    name: str
    rate: float

class TaxCreate(TaxBase): pass

class TaxResponse(TaxBase):
    id: UUID
    tenant_id: UUID
    model_config = ConfigDict(from_attributes=True)

class CategoryBase(BaseModel):
    name: str
    description: Optional[str] = None
    color_ui: Optional[str] = "#CCCCCC"

class CategoryCreate(CategoryBase): pass

class CategoryResponse(CategoryBase):
    id: UUID
    tenant_id: UUID
    is_active: bool
    model_config = ConfigDict(from_attributes=True)

class ProductTemplateBase(BaseModel):
    name: str
    description: Optional[str] = None
    base_price: float = Field(ge=0.0)
    category_id: Optional[UUID] = None
    tax_id: Optional[UUID] = None
    image_url: Optional[str] = None

class ProductTemplateCreate(ProductTemplateBase): pass

class ProductTemplateResponse(ProductTemplateBase):
    id: UUID
    tenant_id: UUID
    is_active: bool
    model_config = ConfigDict(from_attributes=True)

class ProductVariantBase(BaseModel):
    template_id: UUID
    sku: Optional[str] = None
    barcode: Optional[str] = None
    extra_price: float = Field(default=0.0, ge=0.0)
    cost: float = Field(default=0.0, ge=0.0)
    min_stock_alert: float = 0.0
    ideal_stock: Optional[float] = None
    
    is_pack: bool = False
    pack_size: float = 1.0
    parent_product_id: Optional[UUID] = None

class ProductVariantCreate(ProductVariantBase):
    attribute_value_ids: List[UUID] = []

class ProductVariantResponse(ProductVariantBase):
    id: UUID
    tenant_id: UUID
    stock_quantity: float
    is_active: bool
    category_name: Optional[str] = None
    template: ProductTemplateResponse 
    model_config = ConfigDict(from_attributes=True)

class StockMoveCreate(BaseModel):
    product_id: UUID 
    quantity: float 
    type: StockMoveType
    description: Optional[str] = None
    unit_cost: Optional[float] = None 
    reference_document: Optional[str] = None

class StockAdjustmentCreate(BaseModel):
    product_id: UUID
    real_quantity: float
    note: str = "Carga de Stock Inicial"

class ProductBundleLineBase(BaseModel):
    component_product_id: UUID
    quantity: float = 1.0

class ProductBundleLineCreate(ProductBundleLineBase):
    parent_product_id: UUID

class ProductBundleLineResponse(ProductBundleLineBase):
    id: UUID
    parent_product_id: UUID
    model_config = ConfigDict(from_attributes=True)

class PriceListRuleBase(BaseModel):
    product_id: Optional[UUID] = None
    category_id: Optional[UUID] = None
    min_quantity: float = 1.0
    compute_type: str = "discount" # 'fixed' o 'discount'
    fixed_price: Optional[float] = None
    discount_percentage: float = 0.0

class PriceListRuleCreate(PriceListRuleBase): 
    pass

class PriceListRuleResponse(PriceListRuleBase):
    id: UUID
    pricelist_id: UUID
    model_config = ConfigDict(from_attributes=True)

class PriceListBase(BaseModel):
    name: str
    is_active: bool = True

class PriceListCreate(PriceListBase):
    rules: List[PriceListRuleCreate] = []

class PriceListResponse(PriceListBase):
    id: UUID
    tenant_id: UUID
    rules: List[PriceListRuleResponse] = []
    model_config = ConfigDict(from_attributes=True)

# ==========================================
# SCHEMAS NUEVOS FASE 3 (KARDEX E IMPORTACIÓN)
# ==========================================

class StockMoveResponse(BaseModel):
    id: UUID
    product_id: UUID
    quantity: float
    type: str
    description: Optional[str] = None
    reference_document: Optional[str] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class BulkProductItem(BaseModel):
    name: str
    barcode: Optional[str] = None
    sku: Optional[str] = None
    price: float = 0.0
    cost: float = 0.0
    stock: float = 0.0

class BulkImportRequest(BaseModel):
    items: List[BulkProductItem]