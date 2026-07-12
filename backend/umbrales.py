# -*- coding: utf-8 -*-
"""
Módulo de umbrales - Configuración de límites de temperatura y humedad
"""
import os
import json

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from auth import get_current_user, requiere_rol

# ============ RUTA DEL ARCHIVO DE CONFIGURACIÓN ============
CONFIG_PATH = os.path.join(os.path.dirname(__file__), "config.json")

# ============ CONFIGURACIÓN POR DEFECTO ============
DEFAULT_CONFIG = {
    "temp_min": 30,
    "temp_max": 70,
    "hum_min": 20,
    "hum_max": 80,
    "meta_peso": 0,
    "meta_tiempo": 0,
    "correo": "",
    "auto_notif": False
}

# ============ FUNCIONES AUXILIARES ============
# TODO: reemplazar por consulta a base de datos
def leer_config() -> dict:
    """Lee la configuración desde config.json"""
    try:
        with open(CONFIG_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        guardar_config(DEFAULT_CONFIG)
        return DEFAULT_CONFIG.copy()

def guardar_config(data: dict):
    """Guarda la configuración en config.json"""
    with open(CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    print(f"[Umbrales] Configuración guardada en {CONFIG_PATH}")

# ============ ROUTER ============
router = APIRouter()

@router.get("/api/umbrales")
async def obtener_umbrales(user: dict = Depends(get_current_user)):
    """Retorna la configuración actual de umbrales"""
    config = leer_config()
    return config

@router.put("/api/umbrales")
async def actualizar_umbrales(
    nuevos: dict,
    user: dict = Depends(requiere_rol("admin"))
):
    """Actualiza la configuración de umbrales (solo admin)"""
    config = leer_config()
    config.update(nuevos)
    guardar_config(config)
    print(f"[Umbrales] Configuración actualizada por '{user['sub']}'")
    return {"status": "success", "mensaje": "Umbrales actualizados", "config": config}
