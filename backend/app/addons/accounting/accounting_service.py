# ==============================================================================
# MÓDULO: CONTABILIDAD AUTOMÁTICA
# ARCHIVO: accounting_service.py
# ==============================================================================

from sqlalchemy.orm import Session
from decimal import Decimal
from fastapi import HTTPException
from .models import AccountMove, AccountMoveLine, MoveState, AccountAccount, AccountJournal, AccountType, JournalType

# 🔴 FIX FASE 2.2: Calculador Centralizado y Blindado por Tenant
class TaxCalculator:
    @staticmethod
    def get_line_tax(db: Session, product_id: str, tenant_id: str) -> float:
        from backend.app.addons.inventory.models import Product, Tax
        # La consulta ahora exige coincidencias de tenant_id estrictas
        prod = db.query(Product).filter(Product.id == product_id, Product.tenant_id == tenant_id).first()
        if prod and prod.template and prod.template.tax_id:
            tax = db.query(Tax).filter(Tax.id == prod.template.tax_id, Tax.tenant_id == tenant_id).first()
            if tax:
                return tax.rate
        return 10.0 # Default seguro en Paraguay

class AccountingSetupService:
    @staticmethod
    def initialize_tenant_accounting(db: Session, tenant_id):
        existing = db.query(AccountAccount).filter(AccountAccount.tenant_id == tenant_id).first()
        if existing:
            return {"status": "info", "message": "La contabilidad ya está inicializada para esta empresa."}

        cuentas = [
            AccountAccount(tenant_id=tenant_id, code="1.1.1.01.001", name="Caja Efectivo POS", type=AccountType.asset),
            AccountAccount(tenant_id=tenant_id, code="1.1.1.02.001", name="Banco Cuenta Corriente", type=AccountType.asset),
            AccountAccount(tenant_id=tenant_id, code="1.1.2.01.001", name="Clientes (Cuentas por Cobrar)", type=AccountType.asset, reconcile=True),
            
            AccountAccount(tenant_id=tenant_id, code="1.1.3.01.001", name="Mercaderías (Inventario)", type=AccountType.asset),
            AccountAccount(tenant_id=tenant_id, code="1.1.4.01.001", name="IVA Crédito Fiscal 10%", type=AccountType.asset),
            AccountAccount(tenant_id=tenant_id, code="1.1.4.01.002", name="IVA Crédito Fiscal 5%", type=AccountType.asset),
            AccountAccount(tenant_id=tenant_id, code="2.1.1.01.001", name="Proveedores (Cuentas por Pagar)", type=AccountType.liability, reconcile=True),
            
            AccountAccount(tenant_id=tenant_id, code="2.1.3.01.001", name="IVA Débito Fiscal 10%", type=AccountType.liability),
            AccountAccount(tenant_id=tenant_id, code="2.1.3.01.002", name="IVA Débito Fiscal 5%", type=AccountType.liability),
            AccountAccount(tenant_id=tenant_id, code="4.1.1.01.001", name="Ingresos por Ventas", type=AccountType.income),
            AccountAccount(tenant_id=tenant_id, code="5.1.1.01.001", name="Costo de Mercaderías Vendidas", type=AccountType.expense),
        ]
        db.add_all(cuentas)
        db.flush()

        caja_id = next((c.id for c in cuentas if c.code == "1.1.1.01.001"), None)
        diarios = [
            AccountJournal(tenant_id=tenant_id, name="Punto de Venta", code="POS", type=JournalType.sale, default_account_id=caja_id),
            AccountJournal(tenant_id=tenant_id, name="Facturas de Proveedor", code="COMP", type=JournalType.purchase),
            AccountJournal(tenant_id=tenant_id, name="Operaciones Generales", code="GEN", type=JournalType.general),
        ]
        db.add_all(diarios)
        db.commit()
        return {"status": "success", "message": "Plan de cuentas y Diarios base creados con éxito."}

