from sqlalchemy.orm import Session
from fastapi import HTTPException
from backend.app.models.inventory import StockMove
from backend.app.models.products import Product
from backend.app.schemas.stock import StockMoveCreate

def create_stock_move(db: Session, move: StockMoveCreate, tenant_id: str):
    product = db.query(Product).filter(
        Product.id == move.product_id, 
        Product.tenant_id == tenant_id
    ).first()
    
    if not product:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")

    # 1. Lógica del Costo Promedio Ponderado (CPP)
    # Solo se recalcula en ENTRADAS (compras)
    if move.type == "entrada" and move.unit_cost and move.unit_cost > 0:
        actual_value = product.stock_quantity * product.cost
        new_purchase_value = move.quantity * move.unit_cost
        total_quantity = product.stock_quantity + move.quantity
        
        if total_quantity > 0:
            product.cost = (actual_value + new_purchase_value) / total_quantity

    # 2. Validación de Stock Negativo
    new_stock = product.stock_quantity + move.quantity
    if move.type == "salida" and new_stock < 0:
        raise HTTPException(
            status_code=400, 
            detail=f"Stock insuficiente. Disponible: {product.stock_quantity}"
        )

    # 3. Registro del Movimiento
    db_move = StockMove(
        **move.model_dump(),
        tenant_id=tenant_id
    )
    db.add(db_move)
    
    # 4. Actualización de Stock (Usamos Float como en la DB)
    product.stock_quantity = float(new_stock)
        
    db.commit()
    db.refresh(db_move)
    return db_move