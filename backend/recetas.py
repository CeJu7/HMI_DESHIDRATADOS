# -*- coding: utf-8 -*-
"""
Módulo de recetas - Gestión de set points predefinidos
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from auth import get_current_user, requiere_rol
from database import get_db

router = APIRouter()

@router.get("/api/recetas")
async def obtener_recetas(user: dict = Depends(get_current_user)):
    """Retorna las recetas y la activa"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Obtener receta activa
    cursor.execute("SELECT receta_activa FROM configuracion_general WHERE id_config = 1")
    row_activa = cursor.fetchone()
    receta_activa = row_activa["receta_activa"] if row_activa else "naranja"
    
    # Obtener todas las recetas
    cursor.execute("SELECT nombre_fruta, temp_objetivo_c FROM perfiles_fruta")
    recetas_rows = cursor.fetchall()
    
    conn.close()
    
    recetas = {r["nombre_fruta"]: r["temp_objetivo_c"] for r in recetas_rows}
    
    return {
        "recetas": recetas,
        "receta_activa": receta_activa
    }

class SeleccionarRecetaRequest(BaseModel):
    nombre: str

@router.put("/api/recetas/seleccionar")
async def seleccionar_receta(
    req: SeleccionarRecetaRequest,
    user: dict = Depends(get_current_user)
):
    """Selecciona la receta activa (admin u operador)"""
    if user["role"] not in ["admin", "usuario"]:
        raise HTTPException(status_code=403, detail="No tienes permisos para seleccionar receta")

    conn = get_db()
    cursor = conn.cursor()
    
    # Verificar que existe
    cursor.execute("SELECT 1 FROM perfiles_fruta WHERE nombre_fruta = ?", (req.nombre,))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="Receta no encontrada")
        
    cursor.execute("UPDATE configuracion_general SET receta_activa = ? WHERE id_config = 1", (req.nombre,))
    conn.commit()
    conn.close()
    
    print(f"[Recetas] '{user['sub']}' seleccionó la receta: {req.nombre}")
    
    return {"status": "success", "receta_activa": req.nombre}

class ModificarRecetaRequest(BaseModel):
    nombre: str
    setpoint: float

@router.put("/api/recetas/modificar")
async def modificar_receta(
    req: ModificarRecetaRequest,
    user: dict = Depends(requiere_rol("admin"))
):
    """Modifica el set point de una receta (solo admin)"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Verificar que existe
    cursor.execute("SELECT 1 FROM perfiles_fruta WHERE nombre_fruta = ?", (req.nombre,))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="Receta no encontrada")
        
    cursor.execute("UPDATE perfiles_fruta SET temp_objetivo_c = ? WHERE nombre_fruta = ?", (req.setpoint, req.nombre))
    conn.commit()
    
    # Retornar las recetas actualizadas
    cursor.execute("SELECT nombre_fruta, temp_objetivo_c FROM perfiles_fruta")
    recetas_rows = cursor.fetchall()
    conn.close()
    
    recetas = {r["nombre_fruta"]: r["temp_objetivo_c"] for r in recetas_rows}
    
    print(f"[Recetas] '{user['sub']}' modificó la receta {req.nombre} a {req.setpoint}°C")
    
    return {"status": "success", "recetas": recetas}
