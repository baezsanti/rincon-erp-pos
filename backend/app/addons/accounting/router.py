# ==============================================================================
# MÓDULO: CONTABILIDAD CORPORATIVA
# ARCHIVO: router.py
# ==============================================================================

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from uuid import UUID
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from pydantic import BaseModel, ConfigDict
from sqlalchemy import cast, Date

from backend.app.db.session import get_db  
from backend.app.core.deps import get_current_user, require_permission 
from backend.app.addons.base.models import User

from .models import AccountAccount, AccountMove, Expense, BankStatement, BankStatementLine
from .accounting_service import AccountingSetupService, AccountingAutomationService

from backend.app.addons.pos.models import SalesOrder, SalesOrderLine
from backend.app.addons.inventory.models import Product, Tax

router = APIRouter()

# ==============================================================================
# SCHEMAS (VALIDADORES DE DATOS PYDANTIC)
# ==============================================================================
class ExpenseCreate(BaseModel):
    category: str
    amount: float
    description: Optional[str] = None
    date: Optional[datetime] = None

class ExpenseResponse(ExpenseCreate):
    id: UUID
    model_config = ConfigDict(from_attributes=True)

class BankStatementLineCreate(BaseModel):
    date: datetime
    payment_ref: str
    amount: float

class BankStatementCreate(BaseModel):
    journal_id: UUID
    reference: str
    balance_start: float
    balance_end_real: float
    lines: List[BankStatementLineCreate]

class BankStatementResponse(BaseModel):
    id: UUID
    reference: str
    balance_start: float
    balance_end_real: float
    state: str
    model_config = ConfigDict(from_attributes=True)

