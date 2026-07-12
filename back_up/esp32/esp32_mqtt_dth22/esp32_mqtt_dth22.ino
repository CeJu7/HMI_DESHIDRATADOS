#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>
#include <ArduinoJson.h>

// ============ CONFIGURACIÓN WiFi ============
const char* ssid = "CeJu";
const char* password = "1174215qc";

// ============ CONFIGURACIÓN MQTT ============
const char* mqtt_server = "broker.hivemq.com";
const int mqtt_port = 1883;
const char* topic_sensores = "test/sensores";
const char* topic_led = "test/led";

// ============ DHT22 ============
const int DHT_PIN = 4;
const int DHT_TYPE = DHT22;
DHT dht(DHT_PIN, DHT_TYPE);

// ============ GPIO ============
const int LED_PIN = 2;

// ============ OBJETOS ============
WiFiClient espClient;
PubSubClient client(espClient);
unsigned long lastSensor = 0;
const unsigned long SENSOR_INTERVAL = 5000;

// ============ WiFi ============
void setup_wifi() {
  delay(10);
  Serial.println("[WiFi] Conectando...");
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
    Serial.print("[IP] ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("[WiFi] ✗ Fallo");
  }
}

// ============ CALLBACK MQTT ============
void callback(char* topic, byte* payload, unsigned int length) {
  Serial.println("\n=== MENSAJE MQTT RECIBIDO ===");
  Serial.print("[Topic] ");
  Serial.println(topic);
  
  String mensaje = "";
  for (int i = 0; i < length; i++) {
    mensaje += (char)payload[i];
  }
  
  Serial.print("[Mensaje] ");
  Serial.println(mensaje);
  
  // Controlar LED
  if (strcmp(topic, topic_led) == 0) {
    if (mensaje == "ON") {
      digitalWrite(LED_PIN, HIGH);
      Serial.println("[LED] ✓✓✓ ENCENDIDO ✓✓✓");
    } else if (mensaje == "OFF") {
      digitalWrite(LED_PIN, LOW);
      Serial.println("[LED] ✓✓✓ APAGADO ✓✓✓");
    }
  }
  Serial.println("==============================\n");
}

// ============ MQTT ============
void reconnect() {
  int intentos = 0;
  while (!client.connected() && intentos < 5) {
    Serial.println("\n[MQTT] Conectando...");
    
    String clientId = "ESP32_";
    clientId += String(random(0xffff), HEX);
    
    if (client.connect(clientId.c_str())) {
      Serial.println("[MQTT] ✓ Conectado");
      
      Serial.print("[MQTT] Suscribiendo a: ");
      Serial.println(topic_led);
      
      int result = client.subscribe(topic_led);
      Serial.print("[MQTT] Resultado: ");
      Serial.println(result);
      
      if (result) {
        Serial.println("[MQTT] ✓✓ Suscripción exitosa");
      } else {
        Serial.println("[MQTT] ✗ Suscripción fallida");
      }
      
    } else {
      Serial.print("[MQTT] ✗ Error: ");
      Serial.println(client.state());
      delay(2000);
      intentos++;
    }
  }
  Serial.println();
}

// ============ SENSORES ============
void leerSensores() {
  float temperatura = dht.readTemperature();
  float humedad = dht.readHumidity();
  
  if (isnan(temperatura) || isnan(humedad)) {
    Serial.println("[DHT22] Error");
    return;
  }
  
  Serial.print("[DHT22] ");
  Serial.print(temperatura);
  Serial.print("°C | ");
  Serial.print(humedad);
  Serial.println("%");
  
  StaticJsonDocument<200> doc;
  doc["temperatura"] = round(temperatura * 10) / 10.0;
  doc["humedad"] = round(humedad * 10) / 10.0;
  doc["timestamp"] = millis();
  
  char buffer[256];
  serializeJson(doc, buffer);
  
  client.publish(topic_sensores, buffer);
}

// ============ SETUP ============
void setup() {
  Serial.begin(115200);
  delay(1000);
  
  Serial.println("\n\n=== ESP32 INICIANDO ===");
  
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
  Serial.println("[GPIO] LED en pin 2");
  
  dht.begin();
  Serial.println("[DHT22] Inicializado");
  
  setup_wifi();
  
  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(callback);
  Serial.println("[MQTT] Callback asignado");
  
  Serial.println("=== LISTO ===\n");
}

// ============ LOOP ============
void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[WiFi] Reconectando...");
    setup_wifi();
  }
  
  if (!client.connected()) {
    reconnect();
  }
  
  client.loop();
  
  unsigned long ahora = millis();
  if (ahora - lastSensor > SENSOR_INTERVAL) {
    lastSensor = ahora;
    leerSensores();
  }
}