import paho.mqtt.client as mqtt

# Configuración del Broker público para pruebas
BROKER = "broker.hivemq.com"
PORT = 1883
# Tópico único para evitar cruces con otras personas usando el broker público
TOPIC_LED = "hmi_proyecto/esp32/led_control" 

# Inicializamos el cliente
client = mqtt.Client()

def on_connect(client, userdata, flags, rc):
    """Callback que se ejecuta cuando el cliente se conecta al broker."""
    if rc == 0:
        print("Conectado al Broker MQTT exitosamente.")
    else:
        print(f"Error al conectar al Broker. Código de retorno: {rc}")

# Asignamos la función callback al cliente
client.on_connect = on_connect

def iniciar_mqtt():
    """Conecta al broker y arranca el loop en segundo plano."""
    client.connect(BROKER, PORT, 60)
    client.loop_start() # Maneja el tráfico de red en un hilo separado

def enviar_comando_led(estado: bool):
    """Publica el estado del LED en el tópico correspondiente."""
    mensaje = "ON" if estado else "OFF"
    client.publish(TOPIC_LED, mensaje)
    print(f"Comando MQTT publicado: {mensaje} en el tópico: {TOPIC_LED}")