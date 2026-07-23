# ==============================================================================
# MÓDULO: INVENTORY
# ARCHIVO: router.py
# DESCRIPCIÓN: Endpoints de Catálogo y Kardex listos para el Frontend.
# ==============================================================================

from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID

from backend.app.db.session import get_db
from backend.app.addons.base.models import User
from backend.app.core.deps import get_current_user 
from backend.app.addons.inventory.models import ProductBundleLine

from backend.app.addons.inventory.models import Product, StockMove, StockMoveType, Category, Tax, ProductTemplate
from . import crud, schemas
from .schemas import StockAdjustmentCreate, ProductVariantResponse

router = APIRouter()

# --- TAXES ---
@router.post("/taxes/", response_model=schemas.TaxResponse)
def create_tax(tax: schemas.TaxCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return crud.create_tax(db=db, tax=tax, tenant_id=current_user.tenant_id)

# --- CATEGORÍAS ---
@router.post("/categories/", response_model=schemas.CategoryResponse)
def create_category(category: schemas.CategoryCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return crud.create_category(db=db, category=category, tenant_id=current_user.tenant_id)

# --- PRODUCTOS (Simple / Templates) ---
@router.post("/products/simple/", response_model=schemas.ProductVariantResponse)
def create_simple_product(template: schemas.ProductTemplateCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return crud.create_simple_product(db=db, template_data=template, tenant_id=current_user.tenant_id)

@router.post("/products/variants/", response_model=schemas.ProductVariantResponse)
def add_variant_to_template(variant: schemas.ProductVariantCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return crud.create_variant(db=db, variant=variant, tenant_id=current_user.tenant_id)

@router.put("/products/variants/{variant_id}", response_model=schemas.ProductVariantResponse)
def update_variant(variant_id: UUID, variant_update: schemas.ProductVariantCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    updated_variant = crud.update_variant(db=db, variant_id=variant_id, variant_update=variant_update, tenant_id=current_user.tenant_id)
    if not updated_variant:
        raise HTTPException(status_code=404, detail="Variante no encontrada")
    return updated_variant

# --- SYNC POS ---
@router.get("/products/sync", response_model=List[schemas.ProductVariantResponse])
def sync_products_pos(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    products = crud.get_variants_for_pos(db=db, tenant_id=current_user.tenant_id)
    return products if products else []

# --- STOCK ---
@router.post("/stock/", status_code=201)
def create_stock_movement(move: schemas.StockMoveCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    db_move = crud.create_stock_move(db=db, move=move, tenant_id=current_user.tenant_id, background_tasks=background_tasks)
    try:
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
    return {"message": "Movimiento registrado con éxito", "quantity_moved": move.quantity}

@router.post("/adjust", status_code=200)
def adjust_stock(payload: StockAdjustmentCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    product = db.query(Product).filter(Product.id == payload.product_id, Product.tenant_id == current_user.tenant_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="La variante de producto seleccionada no existe en este local.")

    nuevo_movimiento = StockMove(
        tenant_id=current_user.tenant_id, product_id=product.id, quantity=payload.real_quantity,
        type=StockMoveType.ADJUST, description=payload.note, reference_document="AJUSTE_MANUAL"
    )
    db.add(nuevo_movimiento)
    product.stock_quantity = float(payload.real_quantity)
    db.add(product)
    db.commit()
    db.refresh(product)
    return {"status": "success", "message": f"Stock ajustado con éxito.", "new_stock": product.stock_quantity}

# --- GETTERS ---
@router.get("/categories/", response_model=List[schemas.CategoryResponse])
def get_categories(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Category).filter(Category.tenant_id == current_user.tenant_id).all()

@router.get("/taxes/", response_model=List[schemas.TaxResponse])
def get_taxes(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Tax).filter(Tax.tenant_id == current_user.tenant_id).all()

@router.get("/products/simple/", response_model=List[schemas.ProductTemplateResponse])
def get_product_templates(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(ProductTemplate).filter(ProductTemplate.tenant_id == current_user.tenant_id).all()

@router.post("/bundles/", response_model=schemas.ProductBundleLineResponse)
def add_bundle_line(
    payload: schemas.ProductBundleLineCreate, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    line = ProductBundleLine(
        **payload.model_dump(), 
        tenant_id=current_user.tenant_id
    )
    db.add(line)
    db.commit()
    db.refresh(line)
    return line

@router.get("/bundles/{parent_id}", response_model=List[schemas.ProductBundleLineResponse])
def get_bundle_lines(
    parent_id: UUID, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    return db.query(ProductBundleLine).filter(
        ProductBundleLine.parent_product_id == parent_id,
        ProductBundleLine.tenant_id == current_user.tenant_id
    ).all()

@router.delete("/bundles/{bundle_id}", status_code=204)
def remove_bundle_line(
    bundle_id: UUID, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    line = db.query(ProductBundleLine).filter(
        ProductBundleLine.id == bundle_id,
        ProductBundleLine.tenant_id == current_user.tenant_id
    ).first()
    
    if not line:
        raise HTTPException(status_code=404, detail="Línea de combo no encontrada")
        
    db.delete(line)
    db.commit()
    return


from backend.app.addons.inventory.models import PriceList, PriceListRule
from backend.app.core.deps import require_permission

# 🌟 FIX FASE 8: Prevención de Tenant Leaks en las reglas de Listas de Precios
@router.post("/price-lists/", response_model=schemas.PriceListResponse, dependencies=[Depends(require_permission("can_manage_inventory"))])
def create_price_list(
    payload: schemas.PriceListCreate, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    db_pl = PriceList(
        name=payload.name, 
        is_active=payload.is_active, 
        tenant_id=current_user.tenant_id
    )
    db.add(db_pl)
    db.flush() 
    
    for rule in payload.rules:
        # Blindaje: Verificar que el producto de la regla pertenece a esta empresa
        if rule.product_id:
            prod = db.query(Product).filter(Product.id == rule.product_id, Product.tenant_id == current_user.tenant_id).first()
            if not prod: raise HTTPException(status_code=400, detail="El producto de la regla no existe o no te pertenece.")
        
        # Blindaje: Verificar que la categoría de la regla pertenece a esta empresa
        if rule.category_id:
            cat = db.query(Category).filter(Category.id == rule.category_id, Category.tenant_id == current_user.tenant_id).first()
            if not cat: raise HTTPException(status_code=400, detail="La categoría de la regla no existe o no te pertenece.")
            
        db_rule = PriceListRule(**rule.model_dump(), pricelist_id=db_pl.id)
        db.add(db_rule)
        
    db.commit()
    db.refresh(db_pl)
    return db_pl

@router.get("/price-lists/", response_model=List[schemas.PriceListResponse])
def get_price_lists(
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    from sqlalchemy.orm import selectinload
    return db.query(PriceList).options(
        selectinload(PriceList.rules)
    ).filter(
        PriceList.tenant_id == current_user.tenant_id
    ).all()

@router.delete("/price-lists/{pricelist_id}", status_code=204, dependencies=[Depends(require_permission("can_manage_inventory"))])
def delete_price_list(
    pricelist_id: UUID, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    pricelist = db.query(PriceList).filter(
        PriceList.id == pricelist_id,
        PriceList.tenant_id == current_user.tenant_id
    ).first()
    
    if not pricelist:
        raise HTTPException(status_code=404, detail="Lista de precios no encontrada")
        
    db.delete(pricelist)
    db.commit()
    return
# Añadir al final de router.py
@router.get("/stock/history/{product_id}", response_model=List[schemas.StockMoveResponse], dependencies=[Depends(require_permission("can_manage_inventory"))])
def get_product_kardex(product_id: UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return crud.get_stock_history(db, product_id, current_user.tenant_id)

@router.post("/products/bulk-import", dependencies=[Depends(require_permission("can_manage_inventory"))])
def bulk_import(payload: schemas.BulkImportRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return crud.bulk_import_products(db, payload.items, current_user.tenant_id)