# ==============================================================================
# MÓDULO: PURCHASES
# ARCHIVO: services.py
# DESCRIPCIÓN: Reglas de negocio para el flujo de Compras.
# ==============================================================================

from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from uuid import uuid4
from .models import PurchaseOrder, PurchaseOrderLine, POStatus
from backend.app.addons.inventory.models import StockMoveType
from backend.app.addons.inventory.schemas import StockMoveCreate
from backend.app.addons.inventory.crud import create_stock_move

class PurchaseService:
    @staticmethod
    def create_po(db: Session, data, tenant_id: str):
        """Crea una orden en estado Borrador. No toca stock ni contabilidad aún."""
        order_number = f"PO-{uuid4().hex[:8].upper()}"
        total = sum(line.qty * line.unit_price for line in data.lines)
        
        po = PurchaseOrder(
            tenant_id=tenant_id,
            supplier_id=data.supplier_id,
            order_number=order_number,
            total_amount=total,
            notes=data.notes,
            status=POStatus.draft
        )
        db.add(po)
        db.flush()

        for line in data.lines:
            po_line = PurchaseOrderLine(
                tenant_id=tenant_id,
                order_id=po.id,
                product_id=line.product_id,
                qty=line.qty,
                unit_price=line.unit_price,
                subtotal=line.qty * line.unit_price
            )
            db.add(po_line)
            
        db.commit()
        db.refresh(po)
        return po

    @staticmethod
    def approve_po(db: Session, po_id: str, tenant_id: str):
        """Aprueba la orden. Indica que el presupuesto fue aceptado."""
        po = db.query(PurchaseOrder).filter(
            PurchaseOrder.id == po_id, PurchaseOrder.tenant_id == tenant_id
        ).with_for_update().first()
        
        if not po: 
            raise HTTPException(status_code=404, detail="Orden de compra no encontrada")
        if po.status != POStatus.draft: 
            raise HTTPException(status_code=400, detail="Solo las órdenes en borrador se pueden aprobar")
            
        po.status = POStatus.approved
        db.commit()
        db.refresh(po)
        return po

    @staticmethod
    def receive_po(db: Session, po_id: str, tenant_id: str):
        """Recepción en Bodega. Modifica el Stock y recalcula Costos Promedio."""
        po = db.query(PurchaseOrder).filter(
            PurchaseOrder.id == po_id, PurchaseOrder.tenant_id == tenant_id
        ).with_for_update().first()
        
        if not po: 
            raise HTTPException(status_code=404, detail="Orden de compra no encontrada")
        if po.status != POStatus.approved: 
            raise HTTPException(status_code=400, detail="Debes aprobar la orden antes de poder recibirla")

        # Llamamos al motor de inventario por cada línea
        for line in po.lines:
            move_data = StockMoveCreate(
                product_id=line.product_id,
                quantity=line.qty,
                type=StockMoveType.IN, # Ingreso de mercadería
                unit_cost=line.unit_price, # El motor recalculará el costo automáticamente
                description=f"Recepción de Proveedor - {po.order_number}"
            )
            # Reutilizamos la función mágica que ya hicimos en la Fase 2
            create_stock_move(db=db, move=move_data, tenant_id=tenant_id)
        
        po.status = POStatus.received
        db.commit()
        db.refresh(po)
        return po
    
    @staticmethod
    def cancel_po(db: Session, po_id: str, tenant_id: str):
        """Anula una orden de compra siempre y cuando no se haya recibido la mercadería."""
        po = db.query(PurchaseOrder).filter(
            PurchaseOrder.id == po_id, PurchaseOrder.tenant_id == tenant_id
        ).with_for_update().first()
        
        if not po: raise HTTPException(status_code=404, detail="Orden no encontrada")
        if po.status == POStatus.received: raise HTTPException(status_code=400, detail="No se puede anular una orden cuya mercadería ya ingresó al stock.")
        
        po.status = POStatus.cancelled
        db.commit()
        db.refresh(po)
        return po