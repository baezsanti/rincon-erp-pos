# ==============================================================================
# MÓDULO: POS
# ARCHIVO: schemas.py
# ==============================================================================

from pydantic import BaseModel, ConfigDict, Field, model_validator
from uuid import UUID
from datetime import datetime
from typing import List, Optional, Dict, Any

class SaleItemBase(BaseModel):
    product_id: UUID
    name: Optional[str] = None
    # 🔴 FIX BUG 0.1: Quitamos el gt=0 estricto para permitir notas de crédito negativas
    qty: float 
    unit_price: float = Field(ge=0)
    subtotal: Optional[float] = 0.0
    discount_percentage: float = Field(ge=0, le=100, default=0.0)
    line_note: Optional[str] = None

class SaleItemResponse(SaleItemBase):
    id: UUID
    model_config = ConfigDict(from_attributes=True)

class PaymentMethodBase(BaseModel):
    name: str
    type: str
    icon: Optional[str] = "💳"
    requires_reference: bool = False
    allows_change: bool = False
    sequence: int = 10
    is_active: bool = True
    journal_id: Optional[UUID] = None

class PaymentMethodCreate(PaymentMethodBase): pass

class PaymentMethodUpdate(BaseModel):
    name: Optional[str] = None
    icon: Optional[str] = None
    requires_reference: Optional[bool] = None
    allows_change: Optional[bool] = None
    sequence: Optional[int] = None
    is_active: Optional[bool] = None
    journal_id: Optional[UUID] = None

class PaymentMethodReorder(BaseModel):
    id: UUID
    sequence: int

class PaymentMethodResponse(PaymentMethodBase):
    id: UUID
    tenant_id: UUID
    model_config = ConfigDict(from_attributes=True)

class POSConfigResponse(BaseModel):
    id: UUID
    name: str
    is_active: bool
    is_restaurant: bool
    require_pin_login: bool
    establishment_code: Optional[str] = "001"
    emission_point_code: Optional[str] = "001"
    current_sequence: Optional[int] = 1
    access_level: str
    assigned_user_id: Optional[UUID] = None
    iot_box_ip: Optional[str] = None
    use_epos_printer: bool
    epos_printer_id: Optional[str] = None
    allow_dine_in: bool
    allow_takeaway: bool
    allow_delivery: bool
    enable_qr_kiosk: bool
    qr_service_type: str
    qr_language: str
    qr_splash_screen_text: Optional[str] = None
    business_type: str = "retail"
    printer_transport: str = "usb"
    model_config = ConfigDict(from_attributes=True)

class POSConfigCreate(BaseModel):
    name: str
    is_restaurant: Optional[bool] = False
    establishment_code: Optional[str] = "001"
    emission_point_code: Optional[str] = "001"
    current_sequence: Optional[int] = 1
    business_type: str = "retail"
    printer_transport: str = "usb"

class POSConfigUpdate(BaseModel):
    name: str
    is_active: bool
    require_pin_login: bool
    is_restaurant: bool
    access_level: str
    assigned_user_id: Optional[UUID] = None
    iot_box_ip: Optional[str] = None
    use_epos_printer: bool
    epos_printer_id: Optional[str] = None
    allow_dine_in: bool
    allow_takeaway: bool
    allow_delivery: bool
    enable_qr_kiosk: bool
    qr_service_type: str
    qr_language: str
    qr_splash_screen_text: Optional[str] = None
    business_type: str = "retail"
    printer_transport: str = "usb"
    
class SalePaymentCreate(BaseModel):
    payment_method_id: UUID 
    amount: float
    reference_code: Optional[str] = None

class SaleCreate(BaseModel):
    session_id: Optional[UUID] = None 
    contact_id: Optional[UUID] = None
    original_order_id: Optional[UUID] = None
    customer_name: Optional[str] = None
    local_id: Optional[str] = None  
    idempotency_key: Optional[str] = None 
    invoice_number: Optional[str] = None
    
    order_type: str = "pos_regular" # pos_regular, credit_note
    global_note: Optional[str] = None
    status: Optional[str] = "paid"
    total_amount: float 
    
    payments: List[SalePaymentCreate] = []
    items: Optional[List[SaleItemBase]] = []
    lines: Optional[List[SaleItemBase]] = []

    # 🔴 FIX BUG 0.1: Validación inteligente del signo según el tipo de orden
    @model_validator(mode='after')
    def validate_qty_by_order_type(self) -> 'SaleCreate':
        all_items = (self.items or []) + (self.lines or [])
        for item in all_items:
            if self.order_type == "credit_note":
                if item.qty > 0:
                    raise ValueError("En devoluciones (credit_note), la cantidad de cada producto debe ser menor a 0.")
            else:
                if item.qty <= 0:
                    raise ValueError("En ventas regulares, la cantidad de cada producto debe ser mayor a 0.")
        return self

class SaleResponse(BaseModel):
    id: UUID
    invoice_number: str 
    total_amount: float
    status: str
    order_type: str
    created_at: datetime  
    lines: List[SaleItemResponse] = []  
    sifen_cdc: Optional[str] = None
    sifen_kude_url: Optional[str] = None
    original_order_id: Optional[UUID] = None
    
    model_config = ConfigDict(from_attributes=True)

class SyncedSaleInfo(BaseModel):
    local_id: str
    invoice_number: str
    sifen_status: str
    sifen_cdc: Optional[str] = None


class SaleBatchResponse(BaseModel):
    status: str
    synced_count: int
    synced_items: List[SyncedSaleInfo]
    failed_count: int
    errors: List[dict]

class EmailPayload(BaseModel):
    to_email: str
    ticket_data: Dict[str, Any]
    company_data: Optional[Dict[str, Any]] = None
    company_name: Optional[str] = None
    smtp_config: Optional[Dict[str, Any]] = None

class SessionOpenRequest(BaseModel):
    pos_config_id: UUID
    opening_balance: float

class SessionCloseRequest(BaseModel):
    closing_balance: float
    closing_note: Optional[str] = None
    
class WhatsAppReceiptPayload(BaseModel):
    phone_number: str
    contact_id: Optional[UUID] = None 
    ticket_data: Dict[str, Any]
    # 🔴 FIX BUG 0.3: Quitamos company_data falso quemado por el Frontend
    ticket_image_base64: Optional[str] = None