PRAGMA foreign_keys = ON;

-- ------------------------------------------------------------
-- TABLA: perfiles_fruta
-- "Recetario" del sistema: parámetros objetivo por tipo de fruta
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS perfiles_fruta (
    id_perfil           INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_fruta        TEXT NOT NULL,
    temp_objetivo_c     REAL NOT NULL,
    hr_objetivo_pct     REAL NOT NULL,
    duracion_minutos    INTEGER NOT NULL,
    masa_inicial_kg     REAL NOT NULL
);

-- ------------------------------------------------------------
-- TABLA: lotes
-- Entidad central: cada corrida completa del deshidratador
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lotes (
    id_lote             INTEGER PRIMARY KEY AUTOINCREMENT,
    id_perfil           INTEGER NOT NULL,
    codigo_lote         TEXT NOT NULL UNIQUE,
    masa_inicial_kg     REAL NOT NULL,
    fecha_inicio        DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    fecha_fin           DATETIME,
    estado              TEXT NOT NULL DEFAULT 'EN_PROCESO'
                         CHECK (estado IN ('EN_PROCESO', 'COMPLETADO', 'ABORTADO')),
    FOREIGN KEY (id_perfil) REFERENCES perfiles_fruta (id_perfil)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);

-- ------------------------------------------------------------
-- TABLA: variables_proceso
-- Tabla de mayor volumen: lecturas del ESP32 vía MQTT
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS variables_proceso (
    id_registro             INTEGER PRIMARY KEY AUTOINCREMENT,
    id_lote                 INTEGER NOT NULL,
    timestamp               DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    temp_camara_c           REAL,
    temp_entrada_aire_c     REAL,
    hr_salida_pct           REAL,
    masa_kg                 REAL,
    FOREIGN KEY (id_lote) REFERENCES lotes (id_lote)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

-- Índice compuesto para optimizar consultas de rango temporal por lote
CREATE INDEX IF NOT EXISTS idx_variables_lote_timestamp
    ON variables_proceso (id_lote, timestamp);

-- ------------------------------------------------------------
-- TABLA: alarmas
-- Eventos de alerta (fin de proceso, fallas o desvíos)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS alarmas (
    id_alarma           INTEGER PRIMARY KEY AUTOINCREMENT,
    id_lote             INTEGER NOT NULL,
    timestamp           DATETIME NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    tipo_alarma         TEXT NOT NULL,
    mensaje             TEXT,
    estado              TEXT NOT NULL DEFAULT 'ACTIVA'
                         CHECK (estado IN ('ACTIVA', 'RESUELTA')),
    FOREIGN KEY (id_lote) REFERENCES lotes (id_lote)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

-- Índice para consultas frecuentes de alarmas por lote
CREATE INDEX IF NOT EXISTS idx_alarmas_lote
    ON alarmas (id_lote);

-- ============================================================
-- Fin del script
-- ============================================================
