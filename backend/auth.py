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

# ============ USUARIOS DE PRUEBA ============
# TODO: reemplazar por consulta a base de datos
USERS = {
    "admin": {
        "password": pwd_context.hash("admin123"),
        "role": "admin"
    },
    "operador": {
        "password": pwd_context.hash("operador123"),
        "role": "usuario"
    }
}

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
    user = USERS.get(request.usuario)

    if not user or not pwd_context.verify(request.contrasena, user["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario o contraseña incorrectos"
        )

    token = crear_token({"sub": request.usuario, "role": user["role"]})
    print(f"[Auth] Usuario '{request.usuario}' inició sesión con rol '{user['role']}'")

    return LoginResponse(
        access_token=token,
        role=user["role"],
        usuario=request.usuario
    )
