# -*- coding: utf-8 -*-
"""
Módulo de notificaciones - Envío de correos electrónicos
"""
import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

from dotenv import load_dotenv

load_dotenv()

# ============ CONFIGURACIÓN SMTP ============
SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASS = os.getenv("SMTP_PASS", "")


def enviar_correo(destinatario: str, asunto: str, mensaje: str) -> bool:
    """
    Envía un correo electrónico usando SMTP.
    
    Args:
        destinatario: Dirección de correo del destinatario
        asunto: Asunto del correo
        mensaje: Cuerpo del mensaje
    
    Returns:
        True si se envió correctamente, False en caso de error
    """
    # Verificar si las credenciales son las por defecto o están vacías
    if not SMTP_USER or SMTP_USER == "tu_correo@gmail.com" or not SMTP_PASS or SMTP_PASS == "contraseña_de_aplicación":
        print("[Notificaciones] ADVERTENCIA - No se han configurado credenciales SMTP reales en backend/.env")
        return False

    try:
        msg = MIMEMultipart()
        msg["From"] = SMTP_USER
        msg["To"] = destinatario
        msg["Subject"] = asunto

        msg.attach(MIMEText(mensaje, "plain", "utf-8"))

        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASS)
            # send_message maneja automáticamente la codificación de caracteres no-ASCII
            server.send_message(msg)

        print(f"[Notificaciones] OK - Correo enviado a {destinatario}: {asunto}")
        return True

    except Exception as e:
        print(f"[Notificaciones] ERROR - Error al enviar correo a {destinatario}: {e}")
        return False
