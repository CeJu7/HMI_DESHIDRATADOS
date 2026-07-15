# -*- coding: utf-8 -*-
"""
Módulo de umbrales - Configuración de límites de temperatura y humedad
"""
import os
import json

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from auth import get_current_user, requiere_rol

from database import get_db

# ============ FUNCIONES AUXILIARES ============
def leer_config() -> dict:
    """Lee la configuración desde SQLite"""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM configuracion_general WHERE id_config = 1")
    row = cursor.fetchone()
    conn.close()
    
    if row:
        return dict(row)
    return {}

def guardar_config(data: dict):
    """Guarda la configuración en SQLite"""
    conn = get_db()
    cursor = conn.cursor()
    
    # We map keys to columns
    # We only update the columns that are present in data and are part of the table
    valid_cols = ["correo_destino", "auto_notify", "temp_min", "temp_max", "hum_min", "hum_max", "meta_peso", "meta_tiempo_min"]
    updates = []
    values = []
    for k, v in data.items():
        if k in valid_cols:
            updates.append(f"{k} = ?")
            values.append(v)
            
    if updates:
        values.append(1) # id_config = 1
        query = f"UPDATE configuracion_general SET {', '.join(updates)} WHERE id_config = ?"
        cursor.execute(query, tuple(values))
        conn.commit()
    conn.close()
    print("[Umbrales] Configuración guardada en DB")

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
