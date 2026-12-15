# ESP32 flow node (prototype)

A low-cost node that sends zone **flow** and **line pressure** to LiwaFlow. It is a prototype for pilots; it has not been field-validated.

| Part | Notes |
| --- | --- |
| ESP32 dev board | Wi-Fi; any ESP32-WROOM board |
| YF-S201 flow sensor | Hall pulses, ~7.5 Hz per L/min, 1–30 L/min; check it suits the zone's flow and pipe size |
| 0–1.2 MPa pressure transducer | 0.5–4.5 V output, 5 V supply |
| 10 kΩ + 20 kΩ resistors | Divider so 4.5 V becomes ≤ 3 V at the ADC |

**Wiring:** flow signal to GPIO 27 through a level shifter or divider, pressure signal through the divider to GPIO 34, and a common ground.

## Setup

1. In the portal, open **Devices**, register a device for the zone, and copy the token (it is shown once).
2. Copy `secrets.example.h` to `secrets.h` and fill in Wi-Fi, the API URL and the token. `secrets.h` is git-ignored.
3. Flash `esp32-flow-node.ino` with the Arduino IDE (ESP32 core 3.x).
4. The device posts every 10 s. Readings appear on the twin as `device` data, and the device's "last seen" time updates.

Test without hardware:

```bash
curl -X POST "$API/api/ingest" -H "Content-Type: application/json" -H "X-Device-Token: $TOKEN" \
  -d '{"readings":[{"metric":"flow","value":21.8},{"metric":"pressure","value":2.35}]}'
```

**Calibration:** run a bucket test (collect water for 60 s at the sensor) and adjust `FLOW_PULSES_PER_LPM`. Zero the pressure reading with the line depressurised. Treat early readings as unverified until a baseline is established.
