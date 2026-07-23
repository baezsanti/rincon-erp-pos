# ==============================================================================
# MÓDULO: POS
# ARCHIVO: services.py
# DESCRIPCIÓN: Servicios centrales de POS (Secuencias SIFEN y correlatividad).
# ==============================================================================
from sqlalchemy.orm import Session
from fastapi import HTTPException
from uuid import UUID
from .models import POSConfig

class SequenceService:
    @staticmethod
    def next_invoice_number(db: Session, pos_config_id: UUID, tenant_id: UUID) -> str:
        """
        Entrega un número correlativo bloqueando la fila de la BD 
        para evitar saltos o colisiones entre cajas concurrentes.
        """
        config = db.query(POSConfig).filter(
            POSConfig.id == pos_config_id,
            POSConfig.tenant_id == tenant_id
        ).with_for_update().first()
        
        if not config:
            raise HTTPException(status_code=404, detail="Punto de venta no encontrado para generar factura")
            
        numero = config.current_sequence
        config.current_sequence += 1
        db.flush()
        
        return f"{config.establishment_code}-{config.emission_point_code}-{str(numero).zfill(7)}"