class AccountingAutomationService:
    @staticmethod
    def create_invoice_move_from_pos(db: Session, sale_order, tenant_id):
        cta_caja = db.query(AccountAccount).filter(AccountAccount.tenant_id == tenant_id, AccountAccount.code == "1.1.1.01.001").first()
        cta_ventas = db.query(AccountAccount).filter(AccountAccount.tenant_id == tenant_id, AccountAccount.code == "4.1.1.01.001").first()
        cta_iva_10 = db.query(AccountAccount).filter(AccountAccount.tenant_id == tenant_id, AccountAccount.code == "2.1.3.01.001").first()
        cta_iva_5 = db.query(AccountAccount).filter(AccountAccount.tenant_id == tenant_id, AccountAccount.code == "2.1.3.01.002").first()
        diario_pos = db.query(AccountJournal).filter(AccountJournal.tenant_id == tenant_id, AccountJournal.code == "POS").first()

        if not all([cta_caja, cta_ventas, cta_iva_10, cta_iva_5, diario_pos]): return None

        safe_code = sale_order.invoice_number if sale_order.invoice_number else str(sale_order.id)[-6:].upper()
        asiento = AccountMove(
            tenant_id=tenant_id, journal_id=diario_pos.id,
            ref=f"POS-ORDER-{sale_order.id}", name=f"POS/{sale_order.created_at.year}/{safe_code}",
            state=MoveState.draft
        )
        db.add(asiento)
        db.flush() 

        safe_partner_id = getattr(sale_order, 'customer_id', getattr(sale_order, 'contact_id', None))
        total_venta_bruto = Decimal(str(sale_order.total_amount))
        
        is_refund = total_venta_bruto < 0
        total_venta = abs(total_venta_bruto)

        linea_caja = AccountMoveLine(
            tenant_id=tenant_id, move_id=asiento.id, account_id=cta_caja.id,
            partner_id=safe_partner_id, name=f"Cobro POS - Ticket {safe_code}",
            debit=total_venta if not is_refund else Decimal("0.00"), 
            credit=total_venta if is_refund else Decimal("0.00")
        )
        db.add(linea_caja)

        monto_ventas_neto = Decimal("0.00")
        iva_10_monto = Decimal("0.00")
        iva_5_monto = Decimal("0.00")
        
        for item in sale_order.items:
            subtotal_linea = abs(Decimal(str(item.subtotal)))
            # 🔴 FIX FASE 2.1: Usamos la función compartida, evitando el leak
            tasa_iva = TaxCalculator.get_line_tax(db, item.product_id, tenant_id)
                    
            if tasa_iva == 10.0:
                iva_linea = (subtotal_linea / Decimal("11")).quantize(Decimal("1.00"))
                iva_10_monto += iva_linea
                monto_ventas_neto += (subtotal_linea - iva_linea)
            elif tasa_iva == 5.0:
                iva_linea = (subtotal_linea / Decimal("21")).quantize(Decimal("1.00"))
                iva_5_monto += iva_linea
                monto_ventas_neto += (subtotal_linea - iva_linea)
            else:
                monto_ventas_neto += subtotal_linea 

        linea_ingreso = AccountMoveLine(
            tenant_id=tenant_id, move_id=asiento.id, account_id=cta_ventas.id,
            partner_id=safe_partner_id, name=f"Venta de productos - Ticket {safe_code}",
            debit=monto_ventas_neto if is_refund else Decimal("0.00"), 
            credit=monto_ventas_neto if not is_refund else Decimal("0.00")
        )
        db.add(linea_ingreso)

        total_haber = monto_ventas_neto
        if iva_10_monto > 0:
            linea_iva_10 = AccountMoveLine(
                tenant_id=tenant_id, move_id=asiento.id, account_id=cta_iva_10.id,
                partner_id=safe_partner_id, name=f"IVA Débito Fiscal 10% - Ticket {safe_code}",
                debit=iva_10_monto if is_refund else Decimal("0.00"), 
                credit=iva_10_monto if not is_refund else Decimal("0.00")
            )
            db.add(linea_iva_10)
            total_haber += iva_10_monto
            
        if iva_5_monto > 0:
            linea_iva_5 = AccountMoveLine(
                tenant_id=tenant_id, move_id=asiento.id, account_id=cta_iva_5.id,
                partner_id=safe_partner_id, name=f"IVA Débito Fiscal 5% - Ticket {safe_code}",
                debit=iva_5_monto if is_refund else Decimal("0.00"), 
                credit=iva_5_monto if not is_refund else Decimal("0.00")
            )
            db.add(linea_iva_5)
            total_haber += iva_5_monto

        if total_venta != total_haber:
            diferencia = total_venta - total_haber
            if not is_refund: linea_ingreso.credit += diferencia 
            else: linea_ingreso.debit += diferencia 

        asiento.state = MoveState.posted
        db.commit()
        return asiento

    @staticmethod
    def reverse_move(db: Session, move_id: str, tenant_id: str):
        move = db.query(AccountMove).filter(
            AccountMove.id == move_id, AccountMove.tenant_id == tenant_id, AccountMove.state == MoveState.posted
        ).first()
        if not move: raise HTTPException(status_code=404, detail="Asiento no encontrado o no está publicado.")
            
        move.state = MoveState.cancelled
        
        reversal_move = AccountMove(
            tenant_id=tenant_id, journal_id=move.journal_id, ref=f"REVERSO de {move.name}",
            name=f"REV/{move.name}", state=MoveState.posted
        )
        db.add(reversal_move)
        db.flush()
        
        for line in move.lines:
            rev_line = AccountMoveLine(
                tenant_id=tenant_id, move_id=reversal_move.id, account_id=line.account_id,
                partner_id=line.partner_id, name=f"Reversión: {line.name}",
                debit=line.credit, credit=line.debit
            )
            db.add(rev_line)
        db.commit()
        return reversal_move