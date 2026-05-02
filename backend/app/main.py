from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.api.endpoints import categories, products, stock, sales, auth
from backend.app.core.config import settings

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="Backend escalable para El Rincón del Sabor - Gestión de Inventario y POS",
    contact={
        "name": "Santi - Auditoría Informática",
        "email": "santi@ejemplo.com",
    },
)

# 1. Configuración de CORS (Vital para que el Frontend pueda conectarse)
# Esto evita que el navegador bloquee las peticiones desde tu app de React/Vue/Flutter
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # En producción, aquí pondrás la URL de tu frontend
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 2. Estandarización de Rutas (Versión 1)
# Unificamos todo bajo /api/v1 para seguir buenas prácticas de ingeniería
API_STR = "/api/v1"

app.include_router(auth.router, prefix=f"{API_STR}/auth", tags=["Autenticación"])
app.include_router(categories.router, prefix=f"{API_STR}/categories", tags=["Categorías"])
app.include_router(products.router, prefix=f"{API_STR}/products", tags=["Productos"])
app.include_router(stock.router, prefix=f"{API_STR}/stock", tags=["Inventario / Stock"])
app.include_router(sales.router, prefix=f"{API_STR}/sales", tags=["Ventas / POS"])

@app.get("/", tags=["Root"])
def read_root():
    return {
        "status": "online",
        "project": settings.PROJECT_NAME,
        "message": "El motor del ERP está en línea y auditado."
    }