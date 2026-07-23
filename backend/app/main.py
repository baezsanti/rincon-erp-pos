# ==============================================================================
# ARCHIVO PRINCIPAL
# ARCHIVO: main.py
# DESCRIPCIÓN: Punto de entrada de FastAPI. Registra routers y middlewares.
# ==============================================================================

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from backend.app.core.rate_limit import limiter

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger

# --- IMPORTS DE CONFIGURACIÓN Y BD ---
from backend.app.core.config import settings
from backend.app.db.session import SessionLocal, engine, Base

# ==============================================================================
# 🌟 REGISTRO GLOBAL DE MODELOS PARA ALEMBIC Y SQLALCHEMY 
# (Deben estar todos estrictamente ANTES del create_all para evitar el NoReferencedTableError)
# ==============================================================================
from backend.app.addons.base.models import Tenant, User, Role

from backend.app.addons.inventory.models import ProductTemplate, Product, Category, StockLot, StockMove, Tax
from backend.app.addons.partners.models import Contact, WhatsAppLog # <-- FIX: Importado antes de Compras
from backend.app.addons.pos.models import SalesOrder, SalesOrderLine, PaymentMethod, POSConfig, POSSession, Payment

from backend.app.addons.einvoicing.router import router as einvoicing_router

from backend.app.addons.accounting.models import AccountAccount, AccountJournal, AccountMove, AccountMoveLine, Expense, BankStatement, BankStatementLine

from backend.app.addons.einvoicing.models import SifenSubmissionQueue
from backend.app.addons.purchases.models import PurchaseOrder, PurchaseOrderLine

# Esta línea mágica crea TODAS las tablas desde cero si no existen en el orden correcto
Base.metadata.create_all(bind=engine)

# ==============================================================================
# IMPORTS DE LOS MÓDULOS DE NEGOCIO (ROUTERS)
# ==============================================================================
from backend.app.addons.base.router import router as base_router
from backend.app.addons.inventory.router import router as inventory_router
from backend.app.addons.pos.router import router as pos_router
from backend.app.addons.partners.router import router as partners_router
from backend.app.addons.accounting.router import router as accounting_router
from backend.app.addons.purchases.router import router as purchases_router

# ==============================================================================
# INICIALIZACIÓN DE LA APP
# ==============================================================================
app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="Backend corporativo para El Rincón del Sabor",
)


# ==============================================================================
# 🌟 FIX FASE 6.5: CRONJOB AUTOMÁTICO PARA SIFEN
# ==============================================================================
scheduler = BackgroundScheduler()

def process_sifen_queue_job():
    from backend.app.addons.einvoicing.services import SifenQueueManager
    from backend.app.db.session import SessionLocal
    db = SessionLocal()
    try:
        print("⏳ [CRONJOB SIFEN] Revisando si hay facturas encoladas o reintentos pendientes...")
        SifenQueueManager.process_pending_queue(db)
    except Exception as e:
        print(f"❌ [CRONJOB SIFEN] Error: {e}")
    finally:
        db.close()

@app.on_event("startup")
def start_scheduler():
    scheduler.add_job(
        process_sifen_queue_job,
        trigger=IntervalTrigger(minutes=2),  # Revisa la cola automáticamente cada 2 minutos
        id="sifen_queue_job",
        name="Procesar cola de facturación electrónica",
        replace_existing=True,
    )
    scheduler.start()
    print("🚀 [CRONJOB SIFEN] Scheduler iniciado correctamente.")

@app.on_event("shutdown")
def stop_scheduler():
    scheduler.shutdown()
    print(" [CRONJOB SIFEN] Scheduler detenido.")

# Configuración del Rate Limiter
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ==============================================================================
# MIDDLEWARES (CORS)
# ==============================================================================
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://192.168.100.9:5173",
    "https://192.168.100.9:5173", 
    "http://192.168.100.9:5173",
    "https://192.168.100.9:5173"
]

origins = getattr(settings, "BACKEND_CORS_ORIGINS", ALLOWED_ORIGINS)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins, 
    allow_credentials=True, 
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"], 
    allow_headers=["*"],
)

# ==============================================================================
# REGISTRO DE RUTAS (DDD)
# ==============================================================================
API_STR = "/api/v1"

app.include_router(base_router, prefix=f"{API_STR}/base", tags=["Auth & Base"])
app.include_router(inventory_router, prefix=f"{API_STR}/inventory", tags=["Inventario"])
app.include_router(pos_router, prefix=f"{API_STR}/pos", tags=["Punto de Venta"])
app.include_router(partners_router, prefix=f"{API_STR}/partners", tags=["CRM & Socios"])
app.include_router(accounting_router, prefix=f"{API_STR}/accounting", tags=["Accounting"])
app.include_router(purchases_router, prefix=f"{API_STR}/purchases", tags=["Compras"])
app.include_router(einvoicing_router, prefix=f"{API_STR}/einvoicing", tags=["Facturación SIFEN"])
@app.get("/", tags=["Root"])
def read_root():
    return {"status": "online", "project": settings.PROJECT_NAME}