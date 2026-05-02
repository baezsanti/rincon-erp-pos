from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID

from backend.app.api import deps
from backend.app.db.session import get_db
from backend.app.models.users import User
from backend.app.schemas.category import CategoryCreate, CategoryResponse
from backend.app.crud import crud_category

router = APIRouter()

@router.post("/", response_model=CategoryResponse)
def create_category(
    category: CategoryCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """Crea una categoría vinculada automáticamente al tenant del usuario."""
    return crud_category.create_category(
        db=db, 
        category=category, 
        tenant_id=current_user.tenant_id
    )

@router.get("/", response_model=List[CategoryResponse])
def read_categories(
    skip: int = 0, 
    limit: int = 100, 
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """Lista las categorías permitidas para la sucursal del usuario."""
    return crud_category.get_categories(
        db=db, 
        tenant_id=current_user.tenant_id, 
        skip=skip, 
        limit=limit
    )

@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
    category_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """Elimina una categoría validando la pertenencia al tenant."""
    success = crud_category.delete_category(
        db=db, 
        category_id=category_id, 
        tenant_id=current_user.tenant_id
    )
    
    if not success:
        raise HTTPException(
            status_code=404, 
            detail="Categoría no encontrada o no tienes permisos para eliminarla"
        )
    
    return None