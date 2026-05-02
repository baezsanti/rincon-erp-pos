from sqlalchemy.orm import Session
from backend.app.models.inventory import Category
from backend.app.schemas.category import CategoryCreate
from backend.app.models.tenants import Tenant
from uuid import UUID

def create_category(db: Session, category: CategoryCreate, tenant_id: str):
    db_category = Category(
        name=category.name,
        description=category.description,
        tenant_id=tenant_id
    )
    db.add(db_category)
    db.commit()
    db.refresh(db_category)
    return db_category

def get_categories(db: Session, tenant_id: str, skip: int = 0, limit: int = 100):
    return db.query(Category).filter(
        Category.tenant_id == tenant_id
    ).order_by(Category.name).offset(skip).limit(limit).all()

def delete_category(db: Session, category_id: UUID, tenant_id: str):
    db_category = db.query(Category).filter(
        Category.id == category_id, 
        Category.tenant_id == tenant_id
    ).first()
    
    if db_category:
        db.delete(db_category)
        db.commit()
        return True
    return False