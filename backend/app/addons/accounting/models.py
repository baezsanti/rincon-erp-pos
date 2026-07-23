# ==============================================================================
# MÓDULO: CONTABILIDAD CORPORATIVA (ESTILO ODOO)
# ARCHIVO: models.py
# DESCRIPCIÓN: Modelos maestros de Plan de Cuentas, Diarios, Asientos y Apuntes.
# ==============================================================================

import enum
import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Numeric, DateTime, ForeignKey, Boolean, Enum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from backend.app.db.session import AuditModel

class AccountType(str, enum.Enum):
    asset = "asset"          
    liability = "liability"  
    equity = "equity"        
    income = "income"        
    expense = "expense"      

class JournalType(str, enum.Enum):
    sale = "sale"            
    purchase = "purchase"    
    cash = "cash"            
    bank = "bank"            
    general = "general"      

class MoveState(str, enum.Enum):
    draft = "draft"          
    posted = "posted"        
    cancelled = "cancelled"  

class AccountAccount(AuditModel):
    __tablename__ = "account_accounts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    code = Column(String(20), nullable=False, index=True) 
    name = Column(String(100), nullable=False)              
    type = Column(Enum(AccountType), nullable=False)
    reconcile = Column(Boolean, default=False)             
    is_active = Column(Boolean, default=True)

    lines = relationship("AccountMoveLine", back_populates="account")

class AccountJournal(AuditModel):
    __tablename__ = "account_journals"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    name = Column(String(50), nullable=False)              
    code = Column(String(10), nullable=False)              
    type = Column(Enum(JournalType), nullable=False)
    
    default_account_id = Column(UUID(as_uuid=True), ForeignKey("account_accounts.id"), nullable=True)

    moves = relationship("AccountMove", back_populates="journal")

class AccountMove(AuditModel):
    __tablename__ = "account_moves"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    date = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    ref = Column(String(100), nullable=True, index=True)    
    name = Column(String(50), nullable=False, unique=True)  
    state = Column(Enum(MoveState), nullable=False, default=MoveState.draft)
    journal_id = Column(UUID(as_uuid=True), ForeignKey("account_journals.id"), nullable=False)

    journal = relationship("AccountJournal", back_populates="moves")
    lines = relationship("AccountMoveLine", back_populates="move", cascade="all, delete-orphan")

class AccountMoveLine(AuditModel):
    __tablename__ = "account_move_lines"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    move_id = Column(UUID(as_uuid=True), ForeignKey("account_moves.id", ondelete="CASCADE"), nullable=False)
    account_id = Column(UUID(as_uuid=True), ForeignKey("account_accounts.id"), nullable=False)
    
    partner_id = Column(UUID(as_uuid=True), nullable=True, index=True) 
    name = Column(String(200), nullable=False)                          
    
    debit = Column(Numeric(16, 2), nullable=False, default=0.00)        
    credit = Column(Numeric(16, 2), nullable=False, default=0.00)       

    currency_id = Column(UUID(as_uuid=True), ForeignKey("currencies.id", ondelete="SET NULL"), nullable=True)
    amount_currency = Column(Numeric(16, 2), nullable=True, default=0.00)

    move = relationship("AccountMove", back_populates="lines")
    account = relationship("AccountAccount", back_populates="lines")
    currency = relationship("Currency")

# 🌟 MEJORA FASE 6.6: Modelo de Gastos Operativos Directos
class Expense(AuditModel):
    __tablename__ = "expenses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    
    category = Column(String(100), nullable=False) # Luz, Agua, Salario, Internet
    amount = Column(Numeric(16, 2), nullable=False)
    date = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    description = Column(String(255), nullable=True)

class BankStatement(AuditModel):
    """Representa el extracto de cuenta bancaria mensual/semanal"""
    __tablename__ = "bank_statements"
    
    tenant_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    journal_id = Column(UUID(as_uuid=True), ForeignKey("account_journals.id"), nullable=False)
    
    date = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    reference = Column(String(100), nullable=False) # Ej: Extracto Banco Itaú - Enero 2026
    
    balance_start = Column(Numeric(16, 2), default=0.00)
    balance_end_real = Column(Numeric(16, 2), default=0.00)
    state = Column(String(20), default="draft") # draft, validated

    lines = relationship("BankStatementLine", back_populates="statement", cascade="all, delete-orphan")
    journal = relationship("AccountJournal")

class BankStatementLine(AuditModel):
    """Representa cada movimiento cobrado/pagado dentro del extracto"""
    __tablename__ = "bank_statement_lines"
    
    tenant_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    statement_id = Column(UUID(as_uuid=True), ForeignKey("bank_statements.id", ondelete="CASCADE"), nullable=False)
    
    date = Column(DateTime(timezone=True), nullable=False)
    payment_ref = Column(String(200), nullable=False)
    amount = Column(Numeric(16, 2), nullable=False)
    is_reconciled = Column(Boolean, default=False)
    
    # Enlace a la línea de contabilidad (AccountMoveLine) que justificó este cobro
    move_line_id = Column(UUID(as_uuid=True), ForeignKey("account_move_lines.id", ondelete="SET NULL"), nullable=True)

    statement = relationship("BankStatement", back_populates="lines")
    move_line = relationship("AccountMoveLine")