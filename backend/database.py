# -*- coding: utf-8 -*-
"""
Módulo de Base de Datos SQLite
"""
import sqlite3
import os
from passlib.context import CryptContext

DB_PATH = os.path.join(os.path.dirname(__file__), "deshidratador.db")
SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "..", "esquema_deshidratador (1).sql")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Inicializa la base de datos y crea las tablas si no existen"""
    conn = get_db()
    cursor = conn.cursor()
    
    # 1. Ejecutar el script SQL proporcionado
    if os.path.exists(SCHEMA_PATH):
        with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
            script = f.read()
            cursor.executescript(script)
    else:
        print(f"[Database] No se encontró el script SQL en: {SCHEMA_PATH}")
    
    # 2. Crear tabla de usuarios si no existe
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS usuarios (
        id_usuario INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario TEXT UNIQUE NOT NULL,
        contrasena_hash TEXT NOT NULL,
        rol TEXT NOT NULL CHECK(rol IN ('admin', 'usuario', 'visitante'))
    )
    """)
    
    # 3. Crear tabla de configuración si no existe
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS configuracion_general (
        id_config INTEGER PRIMARY KEY CHECK(id_config = 1),
        correo_destino TEXT,
        auto_notify INTEGER DEFAULT 0,
        temp_min REAL DEFAULT 30,
        temp_max REAL DEFAULT 70,
        hum_min REAL DEFAULT 20,
        hum_max REAL DEFAULT 80,
        meta_peso REAL DEFAULT 0,
        meta_tiempo_min REAL DEFAULT 0,
        receta_activa TEXT DEFAULT 'naranja'
    )
    """)
    
    # 4. Poblar datos por defecto si están vacíos
    cursor.execute("SELECT COUNT(*) FROM usuarios")
    if cursor.fetchone()[0] == 0:
        cursor.execute("INSERT INTO usuarios (usuario, contrasena_hash, rol) VALUES (?, ?, ?)", 
                       ("admin", pwd_context.hash("admin123"), "admin"))
        cursor.execute("INSERT INTO usuarios (usuario, contrasena_hash, rol) VALUES (?, ?, ?)", 
                       ("operador", pwd_context.hash("operador123"), "usuario"))
        cursor.execute("INSERT INTO usuarios (usuario, contrasena_hash, rol) VALUES (?, ?, ?)", 
                       ("visitante", pwd_context.hash("visitante123"), "visitante"))
    
    cursor.execute("SELECT COUNT(*) FROM configuracion_general")
    if cursor.fetchone()[0] == 0:
        cursor.execute("""
            INSERT INTO configuracion_general (id_config, correo_destino, auto_notify, temp_min, temp_max, hum_min, hum_max, receta_activa)
            VALUES (1, 'cquito@unitru.edu.pe', 1, 25, 70, 20, 80, 'naranja')
        """)
        
    cursor.execute("SELECT COUNT(*) FROM perfiles_fruta")
    if cursor.fetchone()[0] == 0:
        cursor.execute("INSERT INTO perfiles_fruta (nombre_fruta, temp_objetivo_c, hr_objetivo_pct, duracion_minutos, masa_inicial_kg) VALUES (?, ?, ?, ?, ?)",
                       ("naranja", 60, 50, 600, 10))
        cursor.execute("INSERT INTO perfiles_fruta (nombre_fruta, temp_objetivo_c, hr_objetivo_pct, duracion_minutos, masa_inicial_kg) VALUES (?, ?, ?, ?, ?)",
                       ("arandanos", 55, 45, 480, 5))
                       
    # 5. Modificar tabla alarmas para agregar 'enviado' si no existe
    try:
        cursor.execute("ALTER TABLE alarmas ADD COLUMN enviado BOOLEAN DEFAULT 0")
    except sqlite3.OperationalError:
        pass # Columna ya existe
        
    conn.commit()
    conn.close()
    print("[Database] Inicializada correctamente")

if __name__ == "__main__":
    init_db()
