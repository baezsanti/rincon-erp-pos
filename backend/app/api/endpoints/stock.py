from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.api import deps
from backend.app.db.session import get_db
from backend.app.models.users import User
from backend.app.schemas.stock import StockMoveCreate
from backend.app.crud import crud_stock

router = APIRouter()

@router.post("/", status_code=201)
def create_stock_movement(
    move: StockMoveCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """
    Registra un movimiento de stock (entrada, salida, ajuste)
    validando que el producto pertenezca al mismo tenant que el usuario.
    """
    # Ejecutamos la lógica que registra el movimiento y actualiza el producto
    db_move = crud_stock.create_stock_move(
        db=db, 
        move=move, 
        tenant_id=current_user.tenant_id
    )
    
    if not db_move:
        raise HTTPException(
            status_code=404, 
            detail="No se pudo registrar el movimiento. Verifica que el producto pertenezca a tu sucursal."
        )
    
    return {
        "message": "Movimiento registrado con éxito", 
        "new_quantity": move.quantity
    }