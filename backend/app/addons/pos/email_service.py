import smtplib
from email.mime.text import MIMEText

def send_receipt_email_sync(to_email: str, html_content: str, company_name: str, smtp_config: dict):
    """
    Función de envío de correo 100% automatizada y Multi-Tenant.
    Usa las credenciales almacenadas en la base de datos de cada empresa.
    """
    if not smtp_config:
        print(f"⚠️ Error: La empresa {company_name} no tiene configurado su servidor de correo SMTP.")
        return

    remitente = smtp_config.get("email")
    password = smtp_config.get("password")
    servidor = smtp_config.get("server", "smtp.gmail.com")
    puerto = smtp_config.get("port", 465)

    msg = MIMEText(html_content, 'html')
    msg['Subject'] = f'Tu Recibo Electrónico - {company_name}'
    
    # Formato profesional: "Farmacia Central <facturacion@farmacia.com>"
    msg['From'] = f"{company_name} <{remitente}>"
    msg['To'] = to_email

    try:
        with smtplib.SMTP_SSL(servidor, puerto) as server:
            server.login(remitente, password)
            server.send_message(msg)
            print(f"✅ Recibo enviado a {to_email} en nombre de {company_name}")
    except Exception as e:
        print(f"❌ Error enviando correo para {company_name}: {e}")