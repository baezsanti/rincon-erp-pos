# ==============================================================================
# MÓDULO: POS | ARCHIVO: crud.py
# ==============================================================================

from sqlalchemy import func
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from uuid import uuid4
import logging
import smtplib
from email.mime.text import MIMEText

from .models import PaymentMethod, SalesOrder, SalesOrderLine, Payment, POSSession
from .schemas import SaleCreate
from backend.app.addons.inventory.schemas import StockMoveCreate
from backend.app.addons.inventory.crud import create_stock_move
from backend.app.addons.inventory.models import StockMoveType, StockMove, ProductBundleLine
from .services import SequenceService

logger = logging.getLogger(__name__)

def create_sale(db: Session, sale_data: SaleCreate, tenant_id: str):
    if sale_data.idempotency_key:
        existing_sale = db.query(SalesOrder).filter(
            SalesOrder.idempotency_key == sale_data.idempotency_key, 
            SalesOrder.tenant_id == tenant_id
        ).first()
        if existing_sale: return existing_sale 

    total_pagos = sum(pay.amount for pay in sale_data.payments)
    # Permite validación tanto en montos positivos (venta) como negativos (nota de crédito)
    if abs(total_pagos - sale_data.total_amount) > 1.0: 
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Inconsistencia financiera: Pagos ({total_pagos}) vs Total ({sale_data.total_amount})."
        )

    for pay in sale_data.payments:
        pm = db.query(PaymentMethod).filter(PaymentMethod.id == pay.payment_method_id, PaymentMethod.tenant_id == tenant_id).first()
        if pm and pm.requires_reference and not pay.reference_code:
            raise HTTPException(status_code=400, detail=f"El método '{pm.name}' exige un número de comprobante obligatorio.")


    numero_ticket = None
    if sale_data.invoice_number:
        numero_ticket = sale_data.invoice_number
    elif sale_data.session_id:
        session = db.query(POSSession).filter(POSSession.id == sale_data.session_id).first()
        if session:
            numero_ticket = SequenceService.next_invoice_number(db, session.pos_config_id, tenant_id)
            
    if not numero_ticket:
        numero_ticket = f"TK-{uuid4().hex[:8].upper()}"

    db_sale = SalesOrder(
        tenant_id=tenant_id,
        session_id=sale_data.session_id,
        contact_id=sale_data.contact_id,
        original_order_id=sale_data.original_order_id, # 🌟 MEJORA 6.1
        idempotency_key=sale_data.idempotency_key,
        local_id=sale_data.local_id, 
        invoice_number=numero_ticket,
        order_type=sale_data.order_type,
        global_note=sale_data.global_note,
        status=sale_data.status,  
        total_amount=sale_data.total_amount
    )
    db.add(db_sale)
    db.flush() 

    try:
        calculated_total = 0.0
        items_to_process = sale_data.lines if sale_data.lines else sale_data.items
        
        # 🌟 MEJORA 6.1: Si es nota de crédito, invertimos el stock a IN
        is_refund = sale_data.order_type == "credit_note"
        move_type = StockMoveType.IN if is_refund else StockMoveType.OUT
        multiplier = -1 if is_refund else 1

        for item in items_to_process:
            components = db.query(ProductBundleLine).filter(
                ProductBundleLine.parent_product_id == item.product_id,
                ProductBundleLine.tenant_id == tenant_id
            ).all()
            
            if components:
                for comp in components:
                    qty_to_deduct = item.qty * comp.quantity
                    
                    if not is_refund: # Solo validamos stock insuficiente si es salida
                        entradas = db.query(func.sum(StockMove.quantity)).filter(
                            StockMove.product_id == comp.component_product_id, StockMove.tenant_id == tenant_id,
                            StockMove.type.in_([StockMoveType.IN, StockMoveType.ADJUST])
                        ).scalar() or 0.0

                        salidas = db.query(func.sum(StockMove.quantity)).filter(
                            StockMove.product_id == comp.component_product_id, StockMove.tenant_id == tenant_id,
                            StockMove.type.in_([StockMoveType.OUT, StockMoveType.WASTE])
                        ).scalar() or 0.0

                        stock_actual = float(entradas) - float(salidas)

                        if round(stock_actual, 4) < float(qty_to_deduct):
                            raise HTTPException(status_code=400, detail=f"Stock insuficiente del componente interno.")

                    move_data = StockMoveCreate(
                        product_id=comp.component_product_id,
                        quantity=qty_to_deduct,  
                        type=move_type,
                        description=f"{'Reverso Combo' if is_refund else 'Venta Combo'} POS - {db_sale.invoice_number}"
                    )
                    create_stock_move(db=db, move=move_data, tenant_id=tenant_id)
            else:
                if not is_refund:
                    entradas = db.query(func.sum(StockMove.quantity)).filter(
                        StockMove.product_id == item.product_id, StockMove.tenant_id == tenant_id,
                        StockMove.type.in_([StockMoveType.IN, StockMoveType.ADJUST])
                    ).scalar() or 0.0

                    salidas = db.query(func.sum(StockMove.quantity)).filter(
                        StockMove.product_id == item.product_id, StockMove.tenant_id == tenant_id,
                        StockMove.type.in_([StockMoveType.OUT, StockMoveType.WASTE])
                    ).scalar() or 0.0

                    stock_actual = float(entradas) - float(salidas)

                    if round(stock_actual, 4) < float(item.qty):
                        raise HTTPException(status_code=400, detail=f"Stock insuficiente. Disponible: {stock_actual}. Solicitado: {item.qty}.")

                move_data = StockMoveCreate(
                    product_id=item.product_id,
                    quantity=item.qty,  
                    type=move_type,
                    description=f"{'Reverso' if is_refund else 'Venta'} POS - {db_sale.invoice_number}"
                )
                create_stock_move(db=db, move=move_data, tenant_id=tenant_id)

            # Subtotal real (negativo si es devolución)
            subtotal = float(item.qty * item.unit_price) * (1 - (item.discount_percentage / 100)) * multiplier
            calculated_total += subtotal

            db_item = SalesOrderLine(
                tenant_id=tenant_id,         # 🌟 FIX: Faltaba asignar la empresa a la línea
                order_id=db_sale.id, 
                product_id=item.product_id, 
                qty=item.qty,        
                unit_price=item.unit_price, 
                discount_percentage=item.discount_percentage,
                subtotal=subtotal, 
                line_note=item.line_note
            )
            db.add(db_item)

        for pay in sale_data.payments:
            db_pay = Payment(
                tenant_id=tenant_id,
                order_id=db_sale.id, 
                payment_method_id=pay.payment_method_id,
                amount=pay.amount, # Negativo si es devolución
                reference_code=pay.reference_code
            )
            db.add(db_pay)

        db_sale.total_amount = calculated_total if calculated_total != 0 else sale_data.total_amount
        db.commit() 
        db.refresh(db_sale)
        return db_sale

    except HTTPException as http_exc:
        db.rollback()
        raise http_exc
    except Exception as e:
        db.rollback()
        logger.error(f"Error transaccional crítico en create_sale: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500, 
            detail="Ocurrió un error interno al procesar la transacción."
        )

def send_receipt_email_sync(to_email: str, html_content: str, company_name: str, smtp_config: dict):
    if not smtp_config: return
    remitente = smtp_config.get("email")
    password = smtp_config.get("password")
    servidor = smtp_config.get("server", "smtp.gmail.com")
    puerto = smtp_config.get("port", 465)

    msg = MIMEText(html_content, 'html')
    msg['Subject'] = f'Tu Recibo Electrónico - {company_name}'
    msg['From'] = f"{company_name} <{remitente}>"
    msg['To'] = to_email

    try:
        with smtplib.SMTP_SSL(servidor, puerto) as server:
            server.login(remitente, password)
            server.send_message(msg)
    except Exception as e:
        pass