# ==============================================================================
# MÓDULO: PARTNERS (CRM)
# ARCHIVO: whatsapp_service.py
# DESCRIPCIÓN: Servicio limpio y seguro para integración con Meta WhatsApp Cloud API.
# Soporta envío de texto y archivos multimedia (Imágenes).
# ==============================================================================
import requests
import uuid
import base64
from sqlalchemy.orm import Session
from backend.app.core.config import settings
from .models import WhatsAppLog

class WhatsAppService:
    def __init__(self):
        self.phone_number_id = settings.WHATSAPP_PHONE_ID
        self.token = settings.WHATSAPP_API_TOKEN
        self.base_url = f"https://graph.facebook.com/v18.0/{self.phone_number_id}"

    def _upload_media(self, base64_string: str) -> str:
        """
        Sube la imagen a los servidores de Meta y devuelve un media_id.
        """
        # Quitar la cabecera "data:image/png;base64," si viene del frontend
        if "," in base64_string:
            base64_string = base64_string.split(",")[1]
            
        image_bytes = base64.b64decode(base64_string)
        
        url = f"{self.base_url}/media"
        headers = {
            "Authorization": f"Bearer {self.token}"
            # OJO: NO incluimos Content-Type aquí, requests lo calcula automáticamente por el archivo
        }
        files = {
            'file': ('ticket.png', image_bytes, 'image/png'),
            'type': (None, 'image/png'),
            'messaging_product': (None, 'whatsapp')
        }
        
        response = requests.post(url, headers=headers, files=files, timeout=15)
        response.raise_for_status()
        return response.json().get("id")

    def send_message(self, db: Session, contact_id: uuid.UUID, phone_number: str, message: str, tenant_id: uuid.UUID, base64_image: str = None):
        # Evitar fallos si no hay token configurado
        if not self.token or not self.phone_number_id:
            return {"status": "error", "detail": "Credenciales de WhatsApp no configuradas en el servidor (.env)."}

        # 1. Limpiar el número de teléfono
        clean_phone = ''.join(filter(str.isdigit, phone_number))
        
        # 2. Armar Payload Base
        payload = {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": clean_phone
        }

        # 3. Detectar si enviamos Imagen o Texto
        if base64_image:
            try:
                media_id = self._upload_media(base64_image)
                payload["type"] = "image"
                payload["image"] = {
                    "id": media_id,
                    "caption": message # El texto va como comentario de la imagen
                }
            except Exception as e:
                print(f"Error subiendo imagen a Meta: {str(e)}")
                return {"status": "error", "detail": "Error al procesar la imagen del ticket en la nube."}
        else:
            payload["type"] = "text"
            payload["text"] = {
                "preview_url": False,
                "body": message
            }

        headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }

        try:
            print(f"📡 [WHATSAPP] Intentando enviar mensaje a {clean_phone}...")
            
            response = requests.post(f"{self.base_url}/messages", json=payload, headers=headers, timeout=15)
            response_data = response.json()

            if response.status_code in [200, 201]:
                print(f"✅ [WHATSAPP] Mensaje enviado con éxito a {clean_phone}")
                status_log = "sent"
                detail_msg = "WhatsApp enviado correctamente"
            else:
                print(f"❌ [WHATSAPP] Error de Meta: {response_data}")
                status_log = "failed"
                detail_msg = f"Error Meta: {response_data.get('error', {}).get('message', 'Desconocido')}"

            # 4. Guardar Log
            if contact_id:
                log = WhatsAppLog(
                    tenant_id=tenant_id,
                    contact_id=contact_id,
                    direction="OUT",
                    message_body=message,
                    status=status_log
                )
                db.add(log)
                db.commit()

            return {"status": "success" if status_log == "sent" else "error", "detail": detail_msg}

        except Exception as e:
            print(f"🚨 [WHATSAPP] Error crítico de conexión: {str(e)}")
            return {"status": "error", "detail": "Fallo de conexión interno con Meta."}

whatsapp_service = WhatsAppService()