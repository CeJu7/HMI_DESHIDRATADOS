# -*- coding: utf-8 -*-
"""
Módulo de avisos - Historial de alertas del sistema
"""
import os
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from auth import requiere_rol
from notificaciones import enviar_correo
from umbrales import leer_config
from database import get_db

# ============ MODELOS PYDANTIC ============
class EnviarAvisoRequest(BaseModel):
    id: int

# ============ FUNCIONES AUXILIARES ============
def leer_avisos() -> list:
    """Lee los avisos desde la tabla alarmas"""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id_alarma as id, tipo_alarma as tipo, mensaje, timestamp as fecha, enviado FROM alarmas ORDER BY id_alarma DESC")
    rows = cursor.fetchall()
    conn.close()
    
    return [dict(row) for row in rows]

def registrar_aviso(tipo: str, mensaje: str) -> dict:
    """Registra un nuevo aviso en el historial"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Obtener el lote activo o usar el dummy (0)
    cursor.execute("SELECT id_lote FROM lotes WHERE estado = 'EN_PROCESO' ORDER BY id_lote DESC LIMIT 1")
    row_lote = cursor.fetchone()
    
    if row_lote:
        id_lote = row_lote["id_lote"]
    else:
        cursor.execute("SELECT id_lote FROM lotes WHERE id_lote = 0")
        if not cursor.fetchone():
            cursor.execute("INSERT INTO lotes (id_lote, id_perfil, codigo_lote, masa_inicial_kg, estado) VALUES (0, 1, 'SISTEMA', 0, 'COMPLETADO')")
        id_lote = 0

    cursor.execute(
        "INSERT INTO alarmas (id_lote, tipo_alarma, mensaje, estado, enviado) VALUES (?, ?, ?, 'ACTIVA', 0)",
        (id_lote, tipo, mensaje)
    )
    id_alarma = cursor.lastrowid
    conn.commit()
    conn.close()
    
    nuevo_aviso = {
        "id": id_alarma,
        "tipo": tipo,
        "mensaje": mensaje,
        "fecha": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "enviado": False
    }
    print(f"[Avisos] Nuevo aviso registrado: [{tipo}] {mensaje}")
    return nuevo_aviso

# ============ ROUTER ============
router = APIRouter()

@router.get("/api/avisos")
async def obtener_avisos(user: dict = Depends(requiere_rol("admin"))):
    """Retorna el historial de avisos (solo admin)"""
    return leer_avisos()

@router.post("/api/avisos/enviar")
async def enviar_aviso(
    request: EnviarAvisoRequest,
    user: dict = Depends(requiere_rol("admin"))
):
    """Reenvía un aviso por correo electrónico (solo admin)"""
    avisos = leer_avisos()

    aviso = next((a for a in avisos if a["id"] == request.id), None)
    if not aviso:
        raise HTTPException(status_code=404, detail="Aviso no encontrado")

    config = leer_config()
    destino = config.get("correo_destino", "")

    if not destino:
        raise HTTPException(
            status_code=400,
            detail="No hay correo de destino configurado en umbrales"
        )

    exito = enviar_correo(
        destinatario=destino,
        asunto=f"[HMI Deshidratador] Alerta: {aviso['tipo']}",
        mensaje=f"{aviso['mensaje']}\n\nFecha: {aviso['fecha']}"
    )

    if exito:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("UPDATE alarmas SET enviado = 1 WHERE id_alarma = ?", (request.id,))
        conn.commit()
        conn.close()
        
        print(f"[Avisos] Aviso #{request.id} enviado por correo a {destino}")
        return {"status": "success", "mensaje": f"Aviso #{request.id} enviado a {destino}"}
    else:
        raise HTTPException(
            status_code=500,
            detail="Error al enviar el correo electrónico"
        )
