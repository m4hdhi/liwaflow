/*
  LiwaFlow ESP32 flow node
  - YF-S201 hall-effect flow sensor on GPIO 27 (pulse output, 5 V supply, signal through a divider or level shifter)
  - 0–1.2 MPa (0–12 bar) pressure transducer, 0.5–4.5 V output, scaled to the ESP32 ADC with a 10k/20k divider on GPIO 34
  Posts flow (L/min) and pressure (bar) to POST /api/ingest every 10 s with the X-Device-Token header.

  YF-S201: pulse frequency (Hz) ≈ 7.5 × flow (L/min). Calibrate FLOW_PULSES_PER_LPM against a bucket test for your pipe.
  Readings are labelled "device" by the server and go through the same rule-based detection as simulated data.
*/
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include "secrets.h"

constexpr int FLOW_PIN = 27;
constexpr int PRESSURE_PIN = 34;
constexpr float FLOW_PULSES_PER_LPM = 7.5f;   // Hz per L/min, from the YF-S201 datasheet
constexpr float DIVIDER_RATIO = 1.5f;         // 10k over 20k: sensor volts = ADC volts × 1.5
constexpr float SENSOR_V_MIN = 0.5f, SENSOR_V_MAX = 4.5f, SENSOR_BAR_MAX = 12.0f;
constexpr uint32_t REPORT_MS = 10000;

volatile uint32_t pulses = 0;
void IRAM_ATTR onPulse() { pulses++; }

float readPressureBar() {
  uint32_t mv = 0;
  for (int i = 0; i < 16; i++) mv += analogReadMilliVolts(PRESSURE_PIN);
  float volts = (mv / 16.0f) / 1000.0f * DIVIDER_RATIO;
  float bar = (volts - SENSOR_V_MIN) / (SENSOR_V_MAX - SENSOR_V_MIN) * SENSOR_BAR_MAX;
  return bar < 0 ? 0 : bar;
}

void connectWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) delay(250);
}

bool postReadings(float flowLpm, float pressureBar) {
  connectWifi();
  if (WiFi.status() != WL_CONNECTED) return false;
  WiFiClientSecure client;
  // For a pilot you may pin the API's root CA with client.setCACert(...). setInsecure() skips certificate checks: test benches only.
  client.setInsecure();
  HTTPClient http;
  http.begin(client, String(LIWAFLOW_API) + "/api/ingest");
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Token", DEVICE_TOKEN);
  char body[160];
  snprintf(body, sizeof(body), "{\"readings\":[{\"metric\":\"flow\",\"value\":%.2f},{\"metric\":\"pressure\",\"value\":%.3f}]}", flowLpm, pressureBar);
  int status = http.POST(body);
  http.end();
  Serial.printf("POST /api/ingest -> %d (flow %.2f L/min, pressure %.2f bar)\n", status, flowLpm, pressureBar);
  return status == 202;
}

void setup() {
  Serial.begin(115200);
  pinMode(FLOW_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(FLOW_PIN), onPulse, FALLING);
  analogSetPinAttenuation(PRESSURE_PIN, ADC_11db);
  connectWifi();
}

void loop() {
  static uint32_t last = millis();
  if (millis() - last < REPORT_MS) { delay(50); return; }
  uint32_t elapsed = millis() - last;
  last = millis();
  noInterrupts();
  uint32_t count = pulses;
  pulses = 0;
  interrupts();
  float hz = count / (elapsed / 1000.0f);
  float flowLpm = hz / FLOW_PULSES_PER_LPM;
  postReadings(flowLpm, readPressureBar());
}
