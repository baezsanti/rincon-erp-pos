from sqlalchemy.orm import Session
from fastapi import HTTPException
from uuid import uuid4
from backend.app.models.sales import Sale, SaleItem
from backend.app.schemas.sales import SaleCreate
from backend.app.crud import crud_stock
from backend.app.schemas.stock import StockMoveCreate

def create_sale(db: Session, sale_data: SaleCreate, tenant_id: str):
    db_sale = Sale(
        invoice_number=f"FAC-{uuid4().hex[:8].upper()}",
        client_name=sale_data.client_name,
        tenant_id=tenant_id,
        total=0.0
    )
    db.add(db_sale)
    db.flush() 

    total_venta = 0.0

    try:
        for item in sale_data.items:
            # Descontar stock
            move_data = StockMoveCreate(
                product_id=item.product_id,
                quantity=-item.quantity,
                type="salida",
                description=f"Venta {db_sale.invoice_number}"
            )
            crud_stock.create_stock_move(db=db, move=move_data, tenant_id=tenant_id)

            # Cálculo de subtotal en float
            subtotal = float(item.quantity * item.unit_price)
            total_venta += subtotal

            db_item = SaleItem(
                sale_id=db_sale.id,
                product_id=item.product_id,
                quantity=item.quantity,
                unit_price=item.unit_price,
                subtotal=subtotal,
                tenant_id=tenant_id
            )
            db.add(db_item)

        db_sale.total = total_venta
        db.commit()
        db.refresh(db_sale)
        return db_sale

    except Exception as e:
        db.rollback()
        raise e