# ==============================================================================
# ENDPOINTS CONTABLES
# ==============================================================================
@router.post("/setup")
def setup_accounting(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    return AccountingSetupService.initialize_tenant_accounting(db, current_user.tenant_id)

@router.get("/accounts")
def get_accounts(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    accounts = db.query(AccountAccount).filter(AccountAccount.tenant_id == current_user.tenant_id).order_by(AccountAccount.code).all()
    return [{"id": str(a.id), "code": a.code, "name": a.name, "type": a.type.value} for a in accounts]

@router.get("/moves")
def get_journal_moves(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    moves = db.query(AccountMove).options(joinedload(AccountMove.journal), joinedload(AccountMove.lines)).filter(
        AccountMove.tenant_id == current_user.tenant_id
    ).order_by(AccountMove.date.desc()).all()
    
    resultados = []
    for move in moves:
        total = sum([line.debit for line in move.lines])
        resultados.append({
            "id": str(move.id), "date": move.date.strftime("%Y-%m-%d"), "name": move.name,
            "ref": move.ref or "-", "journal": move.journal.name, "total": float(total), "state": move.state.value
        })
    return resultados

@router.post("/moves/{move_id}/reverse", dependencies=[Depends(require_permission("can_reverse_accounting_entry"))])
def reverse_journal_move(move_id: UUID, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    try:
        AccountingAutomationService.reverse_move(db, str(move_id), current_user.tenant_id)
        return {"status": "success", "message": "Asiento revertido correctamente."}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/expenses", response_model=ExpenseResponse)
def register_expense(payload: ExpenseCreate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    expense_date = payload.date if payload.date else datetime.now(timezone.utc)
    new_expense = Expense(tenant_id=current_user.tenant_id, category=payload.category, amount=payload.amount, description=payload.description, date=expense_date)
    db.add(new_expense)
    db.commit()
    db.refresh(new_expense)
    return new_expense

@router.get("/expenses")
def get_expenses(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    return db.query(Expense).filter(Expense.tenant_id == current_user.tenant_id).order_by(Expense.date.desc()).all()



@router.get("/reports/libro-iva", dependencies=[Depends(require_permission("can_view_financial_reports"))])
def get_libro_iva(start_date: str, end_date: str, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    tenant_id = current_user.tenant_id
    start_dt = datetime.strptime(start_date, "%Y-%m-%d").date()
    end_dt = datetime.strptime(end_date, "%Y-%m-%d").date()

    ventas = db.query(SalesOrder).filter(
        SalesOrder.tenant_id == tenant_id, SalesOrder.status == "paid",
        cast(SalesOrder.created_at, Date) >= start_dt, cast(SalesOrder.created_at, Date) <= end_dt
    ).all()

    reporte_iva = []
    totales_globales = {"gravado_10": 0, "iva_10": 0, "gravado_5": 0, "iva_5": 0, "exento": 0, "total": 0}

    for venta in ventas:
        fila = {
            "fecha": venta.created_at.strftime("%Y-%m-%d"),
            "comprobante": venta.invoice_number,
            "cdc": venta.sifen_cdc or "S/N",
            "cliente": getattr(venta, "customer_name", "Consumidor Final") or "Consumidor Final",
            "tipo": "Nota de Crédito" if venta.order_type == "credit_note" else "Venta",
            "gravado_10": 0, "iva_10": 0, "gravado_5": 0, "iva_5": 0, "exento": 0, "total": float(venta.total_amount)
        }

        for item in venta.items:
            # 🔴 FIX FASE 2.1: Eliminado el leak de DB y centralizado
            tasa_iva = AccountingAutomationService.TaxCalculator.get_line_tax(db, item.product_id, tenant_id)

            subtotal = float(item.subtotal)
            if tasa_iva == 10.0:
                iva = subtotal / 11
                fila["gravado_10"] += (subtotal - iva)
                fila["iva_10"] += iva
            elif tasa_iva == 5.0:
                iva = subtotal / 21
                fila["gravado_5"] += (subtotal - iva)
                fila["iva_5"] += iva
            else:
                fila["exento"] += subtotal

        fila = {k: round(v, 2) if isinstance(v, float) else v for k, v in fila.items()}
        reporte_iva.append(fila)
        
        totales_globales["gravado_10"] += fila["gravado_10"]
        totales_globales["iva_10"] += fila["iva_10"]
        totales_globales["gravado_5"] += fila["gravado_5"]
        totales_globales["iva_5"] += fila["iva_5"]
        totales_globales["exento"] += fila["exento"]
        totales_globales["total"] += fila["total"]

    return {"periodo": f"{start_date} al {end_date}", "totales_globales": totales_globales, "registros": reporte_iva}

@router.post("/bank-statements", response_model=BankStatementResponse, dependencies=[Depends(require_permission("can_view_financial_reports"))])
def create_bank_statement(payload: BankStatementCreate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    stmt = BankStatement(
        tenant_id=current_user.tenant_id,
        journal_id=payload.journal_id,
        reference=payload.reference,
        balance_start=payload.balance_start,
        balance_end_real=payload.balance_end_real
    )
    db.add(stmt)
    db.flush()
    
    for line in payload.lines:
        stmt_line = BankStatementLine(
            tenant_id=current_user.tenant_id,
            statement_id=stmt.id,
            date=line.date,
            payment_ref=line.payment_ref,
            amount=line.amount
        )
        db.add(stmt_line)
        
    db.commit()
    db.refresh(stmt)
    return stmt

@router.get("/bank-statements", dependencies=[Depends(require_permission("can_view_financial_reports"))])
def get_bank_statements(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    stmts = db.query(BankStatement).filter(BankStatement.tenant_id == current_user.tenant_id).order_by(BankStatement.date.desc()).all()
    return [{"id": str(s.id), "reference": s.reference, "state": s.state, "balance_end_real": float(s.balance_end_real)} for s in stmts]

from sqlalchemy import func, extract
from .models import AccountMoveLine, AccountAccount, AccountType

@router.get("/dashboard-summary", dependencies=[Depends(require_permission("can_view_financial_reports"))])
def get_accounting_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    tenant_id = current_user.tenant_id
    now = datetime.now(timezone.utc)
    
    # 1. Gastos del mes actual por categoría
    gastos_mes = db.query(Expense.category, func.sum(Expense.amount).label("total"))\
        .filter(Expense.tenant_id == tenant_id, extract('month', Expense.date) == now.month, extract('year', Expense.date) == now.year)\
        .group_by(Expense.category).all()
    
    expenses_data = [{"name": row.category, "value": float(row.total)} for row in gastos_mes]
    
    # 2. Ingresos vs Costos (Últimos 6 meses)
    # Para simplificar, agrupamos por tipo de cuenta (Income vs Expense) de los movimientos asentados
    ingresos = db.query(func.sum(AccountMoveLine.credit - AccountMoveLine.debit))\
        .join(AccountAccount).filter(AccountMoveLine.tenant_id == tenant_id, AccountAccount.type == AccountType.income).scalar() or 0.0
        
    costos = db.query(func.sum(AccountMoveLine.debit - AccountMoveLine.credit))\
        .join(AccountAccount).filter(AccountMoveLine.tenant_id == tenant_id, AccountAccount.type == AccountType.expense).scalar() or 0.0
        
    return {
        "expenses_by_category": expenses_data,
        "global_metrics": {
            "total_income": float(ingresos),
            "total_costs": float(costos),
            "net_profit": float(ingresos) - float(costos)
        }
    }

@router.get("/reports/balance-general", dependencies=[Depends(require_permission("can_view_financial_reports"))])
def get_balance_general(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    tenant_id = current_user.tenant_id
    
    # Sumarizamos saldos por cuenta (Débito - Crédito para Activos/Gastos, Crédito - Débito para Pasivos/Patrimonio/Ingresos)
    saldos = db.query(
        AccountAccount.type, AccountAccount.code, AccountAccount.name,
        func.sum(AccountMoveLine.debit).label("debit"),
        func.sum(AccountMoveLine.credit).label("credit")
    ).join(AccountMoveLine, AccountMoveLine.account_id == AccountAccount.id)\
     .filter(AccountMoveLine.tenant_id == tenant_id)\
     .group_by(AccountAccount.type, AccountAccount.code, AccountAccount.name).all()

    balance = {"Activos": [], "Pasivos": [], "Patrimonio": [], "totales": {"activo": 0, "pasivo": 0, "patrimonio": 0}}
    
    for row in saldos:
        if row.type == AccountType.asset:
            saldo = float(row.debit or 0) - float(row.credit or 0)
            balance["Activos"].append({"code": row.code, "name": row.name, "balance": saldo})
            balance["totales"]["activo"] += saldo
        elif row.type == AccountType.liability:
            saldo = float(row.credit or 0) - float(row.debit or 0)
            balance["Pasivos"].append({"code": row.code, "name": row.name, "balance": saldo})
            balance["totales"]["pasivo"] += saldo
        elif row.type == AccountType.equity:
            saldo = float(row.credit or 0) - float(row.debit or 0)
            balance["Patrimonio"].append({"code": row.code, "name": row.name, "balance": saldo})
            balance["totales"]["patrimonio"] += saldo

    # El resultado del ejercicio (Ingresos - Gastos) va al patrimonio
    ingresos = db.query(func.sum(AccountMoveLine.credit - AccountMoveLine.debit)).join(AccountAccount).filter(AccountMoveLine.tenant_id == tenant_id, AccountAccount.type == AccountType.income).scalar() or 0
    gastos = db.query(func.sum(AccountMoveLine.debit - AccountMoveLine.credit)).join(AccountAccount).filter(AccountMoveLine.tenant_id == tenant_id, AccountAccount.type == AccountType.expense).scalar() or 0
    resultado_ejercicio = float(ingresos) - float(gastos)
    
    balance["Patrimonio"].append({"code": "3.X.X", "name": "Resultado del Ejercicio", "balance": resultado_ejercicio})
    balance["totales"]["patrimonio"] += resultado_ejercicio

    return balance

@router.get("/reports/estado-resultados", dependencies=[Depends(require_permission("can_view_financial_reports"))])
def get_estado_resultados(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    tenant_id = current_user.tenant_id
    
    ingresos = db.query(AccountAccount.code, AccountAccount.name, func.sum(AccountMoveLine.credit - AccountMoveLine.debit).label("balance"))\
        .join(AccountMoveLine).filter(AccountMoveLine.tenant_id == tenant_id, AccountAccount.type == AccountType.income)\
        .group_by(AccountAccount.code, AccountAccount.name).all()
        
    costos_gastos = db.query(AccountAccount.code, AccountAccount.name, func.sum(AccountMoveLine.debit - AccountMoveLine.credit).label("balance"))\
        .join(AccountMoveLine).filter(AccountMoveLine.tenant_id == tenant_id, AccountAccount.type == AccountType.expense)\
        .group_by(AccountAccount.code, AccountAccount.name).all()

    # Sumamos también los gastos operativos cargados manualmente
    total_expenses_manual = db.query(func.sum(Expense.amount)).filter(Expense.tenant_id == tenant_id).scalar() or 0.0

    total_ingresos = sum(float(r.balance) for r in ingresos)
    total_costos = sum(float(r.balance) for r in costos_gastos)
    
    utilidad_bruta = total_ingresos - total_costos
    utilidad_neta = utilidad_bruta - float(total_expenses_manual)

    return {
        "Ingresos": [{"code": r.code, "name": r.name, "balance": float(r.balance)} for r in ingresos],
        "Costos": [{"code": r.code, "name": r.name, "balance": float(r.balance)} for r in costos_gastos],
        "GastosOperativos": float(total_expenses_manual),
        "totales": {
            "ingresos": total_ingresos,
            "costos": total_costos,
            "utilidad_bruta": utilidad_bruta,
            "utilidad_neta": utilidad_neta
        }
    }

@router.get("/moves/{move_id}", dependencies=[Depends(require_permission("can_view_financial_reports"))])
def get_move_detail(move_id: UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    move = db.query(AccountMove).options(joinedload(AccountMove.lines).joinedload(AccountMoveLine.account)).filter(
        AccountMove.id == move_id, AccountMove.tenant_id == current_user.tenant_id
    ).first()
    
    if not move: raise HTTPException(status_code=404, detail="Asiento no encontrado")
    
    lines = [{"account_code": l.account.code, "account_name": l.account.name, "name": l.name, "debit": float(l.debit), "credit": float(l.credit)} for l in move.lines]
    return {
        "id": str(move.id), "name": move.name, "ref": move.ref, "date": move.date.strftime("%Y-%m-%d"), 
        "state": move.state.value, "lines": lines
    }