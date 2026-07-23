# ==============================================================================
# MÓDULO: CORE
# ARCHIVO: rate_limit.py
# DESCRIPCIÓN: Instancia global del rate limiter para evitar importaciones circulares.
# ==============================================================================
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)