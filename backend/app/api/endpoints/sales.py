from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.app.db.session import get_db
from backend.app.schemas.sales import SaleCreate
from backend.app.crud import crud_sale
from backend.app.api import deps  # Importamos el guardia de seguridad
from backend.app.models.users import User  # Importamos el modelo de usuario

router = APIRouter()

@router.post("/", status_code=201)
def process_sale(
    sale_in: SaleCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_user) # Extraemos al usuario del token JWT
):
    """
    Procesa una venta vinculándola automáticamente a la sucursal 
    y al usuario que tiene la sesión activa.
    """
    # Ahora el tenant_id es inviolable porque viene del token firmado
    return crud_sale.create_sale(
        db=db, 
        sale_data=sale_in, 
        tenant_id=current_user.tenant_id
    )