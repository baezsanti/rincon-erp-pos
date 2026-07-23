# ==============================================================================
# MÓDULO: PUNTO DE VENTA (POS)
# ARCHIVO: router.py
# ==============================================================================

from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, desc, cast, Date
from typing import List, Dict, Any, Optional
from uuid import UUID
import traceback
import logging

from backend.app.db.session import get_db
from backend.app.addons.base.models import User, Tenant
from backend.app.core.deps import get_current_user, require_permission

from . import crud, schemas
from .models import PaymentMethod, POSSession, SalesOrder, SalesOrderLine, POSConfig, Payment
from .email_service import send_receipt_email_sync
from backend.app.addons.partners.whatsapp_service import whatsapp_service
from backend.app.addons.partners.models import Contact
from backend.app.addons.einvoicing.services import SifenQueueManager
from backend.app.addons.inventory.models import Product, ProductTemplate 

router = APIRouter()
logger = logging.getLogger(__name__)

# --- ANALÍTICAS Y DASHBOARD ---

@router.get("/analytics/dashboard", response_model=Dict[str, Any], dependencies=[Depends(require_permission("can_view_financial_reports"))])
def get_dashboard_analytics(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    from datetime import datetime, timezone, timedelta

    tenant_id = current_user.tenant_id
    valid_statuses = ["paid", "pending_payment"] # 🌟 FIX: Incluye fiados
    
    if not end_date: end_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    if not start_date: start_date = (datetime.now(timezone.utc) - timedelta(days=7)).strftime("%Y-%m-%d")
        
    start_dt = datetime.strptime(start_date, "%Y-%m-%d").date()
    end_dt = datetime.strptime(end_date, "%Y-%m-%d").date()

    base_sales = db.query(SalesOrder).filter(
        SalesOrder.tenant_id == tenant_id, 
        SalesOrder.status.in_(valid_statuses),
        cast(SalesOrder.created_at, Date) >= start_dt,
        cast(SalesOrder.created_at, Date) <= end_dt
    )

    total_revenue = base_sales.with_entities(func.sum(SalesOrder.total_amount)).scalar() or 0.0
    total_orders = base_sales.count()

    critical_stock_count = db.query(func.count(Product.id)).filter(
        Product.tenant_id == tenant_id, Product.stock_quantity <= Product.min_stock_alert, Product.is_active == True
    ).scalar() or 0

    low_stock_items = db.query(Product).join(ProductTemplate).filter(
        Product.tenant_id == tenant_id, Product.stock_quantity <= Product.min_stock_alert, Product.is_active == True
    ).limit(5).all()

    formatted_low_stock = [{"name": item.template.name, "sku": item.sku or "Var", "current_stock": item.stock_quantity, "min_alert": item.min_stock_alert} for item in low_stock_items]

    sales_by_day_query = db.query(
        cast(SalesOrder.created_at, Date).label("date"), func.sum(SalesOrder.total_amount).label("total")
    ).filter(
        SalesOrder.tenant_id == tenant_id, SalesOrder.status.in_(valid_statuses), cast(SalesOrder.created_at, Date) >= start_dt, cast(SalesOrder.created_at, Date) <= end_dt
    ).group_by(cast(SalesOrder.created_at, Date)).order_by(cast(SalesOrder.created_at, Date)).all()
    
    sales_by_day = [{"date": row.date.strftime("%d/%m"), "total": float(row.total)} for row in sales_by_day_query]

    sales_by_payment = db.query(PaymentMethod.name, func.sum(Payment.amount).label("total"))\
        .join(Payment, Payment.payment_method_id == PaymentMethod.id)\
        .join(SalesOrder, SalesOrder.id == Payment.order_id)\
        .filter(SalesOrder.tenant_id == tenant_id, SalesOrder.status.in_(valid_statuses), cast(SalesOrder.created_at, Date) >= start_dt, cast(SalesOrder.created_at, Date) <= end_dt)\
        .group_by(PaymentMethod.name).all()
        
    payment_methods_data = [{"name": row.name, "value": float(row.total)} for row in sales_by_payment]

    top_customers_query = db.query(Contact.name.label("client_name"), func.sum(SalesOrder.total_amount).label("total"))\
        .join(SalesOrder, SalesOrder.contact_id == Contact.id)\
        .filter(SalesOrder.tenant_id == tenant_id, SalesOrder.status.in_(valid_statuses), cast(SalesOrder.created_at, Date) >= start_dt, cast(SalesOrder.created_at, Date) <= end_dt)\
        .group_by(Contact.name).order_by(desc("total")).limit(5).all()

    top_customers = [{"name": row.client_name, "total": float(row.total)} for row in top_customers_query]

    top_selling_query = db.query(ProductTemplate.name.label("product_name"), func.sum(SalesOrderLine.qty).label("total_qty"))\
        .join(Product, SalesOrderLine.product_id == Product.id).join(ProductTemplate, Product.template_id == ProductTemplate.id).join(SalesOrder, SalesOrder.id == SalesOrderLine.order_id)\
        .filter(Product.tenant_id == tenant_id, SalesOrder.status.in_(valid_statuses), cast(SalesOrder.created_at, Date) >= start_dt, cast(SalesOrder.created_at, Date) <= end_dt)\
        .group_by(ProductTemplate.name).order_by(desc("total_qty")).limit(5).all()

    formatted_top_products = [{"name": row.product_name, "quantity": float(row.total_qty)} for row in top_selling_query]

    return {
        "metrics": {"total_revenue": float(total_revenue), "total_orders": total_orders, "critical_stock_count": critical_stock_count},
        "top_products": formatted_top_products,
        "low_stock_alerts": formatted_low_stock,
        "sales_by_day": sales_by_day,
        "payment_methods_data": payment_methods_data,
        "top_customers": top_customers
    }

# --- RUTAS DE TRANSACCIONES DE VENTA ---

@router.post("/", response_model=schemas.SaleResponse, status_code=201)
def process_sale(
    sale_in: schemas.SaleCreate, 
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    new_sale = crud.create_sale(db=db, sale_data=sale_in, tenant_id=current_user.tenant_id)
    
    try:
        tenant_config = db.query(Tenant).filter(Tenant.id == current_user.tenant_id).first()
        SifenQueueManager.enqueue_document(db, new_sale, tenant_config)
        background_tasks.add_task(SifenQueueManager.process_pending_queue, db)
    except Exception as sifen_error:
        logger.warning(f"⚠️ Advertencia SIFEN: {str(sifen_error)}")
        
    db.refresh(new_sale)
    return new_sale


@router.post("/batch", response_model=schemas.SaleBatchResponse)
def process_sales_batch(
    sales_in: List[schemas.SaleCreate], 
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    synced_items = []
    errors = []

    tenant_config = db.query(Tenant).filter(Tenant.id == current_user.tenant_id).first()

    for sale_data in sales_in:
        try:
            existing_sale = db.query(SalesOrder).filter(
                SalesOrder.idempotency_key == sale_data.idempotency_key,
                SalesOrder.tenant_id == current_user.tenant_id
            ).first()

            if existing_sale:
                synced_items.append({
                    "local_id": sale_data.local_id or str(existing_sale.id),
                    "invoice_number": existing_sale.invoice_number,
                    "sifen_status": existing_sale.sifen_status,
                    "sifen_cdc": existing_sale.sifen_cdc
                })
                continue
            
            new_sale = crud.create_sale(db=db, sale_data=sale_data, tenant_id=current_user.tenant_id)
            
            from backend.app.addons.accounting.accounting_service import AccountingAutomationService
            AccountingAutomationService.create_invoice_move_from_pos(
                db=db, sale_order=new_sale, tenant_id=current_user.tenant_id
            )
            
            SifenQueueManager.enqueue_document(db, new_sale, tenant_config)
            
            synced_items.append({
                "local_id": sale_data.local_id or str(new_sale.id),
                "invoice_number": new_sale.invoice_number,
                "sifen_status": new_sale.sifen_status,
                "sifen_cdc": new_sale.sifen_cdc
            })
            
        except Exception as e:
            db.rollback()
            logger.error(f"❌ ERROR SINCRONIZANDO COMPROBANTE {getattr(sale_data, 'local_id', 'Desconocido')}: {str(e)}", exc_info=True)
            errors.append({"local_id": sale_data.local_id, "error": "Error interno", "data": sale_data.model_dump()})
            continue

    background_tasks.add_task(SifenQueueManager.process_pending_queue, db)

    return {"status": "completed", "synced_count": len(synced_items), "synced_items": synced_items, "failed_count": len(errors), "errors": errors}


# --- CONTROL DE TURNOS Y ARQUEOS ---

@router.get("/sessions/active", response_model=Dict[str, Any])
def get_active_session(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    active_session = db.query(POSSession).filter(
        POSSession.user_id == current_user.id, POSSession.status == "opened", POSSession.tenant_id == current_user.tenant_id
    ).first()

    if active_session:
        return {"has_active_session": True, "session_id": str(active_session.id), "opening_balance": active_session.opening_balance}
    return {"has_active_session": False}

@router.post("/sessions/open", status_code=201)
def open_cash_session(payload: schemas.SessionOpenRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    active_session = db.query(POSSession).filter(
        POSSession.user_id == current_user.id, POSSession.status == "opened", POSSession.tenant_id == current_user.tenant_id
    ).first()
    
    if active_session:
        raise HTTPException(status_code=400, detail="Ya posees una sesión de caja abierta.")

    config = db.query(POSConfig).filter(POSConfig.id == payload.pos_config_id, POSConfig.tenant_id == current_user.tenant_id).first()
    if not config: raise HTTPException(status_code=404, detail="Caja no encontrada.")

    if config.assigned_user_id and str(config.assigned_user_id) != str(current_user.id):
        if not current_user.role or not current_user.role.permissions.get("can_configure_pos"):
            raise HTTPException(status_code=403, detail="Esta caja está asignada a otro empleado.")

    db_session = POSSession(
        tenant_id=current_user.tenant_id, pos_config_id=payload.pos_config_id, user_id=current_user.id,
        opening_balance=payload.opening_balance, opening_note=None, status="opened"
    )
    db.add(db_session)
    db.commit()
    db.refresh(db_session)
    return {"message": "Sesión iniciada correctamente", "session_id": db_session.id}

@router.post("/sessions/{session_id}/close")
def close_cash_session(session_id: UUID, payload: schemas.SessionCloseRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    from datetime import datetime, timezone

    db_session = db.query(POSSession).filter(
        POSSession.id == session_id, POSSession.tenant_id == current_user.tenant_id, POSSession.status == "opened"
    ).first()

    if not db_session:
        raise HTTPException(status_code=404, detail="Sesión no encontrada o ya cerrada.")

    ventas_del_turno = db.query(SalesOrder).filter(
        SalesOrder.session_id == session_id, SalesOrder.status.in_(["paid", "pending_payment"]), SalesOrder.tenant_id == current_user.tenant_id
    ).all()
    
    sum_sales = sum([venta.total_amount for venta in ventas_del_turno])
    expected_balance = db_session.opening_balance + sum_sales
    difference = payload.closing_balance - expected_balance

    db_session.closed_at = datetime.now(timezone.utc)
    db_session.closing_balance = payload.closing_balance
    db_session.difference_amount = difference
    db_session.closing_note = payload.closing_note
    db_session.status = "closed"

    db.commit()
    return {
        "status": "success", "message": "Caja cerrada y arqueada con éxito", "expected_cash": expected_balance,
        "actual_cash": payload.closing_balance, "difference": difference,
        "audit_alert": "FALTANTE EN CAJA" if difference < 0 else "CAJA CUADRADA" if difference == 0 else "SOBRANTE EN CAJA"
    }


# --- CONFIGURACIONES ---

@router.get("/payment-methods", response_model=List[schemas.PaymentMethodResponse])
def get_payment_methods(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    methods = db.query(PaymentMethod).filter(
        PaymentMethod.tenant_id == current_user.tenant_id
    ).order_by(PaymentMethod.sequence.asc()).all()
    
    if not methods:
        m1 = PaymentMethod(name="Efectivo", type="cash", icon="💵", allows_change=True, requires_reference=False, sequence=1, tenant_id=current_user.tenant_id)
        m2 = PaymentMethod(name="Tarjeta / POS", type="card", icon="💳", allows_change=False, requires_reference=True, sequence=2, tenant_id=current_user.tenant_id)
        m3 = PaymentMethod(name="Transferencia", type="transfer", icon="📲", allows_change=False, requires_reference=True, sequence=3, tenant_id=current_user.tenant_id)
        m4 = PaymentMethod(name="Crédito (Fiado)", type="credit", icon="📝", allows_change=False, requires_reference=False, sequence=4, tenant_id=current_user.tenant_id)
        db.add_all([m1, m2, m3, m4])
        db.commit()
        methods = [m1, m2, m3, m4]
    return methods

@router.post("/payment-methods", response_model=schemas.PaymentMethodResponse, dependencies=[Depends(require_permission("can_configure_pos"))])
def create_payment_method(payload: schemas.PaymentMethodCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    new_method = PaymentMethod(**payload.model_dump(), tenant_id=current_user.tenant_id)
    db.add(new_method)
    db.commit()
    db.refresh(new_method)
    return new_method

@router.put("/payment-methods/{method_id}", response_model=schemas.PaymentMethodResponse, dependencies=[Depends(require_permission("can_configure_pos"))])
def update_payment_method(method_id: UUID, payload: schemas.PaymentMethodUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    method = db.query(PaymentMethod).filter(PaymentMethod.id == method_id, PaymentMethod.tenant_id == current_user.tenant_id).first()
    if not method: raise HTTPException(status_code=404, detail="Método no encontrado")
    
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(method, key, value)
    db.commit()
    db.refresh(method)
    return method

@router.put("/payment-methods/reorder/batch", dependencies=[Depends(require_permission("can_configure_pos"))])
def reorder_payment_methods(payload: List[schemas.PaymentMethodReorder], db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    for item in payload:
        db.query(PaymentMethod).filter(
            PaymentMethod.id == item.id, PaymentMethod.tenant_id == current_user.tenant_id
        ).update({"sequence": item.sequence})
    db.commit()
    return {"status": "success", "message": "Orden actualizado"}

@router.get("/business-types", tags=["POS Config"])
def get_business_types():
    return [
        {"id": "retail", "name": "Tienda / Kiosko", "icon": "🛍️", "description": "Ideal para ventas rápidas con lector de códigos de barras."},
        {"id": "restaurant", "name": "Restaurante / Bar", "icon": "🍽️", "description": "Gestión de mesas, comandas a cocina y cuentas divididas."},
        {"id": "pharmacy", "name": "Farmacia / Salud", "icon": "⚕️", "description": "Control estricto de lotes y fechas de vencimiento de medicamentos."},
        {"id": "services", "name": "Servicios Profesionales", "icon": "💇", "description": "Peluquerías, talleres, consultorios. Foco en agendamiento."}
    ]

@router.get("/configs", response_model=List[schemas.POSConfigResponse])
def get_pos_configs(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(POSConfig).filter(POSConfig.tenant_id == current_user.tenant_id).order_by(POSConfig.name.asc()).all()

@router.post("/configs", response_model=schemas.POSConfigResponse, status_code=201)
def create_pos_config(payload: schemas.POSConfigCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    est_code = payload.establishment_code if payload.establishment_code else "001"
    emi_code = payload.emission_point_code
    
    if not emi_code or emi_code == "001":
        cajas_count = db.query(POSConfig).filter(POSConfig.tenant_id == current_user.tenant_id).count()
        emi_code = str(cajas_count + 1).zfill(3)

    new_config = POSConfig(
        tenant_id=current_user.tenant_id, 
        name=payload.name, 
        is_restaurant=payload.is_restaurant, 
        is_active=True,
        establishment_code=est_code,
        emission_point_code=emi_code,
        current_sequence=payload.current_sequence if payload.current_sequence else 1,
        business_type=payload.business_type,
        printer_transport=payload.printer_transport
    )
    db.add(new_config)
    db.commit()
    db.refresh(new_config)
    return new_config

@router.put("/configs/{config_id}", response_model=schemas.POSConfigResponse)
def update_pos_config(config_id: UUID, payload: schemas.POSConfigUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    config = db.query(POSConfig).filter(POSConfig.id == config_id, POSConfig.tenant_id == current_user.tenant_id).first()
    if not config:
        raise HTTPException(status_code=404, detail="Configuración no encontrada.")
    for key, value in payload.model_dump().items():
        setattr(config, key, value)
    db.commit()
    db.refresh(config)
    return config


# --- WHATSAPP Y CORREO ---

@router.post("/send-receipt")
async def send_receipt(
    payload: schemas.EmailPayload, 
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    tenant = db.query(Tenant).filter(Tenant.id == current_user.tenant_id).first()
    empresa = tenant.name if tenant else payload.company_data.get('name', 'Empresa')
    ruc_empresa = tenant.ruc if tenant and tenant.ruc else "S/N"
    smtp_config = tenant.config.get("smtp_config", {}) if tenant and tenant.config else payload.smtp_config or {}

    html = f"""
    <div style="font-family: monospace; padding: 20px; border: 1px solid #ccc; max-width: 400px; margin: 0 auto;">
        <h2 style="text-align: center; color: #333;">¡Gracias por tu compra en {empresa}!</h2>
        <p style="text-align: center; color: #666;">RUC: {ruc_empresa}</p>
        <hr style="border: 1px dashed #ccc;"/>
        <p><b>Total pagado:</b> {payload.ticket_data.get('total_amount')} Gs</p>
        <p><b>Fecha:</b> {payload.ticket_data.get('created_at')}</p>
        <hr style="border: 1px dashed #ccc;"/>
        <p style="text-align: center; color: #aaa; font-size: 12px;">Powered by Rincón ERP</p>
    </div>
    """
    background_tasks.add_task(send_receipt_email_sync, payload.to_email, html, empresa, smtp_config)
    return {"status": "success", "message": "Recibo encolado para envío"}

@router.post("/send-whatsapp-receipt")
def send_whatsapp_receipt(payload: schemas.WhatsAppReceiptPayload, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    ticket = payload.ticket_data
    
    tenant = db.query(Tenant).filter(Tenant.id == current_user.tenant_id).first()
    empresa = tenant.name if tenant else 'El Rincón del Sabor'
    ruc_empresa = tenant.ruc if tenant and tenant.ruc else 'S/N' 
    
    ticket_id = ticket.get('invoice_number') or str(ticket.get('id', '000000'))[-6:].upper()
    fecha_raw = ticket.get('created_at', '2026-01-01T00:00')[:16]
    fecha = fecha_raw.replace('T', ' ')
    total = ticket.get('total_amount', 0)
    cliente = ticket.get('customer') or {}
    cliente_nombre = cliente.get('name', 'Consumidor Final')
    cliente_doc = cliente.get('document_number') or cliente.get('ruc') or 'Sin documento'
    
    mensaje = f" *FACTURA / RECIBO*\n *{empresa}*\n RUC: {ruc_empresa}\n-----------------------------------\n Nro: {ticket_id}\n Fecha: {fecha}\n-----------------------------------\n Cliente: {cliente_nombre}\n RUC/CI: {cliente_doc}\n-----------------------------------\n *DETALLE DE COMPRA*\n\n"

    lineas = ticket.get('lines') or ticket.get('items') or ticket.get('order_lines') or ticket.get('details') or []
    for item in lineas:
        nombre = item.get('name') or item.get('product_name') or item.get('product', {}).get('name', 'Producto')
        qty = item.get('qty') or item.get('quantity') or 1
        subtotal = item.get('subtotal') or item.get('price_subtotal') or item.get('total') or 0
        precio_unitario = int(subtotal / qty) if qty > 0 else 0
        p_unit_str = f"{precio_unitario:,}".replace(",", ".")
        sub_str = f"{subtotal:,}".replace(",", ".")
        mensaje += f"▪️ {nombre}\n   {qty} x {p_unit_str} Gs = *{sub_str} Gs*\n"
        if item.get('line_note') or item.get('note'):
            nota = item.get('line_note') or item.get('note')
            mensaje += f"   _{nota}_\n"

    total_str = f"{total:,}".replace(",", ".")
    mensaje += f"-----------------------------------\n *TOTAL A PAGAR: {total_str} Gs*\n-----------------------------------\n ¡Gracias por tu preferencia!"

    response = whatsapp_service.send_message(
        db=db, contact_id=payload.contact_id, phone_number=payload.phone_number, message=mensaje,
        tenant_id=current_user.tenant_id, base64_image=payload.ticket_image_base64
    )
    if response["status"] == "success":
        return {"status": "success", "message": "Recibo enviado por WhatsApp exitosamente."}
    else:
        raise HTTPException(status_code=500, detail=f"Error al enviar WhatsApp: {response.get('detail')}")    

# --- ENDPOINTS HISTORIAL DE VENTAS Y REPORTE DE AUDITORÍA ---

@router.get("/sales")
def get_sales_history(
    limit: int = 50, 
    offset: int = 0, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    query = db.query(SalesOrder).filter(SalesOrder.tenant_id == current_user.tenant_id)
    total = query.count()
    
    sales = query.options(
        joinedload(SalesOrder.items).joinedload(SalesOrderLine.product).joinedload(Product.template),
        joinedload(SalesOrder.payments).joinedload(Payment.payment_method),
        joinedload(SalesOrder.session).joinedload(POSSession.user),
        joinedload(SalesOrder.contact) # 🌟 FIX: Cargamos la entidad real del Cliente
    ).order_by(SalesOrder.created_at.desc()).offset(offset).limit(limit).all()
    
    resultado = []
    for sale in sales:
        lines_data = []
        for item in sale.items:
            prod_name = item.product.template.name if item.product and item.product.template else "Producto"
            lines_data.append({
                "product_name": prod_name, 
                "qty": float(item.qty), 
                "unit_price": float(item.unit_price), 
                "subtotal": float(item.subtotal)
            })

        payments_data = []
        for pay in sale.payments:
            meth_name = pay.payment_method.name if pay.payment_method else "Pago"
            payments_data.append({"method_name": meth_name, "amount": float(pay.amount)})

        cajero_nombre = "Administrador"
        if sale.session and sale.session.user:
            cajero_nombre = sale.session.user.full_name or "Administrador"

        # 🌟 FIX: Extraemos el cliente asignado a la venta
        c_nombre = sale.contact.name if sale.contact else "Consumidor Final"
        c_doc = (sale.contact.document_number or sale.contact.phone or "Sin documento") if sale.contact else "Sin documento"

        resultado.append({
            "id": str(sale.id), 
            "invoice_number": sale.invoice_number, 
            "created_at": sale.created_at.isoformat() if sale.created_at else None,
            "total_amount": float(sale.total_amount), 
            "sifen_cdc": sale.sifen_cdc, 
            "sifen_kude_url": sale.sifen_kude_url,
            "status": sale.status, 
            "order_type": sale.order_type,
            "cashier_name": cajero_nombre, 
            "client_name": c_nombre, 
            "client_doc": c_doc,
            "lines": lines_data, 
            "payments": payments_data 
        })
        
    return {
        "data": resultado,
        "total": total,
        "page": (offset // limit) + 1 if limit > 0 else 1,
        "has_more": (offset + limit) < total
    }

@router.get("/sales/{sale_id}")
def get_sale_detail(sale_id: UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    sale = db.query(SalesOrder).options(
        joinedload(SalesOrder.items).joinedload(SalesOrderLine.product).joinedload(Product.template),
        joinedload(SalesOrder.payments).joinedload(Payment.payment_method),
        joinedload(SalesOrder.session).joinedload(POSSession.user),
        joinedload(SalesOrder.contact) # 🌟 FIX: Cargamos el cliente real
    ).filter(
        SalesOrder.id == sale_id, 
        SalesOrder.tenant_id == current_user.tenant_id
    ).first()
    
    if not sale: 
        raise HTTPException(status_code=404, detail="Factura no encontrada.")
        
    lines_data = []
    for item in sale.items:
        prod_name = item.product.template.name if item.product and item.product.template else "Producto"
        lines_data.append({
            "product_name": prod_name, 
            "qty": float(item.qty), 
            "unit_price": float(item.unit_price), 
            "subtotal": float(item.subtotal)
        })

    payments_data = []
    for pay in sale.payments:
        meth_name = pay.payment_method.name if pay.payment_method else "Pago"
        payments_data.append({"method_name": meth_name, "amount": float(pay.amount)})

    cajero_nombre = "Administrador"
    if sale.session and sale.session.user:
        cajero_nombre = sale.session.user.full_name or "Administrador"

    c_nombre = sale.contact.name if sale.contact else "Consumidor Final"
    c_doc = (sale.contact.document_number or sale.contact.phone or "Sin documento") if sale.contact else "Sin documento"

    return {
        "id": str(sale.id), 
        "invoice_number": sale.invoice_number, 
        "created_at": sale.created_at.isoformat() if sale.created_at else None,
        "total_amount": float(sale.total_amount), 
        "sifen_cdc": sale.sifen_cdc, 
        "sifen_kude_url": sale.sifen_kude_url,
        "status": sale.status, 
        "order_type": sale.order_type,
        "cashier_name": cajero_nombre, 
        "client_name": c_nombre, 
        "client_doc": c_doc,
        "lines": lines_data, 
        "payments": payments_data
    }

@router.get("/analytics/audit")
def get_financial_audit(start_date: str, end_date: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    from datetime import datetime
    from backend.app.addons.accounting.models import Expense

    tenant_id = current_user.tenant_id
    start_dt = datetime.strptime(start_date, "%Y-%m-%d").date()
    end_dt = datetime.strptime(end_date, "%Y-%m-%d").date()
    
    valid_statuses = ["paid", "pending_payment"] # 🌟 FIX: Incluye fiados en las ganancias

    ventas_periodo = db.query(SalesOrder).filter(
        SalesOrder.tenant_id == tenant_id, SalesOrder.status.in_(valid_statuses),
        cast(SalesOrder.created_at, Date) >= start_dt, cast(SalesOrder.created_at, Date) <= end_dt
    )

    ingresos_brutos = ventas_periodo.with_entities(func.sum(SalesOrder.total_amount)).scalar() or 0.0

    costo_mercaderia = db.query(func.sum(SalesOrderLine.qty * Product.cost)).join(SalesOrder, SalesOrder.id == SalesOrderLine.order_id)\
        .join(Product, Product.id == SalesOrderLine.product_id)\
        .filter(SalesOrder.tenant_id == tenant_id, SalesOrder.status.in_(valid_statuses), cast(SalesOrder.created_at, Date) >= start_dt, cast(SalesOrder.created_at, Date) <= end_dt)\
        .scalar() or 0.0

    gastos_query = db.query(func.sum(Expense.amount)).filter(
        Expense.tenant_id == tenant_id,
        cast(Expense.date, Date) >= start_dt,
        cast(Expense.date, Date) <= end_dt
    ).scalar() or 0.0
    gastos_operativos = float(gastos_query)

    ganancia_neta = float(ingresos_brutos) - float(costo_mercaderia) - gastos_operativos
    margen = (ganancia_neta / float(ingresos_brutos)) * 100 if float(ingresos_brutos) > 0 else 0.0

    pagos = db.query(PaymentMethod.name, func.sum(Payment.amount).label("total"))\
        .join(Payment, Payment.payment_method_id == PaymentMethod.id)\
        .join(SalesOrder, SalesOrder.id == Payment.order_id)\
        .filter(SalesOrder.tenant_id == tenant_id, SalesOrder.status.in_(valid_statuses), cast(SalesOrder.created_at, Date) >= start_dt, cast(SalesOrder.created_at, Date) <= end_dt)\
        .group_by(PaymentMethod.name).all()

    desglose = {pago.name: float(pago.total) for pago in pagos}

    from datetime import datetime as dt
    return {
        "period": {"start": start_date, "end": end_date}, 
        "ingresos_brutos": float(ingresos_brutos), 
        "costo_mercaderia": float(costo_mercaderia),
        "gastos_operativos": gastos_operativos, 
        "ganancia_neta": float(ganancia_neta), 
        "margen_rentabilidad": float(margen),
        "desglose": desglose, 
        "generated_at": dt.now().strftime("%d/%m/%Y %H:%M")
    }