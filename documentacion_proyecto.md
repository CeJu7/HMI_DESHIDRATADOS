# Estado del Proyecto: HMI Deshidratador de Frutas

Este documento describe la arquitectura actual del sistema, el flujo de datos desde la interfaz hasta el microcontrolador, los componentes pendientes por desarrollar y las vulnerabilidades o puntos de mejora a tener en cuenta.

---

## 1. Flujo de Trabajo Actual y Arquitectura

El sistema está dividido en tres capas principales que interactúan en tiempo real:

### A. Frontend (Interfaz de Usuario)
- **Tecnologías**: React, Vite, Recharts (gráficas), Axios, React Router.
- **Flujo**: 
  1. El usuario inicia sesión y obtiene un token JWT válido.
  2. La interfaz se adapta según el **Rol** (Admin, Operador, Visitante).
  3. Se establece una conexión **WebSocket** directa con el Backend para recibir datos en tiempo real y mostrarlos en las gráficas sin necesidad de recargar la página.
  4. Los comandos manuales (INICIO, STOP) y la configuración de umbrales/recetas se envían vía solicitudes HTTP REST (POST/PUT) al Backend.

### B. Backend (Lógica y Control)
- **Tecnologías**: Python, FastAPI, SQLite, Paho MQTT.
- **Flujo**:
  1. **Servidor REST**: Maneja la autenticación, lectura de recetas, umbrales e historial desde la base de datos SQLite.
  2. **Ciclo de Base de Datos**: Mantiene un registro de usuarios y guarda métricas (temperatura y humedad) cada 10 segundos en la tabla `variables_proceso` asociadas a un "Lote" único (`lotes`). Las alarmas se guardan en la tabla `alarmas`.
  3. **Cliente MQTT (Suscripción)**: Escucha permanentemente el tema `test/sensores`. Al recibir datos, los evalúa contra los umbrales configurados; si están fuera de rango, registra un aviso y envía un correo (si aplica). Luego, reenvía los datos al Frontend mediante WebSockets.
  4. **Cliente MQTT (Publicación)**: Cuando el usuario cambia la receta o enciende la máquina, envía comandos (ej. `ON,60` para Naranja) al tema `test/led`.

### C. Hardware (ESP32)
- **Rol actual**: Simulado en gran parte, aunque el Backend y Frontend ya están listos para él.
- **Flujo esperado**:
  1. Lee los sensores físicos (ej. DHT22 o MAX6675 para temperatura).
  2. Publica un JSON (`{"temperatura": X, "humedad": Y}`) vía MQTT a `test/sensores`.
  3. Escucha el tema `test/led` para recibir la orden de inicio/parada y el **setpoint de temperatura**.

---

## 2. Lo que Falta por Implementar (Próximos Pasos)

Para que el proyecto pase de la fase de software/HMI a un producto mecatrónico funcional, faltan dos grandes pasos:

### A. Código para el Control de Temperatura en el ESP32
Actualmente el ESP32 solo reporta datos (si ya tienes ese código) o enciende un LED. Lo que falta es la **lógica de control térmico**:
1. **Recepción del Setpoint**: El ESP32 debe leer el mensaje `ON,60`, separar la cadena, y guardar el `60` como su nueva temperatura objetivo.
2. **Lazo de Control (PID u On/Off)**: 
   - El código en C++ (Arduino/ESP-IDF) necesita comparar la temperatura actual del sensor con el setpoint (60°C).
   - Si la temperatura es menor, activar el relé o SSR (Solid State Relay) de las resistencias calefactoras.
   - Si se pasa, apagarlo. (Para mayor precisión, usar un control PID).
3. **Parada de Emergencia / Stop**: Al recibir `OFF`, el ESP32 debe apagar inmediatamente todos los relés de calor y ventilación, sin importar la temperatura.

### B. Despliegue en un Servidor (Producción)
Actualmente todo corre en tu PC en "Localhost". Para que la HMI sea accesible desde el celular o en una red externa:
1. **Servidor Cloud (VPS)**: Contratar o usar un servidor gratuito (AWS EC2, DigitalOcean, Render, etc.).
2. **Despliegue del Backend**: Subir el código de FastAPI y ejecutarlo como un servicio (usando `gunicorn` + `uvicorn`) para que nunca se apague.
3. **Despliegue del Frontend**: Construir la aplicación React (`npm run build`) y alojarla en un servidor web estático (Vercel, Netlify o Nginx en tu propio VPS).
4. **Broker MQTT Privado**: En vez de usar `broker.hivemq.com` (que es público y cualquiera puede enviar datos falsos), instalar **Mosquitto MQTT** en tu servidor con usuario y contraseña. El ESP32 y el Backend deberán autenticarse para comunicarse.

---

## 3. Posibles Errores y Puntos de Mejora (Identificación de Riesgos)

### Riesgos de Software / Arquitectura
> [!WARNING]
> **Broker MQTT Público**: Estás usando `broker.hivemq.com`. Esto significa que si otra persona en el mundo usa el tema `test/sensores`, su información se colará en tu base de datos y activará alarmas en tu máquina. **Solución**: Moverse a un broker privado urgentemente antes de presentar el proyecto final.

> [!CAUTION]
> **Desconexiones Inesperadas del ESP32**: Si el ESP32 pierde conexión a WiFi, el Backend no lo sabrá. Simplemente dejará de recibir datos. 
> **Solución**: Implementar un mensaje "LWT" (Last Will and Testament) en el ESP32. Si se desconecta abruptamente, el broker enviará automáticamente un aviso al Backend diciendo "ESP32 Desconectado".

### Riesgos de Base de Datos
- **Crecimiento Excesivo**: Aunque guardas datos cada 10 segundos (lo cual ayuda), en meses de uso continuo SQLite podría volverse lento.
- **Corrupción de SQLite**: Si subes tu Backend a plataformas "Serverless" (como Vercel o Heroku) que reinician el disco cada 24 horas, **perderás tu base de datos**. SQLite solo funciona en VPS estables (como AWS EC2 o DigitalOcean) o requiere migrar a PostgreSQL.

### Riesgos Físicos (Hardware)
- **Fallas del Sensor**: Si el sensor se desconecta, el ESP32 podría enviar temperatura `0` o `NaN`. El lazo de control interpretará que hace frío y **encenderá las resistencias al máximo**, provocando un riesgo de incendio.
- **Solución**: Añadir lógica en el ESP32: `if (isnan(temperatura) || temperatura == 0) { apagar_resistencias(); enviar_error(); }`.
