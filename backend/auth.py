# -*- coding: utf-8 -*-
"""
Módulo de autenticación - Login y JWT
"""
import os
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from passlib.context import CryptContext
from jose import JWTError, jwt
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

# ============ CONFIGURACIÓN ============
JWT_SECRET = os.getenv("JWT_SECRET", "clave_por_defecto_cambiar")
ALGORITHM = "HS256"
TOKEN_EXPIRE_HOURS = 8

# ============ HASHING DE CONTRASEÑAS ============
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# ============ ESQUEMA OAuth2 ============
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/login")

# ============ MODELOS PYDANTIC ============
class LoginRequest(BaseModel):
    usuario: str
    contrasena: str

class LoginResponse(BaseModel):
    access_token: str
    role: str
    usuario: str

# ============ FUNCIONES DE TOKEN ============
def crear_token(data: dict) -> str:
    """Crea un JWT con expiración de 8 horas"""
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(hours=TOKEN_EXPIRE_HOURS)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, JWT_SECRET, algorithm=ALGORITHM)

def verificar_token(token: str) -> dict:
    """Decodifica y retorna el payload del JWT"""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido o expirado"
        )

# ============ DEPENDENCIAS DE FASTAPI ============
async def get_current_user(token: str = Depends(oauth2_scheme)) -> dict:
    """Extrae el usuario actual del token JWT"""
    payload = verificar_token(token)
    usuario = payload.get("sub")
    role = payload.get("role")
    if usuario is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No se pudo validar las credenciales"
        )
    return {"sub": usuario, "role": role}

def requiere_rol(rol: str):
    """Retorna una dependencia que verifica el rol del usuario"""
    async def verificar_rol(user: dict = Depends(get_current_user)):
        if user.get("role") != rol:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Se requiere rol '{rol}' para esta acción"
            )
        return user
    return verificar_rol

# ============ ROUTER ============
router = APIRouter()

@router.post("/api/login", response_model=LoginResponse)
async def login(request: LoginRequest):
    """Endpoint de inicio de sesión"""
    from database import get_db
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM usuarios WHERE usuario = ?", (request.usuario,))
    user = cursor.fetchone()
    conn.close()

    if not user or not pwd_context.verify(request.contrasena, user["contrasena_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario o contraseña incorrectos"
        )

    token = crear_token({"sub": request.usuario, "role": user["rol"]})
    print(f"[Auth] Usuario '{request.usuario}' inició sesión con rol '{user['rol']}'")

    return LoginResponse(
        access_token=token,
        role=user["rol"],
        usuario=request.usuario
    )
