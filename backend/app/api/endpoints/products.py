from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID

from backend.app.api import deps # Importamos tus nuevas dependencias
from backend.app.db.session import get_db
from backend.app.schemas.product import ProductCreate, ProductResponse
from backend.app.crud import crud_product
from backend.app.models.users import User # Importamos el modelo User

router = APIRouter()

@router.post("/", response_model=ProductResponse)
def create_product(
    product: ProductCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_user) # Extraemos el usuario del token
):
    # Usamos el tenant_id que viene "atado" al usuario logueado
    return crud_product.create_product(db=db, product=product, tenant_id=current_user.tenant_id)

@router.get("/", response_model=List[ProductResponse])
def read_products(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    # El usuario solo ve lo que le pertenece a su sucursal
    return crud_product.get_products(db=db, tenant_id=current_user.tenant_id)

@router.get("/{product_id}", response_model=ProductResponse)
def read_product(
    product_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    product = crud_product.get_product(db, product_id=product_id, tenant_id=current_user.tenant_id)
    if not product:
        raise HTTPException(status_code=404, detail="Producto no encontrado en tu sucursal")
    return product

@router.put("/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: UUID, 
    product_in: ProductCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    # Verificamos que el producto a actualizar pertenezca al mismo tenant
    return crud_product.update_product(
        db, 
        product_id=product_id, 
        product_update=product_in, 
        tenant_id=current_user.tenant_id
    )

@router.delete("/{product_id}", status_code=204)
def delete_product(
    product_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    success = crud_product.delete_product(db, product_id, current_user.tenant_id)
    if not success:
        raise HTTPException(status_code=404, detail="Producto no encontrado o no pertenece a tu sucursal")
    return None