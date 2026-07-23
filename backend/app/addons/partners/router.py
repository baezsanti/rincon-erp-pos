# ==============================================================================
# MÓDULO: PARTNERS (CRM)
# ARCHIVO: router.py
# ==============================================================================

from pydantic import BaseModel
from backend.app.addons.pos.models import SalesOrder, Payment
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID

from backend.app.db.session import get_db
from backend.app.addons.base.models import User
from backend.app.core.deps import get_current_user

from . import crud, schemas
from .whatsapp_service import whatsapp_service

# Importamos la lógica de la DNIT construida en la Fase 4
from backend.app.addons.einvoicing.services import SifenService

router = APIRouter()

def validar_ruc_paraguayo(ruc: str) -> bool:
    """Valida el RUC contra el algoritmo Módulo 11 oficial de la DNIT"""
    if not ruc or "-" not in ruc:
        return False
    try:
        base, dv = ruc.split("-")
        if not base.isdigit() or not dv.isdigit(): 
            return False
        # Calculamos el dígito verificador y comparamos
        calc_dv = SifenService.calcular_dv_modulo11(base.zfill(8))
        return calc_dv == dv
    except Exception:
        return False

@router.post("/", response_model=schemas.ContactResponse, status_code=201)
def create_contact(
    contact_in: schemas.ContactCreate, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    # 🌟 MEJORA FASE 6.8: Validación automática de RUC
    if contact_in.document_number and "-" in contact_in.document_number:
        if not validar_ruc_paraguayo(contact_in.document_number):
            raise HTTPException(
                status_code=400, 
                detail="El RUC ingresado no es válido según el algoritmo de la DNIT."
            )
            
    return crud.create_contact(db=db, contact=contact_in, tenant_id=current_user.tenant_id)

@router.get("/", response_model=List[schemas.ContactResponse])
def get_contacts(
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    return crud.get_contacts(db=db, tenant_id=current_user.tenant_id)

@router.post("/{contact_id}/whatsapp")
def send_whatsapp_to_contact(
    contact_id: UUID, 
    payload: schemas.WhatsAppSendRequest, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    from .models import Contact
    contact = db.query(Contact).filter(
        Contact.id == contact_id, 
        Contact.tenant_id == current_user.tenant_id
    ).first()
    
    if not contact or not contact.phone:
        raise HTTPException(status_code=400, detail="Contacto no encontrado o no tiene un teléfono registrado.")

    response = whatsapp_service.send_message(
        db=db,
        contact_id=contact.id,
        phone_number=contact.phone,
        message=payload.message,
        tenant_id=current_user.tenant_id
    )

    if response["status"] == "success":
        crud.create_whatsapp_log(
            db=db,
            tenant_id=current_user.tenant_id,
            contact_id=contact.id,
            direction="OUT",
            message_body=payload.message
        )
        return {"status": "success", "message": "WhatsApp enviado y guardado en el historial."}
    else:
        raise HTTPException(status_code=500, detail=response["detail"])
    
class PayDebtRequest(BaseModel):
    sale_id: UUID
    amount: float
    payment_method_id: UUID

@router.get("/{contact_id}/debts")
def get_contact_debts(contact_id: UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    # Buscar ventas a crédito (pendientes de pago) del cliente
    sales = db.query(SalesOrder).filter(
        SalesOrder.contact_id == contact_id,
        SalesOrder.tenant_id == current_user.tenant_id,
        SalesOrder.status == 'pending_payment'
    ).order_by(SalesOrder.created_at.asc()).all()
    
    result = []
    for sale in sales:
        pagado = sum(p.amount for p in sale.payments)
        deuda = sale.total_amount - pagado
        if deuda > 0:
            result.append({
                "id": str(sale.id),
                "invoice_number": sale.invoice_number or sale.local_id,
                "date": sale.created_at.strftime("%d/%m/%Y"),
                "total": float(sale.total_amount),
                "paid": float(pagado),
                "debt": float(deuda)
            })
    return result

@router.post("/{contact_id}/pay-debt")
def pay_contact_debt(contact_id: UUID, payload: PayDebtRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    sale = db.query(SalesOrder).filter(
        SalesOrder.id == payload.sale_id,
        SalesOrder.tenant_id == current_user.tenant_id
    ).first()
    
    if not sale: raise HTTPException(status_code=404, detail="Venta no encontrada")
    
    # Guardar el pago con el método elegido (Efectivo, QR, etc.)
    new_payment = Payment(
        tenant_id=current_user.tenant_id,
        order_id=sale.id,
        payment_method_id=payload.payment_method_id,
        amount=payload.amount,
        reference_code="PAGO DE DEUDA"
    )
    db.add(new_payment)
    db.flush()
    
    # Validar si canceló la deuda completa (con tolerancia de 0.5 Gs por redondeos)
    total_pagado = sum(p.amount for p in sale.payments) + payload.amount
    if total_pagado >= (sale.total_amount - 0.5):
        sale.status = "paid"
        
    db.commit()
    return {"status": "success", "message": "Pago aplicado con éxito"}