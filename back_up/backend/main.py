import json
import asyncio
import threading
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import paho.mqtt.client as mqtt
from contextlib import asynccontextmanager

# ============ GESTOR DE WEBSOCKETS ============
class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        print(f"[WebSocket] Cliente conectado. Total: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        print(f"[WebSocket] Cliente desconectado. Total: {len(self.active_connections)}")

    async def broadcast(self, message: str):
        """Envía un mensaje a TODOS los clientes conectados"""
        disconnected = []
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except Exception as e:
                print(f"[WebSocket] Error enviando: {e}")
                disconnected.append(connection)
        
        for conn in disconnected:
            self.disconnect(conn)

manager = ConnectionManager()
event_loop = None

# ============ CLIENTE MQTT GLOBAL ============
mqtt_client = mqtt.Client()

def mqtt_publish(topic, mensaje):
    """Publica un mensaje en MQTT usando el cliente global"""
    try:
        result = mqtt_client.publish(topic, mensaje, qos=1)
        print(f"[MQTT Publish] Topic: {topic}, Mensaje: {mensaje}, Result code: {result.rc}")
        return result.rc == 0
    except Exception as e:
        print(f"[MQTT Publish] Error: {e}")
        return False

# ============ CALLBACKS MQTT ============
def on_mqtt_connect(client, userdata, flags, rc):
    if rc == 0:
        print("[MQTT] ✓ Conectado al broker HiveMQ")
        client.subscribe("test/sensores")
        print("[MQTT] Suscrito a: test/sensores")
    else:
        print(f"[MQTT] ✗ Error de conexión: {rc}")

def on_mqtt_message(client, userdata, msg):
    """Se ejecuta cada vez que llega un mensaje MQTT"""
    try:
        payload = msg.payload.decode()
        print(f"[MQTT] Mensaje recibido: {payload}")
        
        data = json.loads(payload)
        
        if "estado" in data:
            print(f"[MQTT] Estado: {data['estado']}")
            return
        
        if event_loop and len(manager.active_connections) > 0:
            asyncio.run_coroutine_threadsafe(
                manager.broadcast(payload),
                event_loop
            )
    except json.JSONDecodeError:
        print(f"[Error] Payload no es JSON válido")
    except Exception as e:
        print(f"[Error MQTT] {e}")

def mqtt_loop():
    """Función que corre en un thread separado"""
    global mqtt_client
    mqtt_client.on_connect = on_mqtt_connect
    mqtt_client.on_message = on_mqtt_message
    
    print("[MQTT] Intentando conectar a broker.hivemq.com:1883...")
    try:
        mqtt_client.connect("broker.hivemq.com", 1883, keepalive=60)
        mqtt_client.loop_forever()
    except Exception as e:
        print(f"[MQTT] Error: {e}")

# ============ LIFESPAN (startup/shutdown) ============
@asynccontextmanager
async def lifespan(app: FastAPI):
    global event_loop
    event_loop = asyncio.get_event_loop()
    
    mqtt_thread = threading.Thread(target=mqtt_loop, daemon=True)
    mqtt_thread.start()
    print("[FastAPI] ✓ Servidor iniciado")
    
    yield
    
    print("[FastAPI] Servidor apagado")

# ============ APLICACIÓN FastAPI ============
app = FastAPI(title="HMI Deshidratador", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============ MODELOS ============
class ComandoLed(BaseModel):
    encendido: bool

# ============ RUTAS ============

@app.get("/")
async def root():
    """Endpoint raíz"""
    return {
        "mensaje": "HMI Deshidratador - FastAPI",
        "websocket": "ws://localhost:8000/ws/sensores",
        "led_control": "POST http://localhost:8000/api/led"
    }

@app.websocket("/ws/sensores")
async def websocket_sensores(websocket: WebSocket):
    """WebSocket para recibir datos de sensores en tiempo real"""
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
        print("[WebSocket] Cliente desconectado")
    except Exception as e:
        print(f"[WebSocket] Error: {e}")
        manager.disconnect(websocket)

@app.post("/api/led")
async def controlar_led(comando: ComandoLed):
    """Controlar LED del ESP32"""
    encendido = comando.encendido
    mensaje = "ON" if encendido else "OFF"
    print(f"\n[API] Comando LED: {mensaje}")
    
    exito = mqtt_publish("test/led", mensaje)
    
    if exito:
        print(f"[API] Publicado exitosamente\n")
        return {"status": "success", "mensaje": f"LED puesto en {mensaje}"}
    else:
        print(f"[API] Error publicando\n")
        return {"status": "error", "mensaje": "Error publicando en MQTT"}