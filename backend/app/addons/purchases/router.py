# ==============================================================================
# MÓDULO: PURCHASES
# ARCHIVO: router.py
# ==============================================================================

from fastapi import APIRouter, Depends
from typing import List # 🌟 FIX: Necesario para el List[POResponse]
from sqlalchemy.orm import Session, joinedload
from backend.app.db.session import get_db
from backend.app.core.deps import get_current_user, require_permission
from .schemas import POCreate, POResponse
from .services import PurchaseService
from .models import PurchaseOrder

router = APIRouter()

@router.post("/", response_model=POResponse, dependencies=[Depends(require_permission("can_manage_purchases"))])
def create_purchase_order(payload: POCreate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    return PurchaseService.create_po(db, payload, current_user.tenant_id)

@router.post("/{po_id}/approve", response_model=POResponse, dependencies=[Depends(require_permission("can_manage_purchases"))])
def approve_purchase_order(po_id: str, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    return PurchaseService.approve_po(db, po_id, current_user.tenant_id)

@router.post("/{po_id}/cancel", response_model=POResponse, dependencies=[Depends(require_permission("can_manage_purchases"))])
def cancel_purchase_order(po_id: str, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    return PurchaseService.cancel_po(db, po_id, current_user.tenant_id)

@router.post("/{po_id}/receive", response_model=POResponse, dependencies=[Depends(require_permission("can_manage_purchases"))])
def receive_purchase_order(po_id: str, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    return PurchaseService.receive_po(db, po_id, current_user.tenant_id)

# 🌟 FIX DEFINITIVO: Usamos response_model=List[POResponse] para no perder datos
@router.get("/", response_model=List[POResponse], dependencies=[Depends(require_permission("can_manage_purchases"))])
def list_purchases(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    # joinedload evita el problema de N+1 Queries al cargar la lista
    pos = db.query(PurchaseOrder).options(
        joinedload(PurchaseOrder.lines)
    ).filter(PurchaseOrder.tenant_id == current_user.tenant_id).order_by(PurchaseOrder.created_at.desc()).all()
    
    # Al devolver 'pos' directamente, Pydantic empaqueta todo (incluyendo las 'lines')
    return pos
