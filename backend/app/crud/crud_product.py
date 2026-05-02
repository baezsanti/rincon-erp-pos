from sqlalchemy.orm import Session
from backend.app.models.products import Product
from backend.app.schemas.product import ProductCreate
from uuid import UUID

def create_product(db: Session, product: ProductCreate, tenant_id: str):
    # Usamos model_dump pero aseguramos el tenant_id
    db_product = Product(
        **product.model_dump(), 
        tenant_id=tenant_id
    )
    db.add(db_product)
    db.commit()
    db.refresh(db_product)
    return db_product

def get_products(db: Session, tenant_id: str, skip: int = 0, limit: int = 100):
    return db.query(Product).filter(Product.tenant_id == tenant_id).offset(skip).limit(limit).all()

def get_product(db: Session, product_id: UUID, tenant_id: str):
    return db.query(Product).filter(
        Product.id == product_id, 
        Product.tenant_id == tenant_id
    ).first()

def update_product(db: Session, product_id: UUID, product_update: ProductCreate, tenant_id: str):
    db_product = get_product(db, product_id, tenant_id)
    if db_product:
        update_data = product_update.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(db_product, key, value)
        db.commit()
        db.refresh(db_product)
    return db_product