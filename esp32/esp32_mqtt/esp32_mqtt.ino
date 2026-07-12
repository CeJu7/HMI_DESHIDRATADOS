#include <WiFi.h>
#include <PubSubClient.h>

// ============ CONFIGURACIÓN WiFi ============
const char* ssid = "CeJu";
const char* password = "1174215qc";

// ============ CONFIGURACIÓN MQTT (HiveMQ Broker Público) ============
const char* mqtt_server = "broker.hivemq.com";
const int mqtt_port = 1883;
const char* topic_led = "hmi_proyecto/esp32/led_control";

// ============ CONFIGURACIÓN GPIO ============
const int LED_PIN = 2;  // LED integrado del ESP32

// ============ OBJETOS ============
WiFiClient espClient;
PubSubClient client(espClient);
unsigned long lastMsg = 0;

// ============ FUNCIONES WiFi ============
void setup_wifi() {
  delay(10);
  Serial.println();
  Serial.print("[WiFi] Conectando a: ");
  Serial.println(ssid);
  
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);
  
  int intentos = 0;
  while (WiFi.status() != WL_CONNECTED && intentos < 30) {
    delay(500);
    Serial.print(".");
    intentos++;
  }
  
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("[WiFi] ✓ Conectado");
    Serial.print("[WiFi] IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("[WiFi] ✗ Fallo en conexión. Reiniciando...");
    delay(2000);
    setup_wifi();  // Reintentar
  }
}

// ============ FUNCIONES MQTT ============
void reconnect() {
  int intentos = 0;
  while (!client.connected() && intentos < 5) {
    Serial.print("[MQTT] Intentando conectar a ");
    Serial.print(mqtt_server);
    Serial.print("...");
    
    // Crear un client ID único
    String clientId = "ESP32_LED_";
    clientId += String(random(0xffff), HEX);
    
    if (client.connect(clientId.c_str())) {
      Serial.println(" ✓ Conectado");
      
      // Suscribirse al topic
      client.subscribe(topic_led);
      Serial.print("[MQTT] Suscrito a: ");
      Serial.println(topic_led);
      
      // Publicar que está online
      client.publish(topic_led, "ESP32_ONLINE");
    } else {
      Serial.print(" ✗ Error (código: ");
      Serial.print(client.state());
      Serial.println(")");
      delay(2000);
      intentos++;
    }
  }
}

void callback(char* topic, byte* payload, unsigned int length) {
  // Se ejecuta cuando llega un mensaje MQTT
  Serial.print("[MQTT] Mensaje recibido en: ");
  Serial.println(topic);
  
  // Convertir payload a string
  String mensaje = "";
  for (int i = 0; i < length; i++) {
    mensaje += (char)payload[i];
  }
  
  Serial.print("[MQTT] Contenido: ");
  Serial.println(mensaje);
  
  // Controlar el LED según el mensaje
  if (strcmp(topic, topic_led) == 0) {
    if (mensaje == "ON") {
      digitalWrite(LED_PIN, HIGH);
      Serial.println("[LED] ✓ ENCENDIDO");
    } else if (mensaje == "OFF") {
      digitalWrite(LED_PIN, LOW);
      Serial.println("[LED] ✓ APAGADO");
    }
  }
}

// ============ SETUP ============
void setup() {
  Serial.begin(115200);
  delay(100);
  
  Serial.println();
  Serial.println("=====================================");
  Serial.println("ESP32 - Control de LED por MQTT");
  Serial.println("Broker: broker.hivemq.com");
  Serial.println("=====================================");
  
  // Configurar LED como salida
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);  // Empezar apagado
  Serial.println("[GPIO] LED configurado en pin " + String(LED_PIN));
  
  // Conectar WiFi
  setup_wifi();
  
  // Configurar MQTT
  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(callback);
  
  Serial.println();
  Serial.println("✓ Setup completo");
}

// ============ LOOP ============
void loop() {
  // Si no está conectado a WiFi, reconectar
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[WiFi] Desconectado, reconectando...");
    setup_wifi();
  }
  
  // Si no está conectado a MQTT, reconectar
  if (!client.connected()) {
    reconnect();
  }
  
  // Mantener la conexión MQTT activa
  client.loop();
  
  // Cada 15 segundos, publicar un heartbeat
  unsigned long now = millis();
  if (now - lastMsg > 15000) {
    lastMsg = now;
    client.publish(topic_led, "ESP32_ALIVE");
    Serial.println("[MQTT] Heartbeat enviado");
  }
}