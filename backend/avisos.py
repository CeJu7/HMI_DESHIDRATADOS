# -*- coding: utf-8 -*-
"""
Módulo de avisos - Historial de alertas del sistema
"""
import os
import json
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from auth import requiere_rol
from notificaciones import enviar_correo
from umbrales import leer_config

# ============ RUTA DEL ARCHIVO DE AVISOS ============
AVISOS_PATH = os.path.join(os.path.dirname(__file__), "avisos.json")

# ============ ALMACENAMIENTO EN MEMORIA ============
# TODO: reemplazar por consulta a base de datos
avisos_lista: list = []

# ============ MODELOS PYDANTIC ============
class EnviarAvisoRequest(BaseModel):
    id: int

# ============ FUNCIONES AUXILIARES ============
def leer_avisos() -> list:
    """Lee los avisos desde avisos.json"""
    global avisos_lista
    try:
        with open(AVISOS_PATH, "r", encoding="utf-8") as f:
            avisos_lista = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        avisos_lista = []
    return avisos_lista

def guardar_avisos(lista: list):
    """Guarda los avisos en avisos.json"""
    with open(AVISOS_PATH, "w", encoding="utf-8") as f:
        json.dump(lista, f, indent=2, ensure_ascii=False)

def registrar_aviso(tipo: str, mensaje: str) -> dict:
    """Registra un nuevo aviso en el historial"""
    global avisos_lista
    avisos_lista = leer_avisos()

    nuevo_aviso = {
        "id": len(avisos_lista) + 1,
        "tipo": tipo,
        "mensaje": mensaje,
        "fecha": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "enviado": False
    }

    avisos_lista.append(nuevo_aviso)
    guardar_avisos(avisos_lista)
    print(f"[Avisos] Nuevo aviso registrado: [{tipo}] {mensaje}")
    return nuevo_aviso

# ============ ROUTER ============
router = APIRouter()

@router.get("/api/avisos")
async def obtener_avisos(user: dict = Depends(requiere_rol("admin"))):
    """Retorna el historial de avisos (solo admin)"""
    avisos = leer_avisos()
    return avisos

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
    destino = config.get("correo", "")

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
        aviso["enviado"] = True
        guardar_avisos(avisos)
        print(f"[Avisos] Aviso #{request.id} enviado por correo a {destino}")
        return {"status": "success", "mensaje": f"Aviso #{request.id} enviado a {destino}"}
    else:
        raise HTTPException(
            status_code=500,
            detail="Error al enviar el correo electrónico"
        )
