# ==============================================================================
# MÓDULO: PARTNERS (CRM)
# ARCHIVO: crud.py
# ==============================================================================

from sqlalchemy.orm import Session
from uuid import UUID
from .models import Contact, WhatsAppLog
from .schemas import ContactCreate

def create_contact(db: Session, contact: ContactCreate, tenant_id: UUID):
    db_contact = Contact(**contact.model_dump(), tenant_id=tenant_id)
    db.add(db_contact)
    db.commit()
    db.refresh(db_contact)
    return db_contact

def get_contacts(db: Session, tenant_id: UUID):
    return db.query(Contact).filter(Contact.tenant_id == tenant_id).all()

def update_store_credit(db: Session, contact_id: UUID, amount_to_add: float, tenant_id: UUID):
    """Permite sumar o restar saldo a favor al cliente de forma segura."""
    contact = db.query(Contact).filter(Contact.id == contact_id, Contact.tenant_id == tenant_id).first()
    if contact:
        contact.store_credit_balance += amount_to_add
        db.commit()
        db.refresh(contact)
    return contact

def create_whatsapp_log(db: Session, tenant_id: UUID, contact_id: UUID, direction: str, message_body: str):
    """Registra el mensaje en la base de datos tras enviarlo por la API de Meta."""
    log = WhatsAppLog(
        tenant_id=tenant_id,
        contact_id=contact_id,
        direction=direction,
        message_body=message_body
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log