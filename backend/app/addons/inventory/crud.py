# ==============================================================================
# MÓDULO: INVENTORY
# ARCHIVO: crud.py
# ==============================================================================

from sqlalchemy.orm import Session
from sqlalchemy.orm import joinedload
from fastapi import HTTPException, BackgroundTasks
from uuid import UUID
from .models import Category, ProductTemplate, Product, StockMove, PurchaseOrderDraft, Tax, ProductAttributeValue, StockMoveType
from .schemas import CategoryCreate, ProductTemplateCreate, ProductVariantCreate, StockMoveCreate, TaxCreate

def create_tax(db: Session, tax: TaxCreate, tenant_id: UUID):
    db_tax = Tax(**tax.model_dump(), tenant_id=tenant_id)
    db.add(db_tax)
    db.commit()
    db.refresh(db_tax)
    return db_tax

def create_category(db: Session, category: CategoryCreate, tenant_id: UUID):
    db_category = Category(**category.model_dump(), tenant_id=tenant_id)
    db.add(db_category)
    db.commit()
    db.refresh(db_category)
    return db_category

def create_simple_product(db: Session, template_data: ProductTemplateCreate, tenant_id: UUID):
    db_template = ProductTemplate(**template_data.model_dump(), tenant_id=tenant_id)
    db.add(db_template)
    db.flush()
    db_variant = Product(tenant_id=tenant_id, template_id=db_template.id, extra_price=0.0)
    db.add(db_variant)
    db.commit()
    db.refresh(db_variant)
    return db_variant

def create_variant(db: Session, variant: ProductVariantCreate, tenant_id: UUID):
    variant_data = variant.model_dump(exclude={"attribute_value_ids"})
    db_variant = Product(**variant_data, tenant_id=tenant_id)
    if variant.attribute_value_ids:
        attrs = db.query(ProductAttributeValue).filter(ProductAttributeValue.id.in_(variant.attribute_value_ids)).all()
        db_variant.attribute_values.extend(attrs)
    db.add(db_variant)
    db.commit()
    db.refresh(db_variant)
    return db_variant

def update_variant(db: Session, variant_id: UUID, variant_update: ProductVariantCreate, tenant_id: UUID):
    db_variant = db.query(Product).filter(Product.id == variant_id, Product.tenant_id == tenant_id).first()
    if not db_variant: return None
    db_variant.sku = variant_update.sku
    db_variant.barcode = variant_update.barcode
    db_variant.extra_price = variant_update.extra_price
    db_variant.cost = variant_update.cost
    db_variant.min_stock_alert = variant_update.min_stock_alert
    db_variant.ideal_stock = variant_update.ideal_stock
    db_variant.is_pack = variant_update.is_pack
    db_variant.pack_size = variant_update.pack_size
    db_variant.parent_product_id = variant_update.parent_product_id
    db.commit()
    db.refresh(db_variant)
    return db_variant



from sqlalchemy.orm import joinedload

def get_variants_for_pos(db: Session, tenant_id: UUID):
    # 🌟 FIX TIER 3 (N+1 Query): Hacemos 1 sola consulta a la BD trayendo las relaciones ya armadas
    variants = db.query(Product).options(
        joinedload(Product.template).joinedload(ProductTemplate.category)
    ).filter(
        Product.tenant_id == tenant_id,
        Product.is_active == True
    ).all()
    
    for v in variants:
        # Ya no hacemos un db.query() dentro del loop. Leemos la data en memoria al instante.
        if v.template and v.template.category:
            v.category_name = v.template.category.name
        else:
            v.category_name = "General"
            
    return variants


def send_restock_alert_task(product_name: str, quantity_needed: float):
    import time
    time.sleep(2) 
    print(f"\n⚠️ [ALERTA] 📦 Variante '{product_name}' bajo stock. Borrador por {quantity_needed} uds.\n")

def create_stock_move(db: Session, move: StockMoveCreate, tenant_id: UUID, background_tasks: BackgroundTasks = None):
    # 🌟 MEJORA FASE 2.3: with_for_update() para bloquear la fila durante la lectura-modificación
    product = db.query(Product).filter(
        Product.id == move.product_id, 
        Product.tenant_id == tenant_id, 
        Product.is_active == True
    ).with_for_update().first()
    
    if not product: raise HTTPException(status_code=404, detail="Variante de producto no encontrada")

    if move.type == StockMoveType.IN and move.unit_cost and move.unit_cost > 0:
        actual_value = product.stock_quantity * product.cost
        new_purchase_value = move.quantity * move.unit_cost
        total_quantity = product.stock_quantity + move.quantity
        if total_quantity > 0:
            product.cost = (actual_value + new_purchase_value) / total_quantity

    stock_change = move.quantity if move.type == StockMoveType.IN else -move.quantity
    new_stock = product.stock_quantity + stock_change
    
    if move.type in [StockMoveType.OUT, StockMoveType.WASTE] and new_stock < 0 and not product.is_pack:
        while new_stock < 0:
            pack = db.query(Product).filter(
                Product.parent_product_id == product.id,
                Product.is_pack == True,
                Product.stock_quantity >= 1,
                Product.tenant_id == tenant_id 
            ).with_for_update().first()
        
            if not pack:
                break

            pack.stock_quantity -= 1
            db.add(pack)
            product.stock_quantity += pack.pack_size
            new_stock = product.stock_quantity + stock_change
            print(f"📦 [AUTO-DESGLOSE] Se abrió 1 Pack de '{pack.template.name}' aportando {pack.pack_size} unidades al stock individual.")

    if move.type in [StockMoveType.OUT, StockMoveType.WASTE] and new_stock < 0:
        print(f"⚠️ ALERTA CONTABLE: El stock de '{product.template.name}' quedó en negativo ({new_stock}).")

    db_move = StockMove(**move.model_dump(), tenant_id=tenant_id)
    db.add(db_move)

    product.stock_quantity = float(new_stock)
    db.add(product)

    min_stock = product.min_stock_alert or 0
    ideal_stock = product.ideal_stock 
    
    if move.type in [StockMoveType.OUT, StockMoveType.WASTE] and new_stock <= min_stock and min_stock > 0:
        existing_draft = db.query(PurchaseOrderDraft).filter(PurchaseOrderDraft.product_id == product.id, PurchaseOrderDraft.status == "draft").first()
        if not existing_draft:
            qty_to_order = (ideal_stock - new_stock) if ideal_stock and ideal_stock > new_stock else ((min_stock * 2) - new_stock)
            if qty_to_order > 0:
                db.add(PurchaseOrderDraft(tenant_id=tenant_id, product_id=product.id, suggested_quantity=qty_to_order))
                if background_tasks: background_tasks.add_task(send_restock_alert_task, product.template.name, qty_to_order)
    
    return db_move

def get_stock_history(db: Session, product_id: UUID, tenant_id: UUID):
    """Obtiene el Kardex completo de un producto específico"""
    from .models import StockMove
    return db.query(StockMove).filter(
        StockMove.product_id == product_id,
        StockMove.tenant_id == tenant_id
    ).order_by(StockMove.created_at.desc()).all()

def bulk_import_products(db: Session, items: list, tenant_id: UUID):
    """Procesa una lista de productos. Ignora duplicados o actualiza stock."""
    from .models import Category, Tax, ProductTemplate, Product, StockMove, StockMoveType
    
    # Tomamos una categoría e impuesto por defecto para no romper el modelo
    default_cat = db.query(Category).filter(Category.tenant_id == tenant_id).first()
    default_tax = db.query(Tax).filter(Tax.tenant_id == tenant_id).first()
    
    if not default_cat or not default_tax:
        raise HTTPException(status_code=400, detail="Debes crear al menos una categoría y un impuesto antes de importar.")

    resultados = {"success": 0, "errors": []}
    
    for idx, item in enumerate(items):
        try:
            # Buscar si ya existe por código de barras
            existing = db.query(Product).filter(Product.barcode == item.barcode, Product.tenant_id == tenant_id).first() if item.barcode else None
            
            if existing:
                # Si existe, actualizamos precio y agregamos stock si viene en el Excel
                existing.cost = item.cost
                if existing.template:
                    existing.template.base_price = item.price
                
                if item.stock > 0:
                    move = StockMove(tenant_id=tenant_id, product_id=existing.id, quantity=item.stock, type=StockMoveType.ADJUST, description="Importación Masiva (Ajuste)", reference_document="BULK_IMPORT")
                    db.add(move)
                    existing.stock_quantity += item.stock
                    
                resultados["success"] += 1
            else:
                # Crear nuevo producto
                tmpl = ProductTemplate(tenant_id=tenant_id, name=item.name, base_price=item.price, category_id=default_cat.id, tax_id=default_tax.id)
                db.add(tmpl)
                db.flush()
                
                var = Product(tenant_id=tenant_id, template_id=tmpl.id, barcode=item.barcode, sku=item.sku, cost=item.cost, stock_quantity=item.stock)
                db.add(var)
                db.flush()
                
                if item.stock > 0:
                    move = StockMove(tenant_id=tenant_id, product_id=var.id, quantity=item.stock, type=StockMoveType.IN, description="Importación Masiva (Inicial)", reference_document="BULK_IMPORT")
                    db.add(move)
                    
                resultados["success"] += 1
                
        except Exception as e:
            db.rollback()
            resultados["errors"].append({"fila": idx + 1, "producto": item.name, "error": str(e)})
            continue 

    db.commit()
    return resultados
