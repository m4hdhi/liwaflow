export const zones = [
  { id: "A", crop: "Medjool", flow: 22, pressure: 2.4, moisture: 28, status: "No reported issue" },
  { id: "B", crop: "Khalas", flow: 24, pressure: 2.3, moisture: 26, status: "No reported issue" },
  { id: "C", crop: "Medjool", flow: 34, pressure: 1.4, moisture: 39, status: "Possible leak", cause: "Higher flow and lower pressure than the illustrative baseline could indicate a leak.", inspection: "Inspect joint J-04 and compare with the zone baseline of 22 L/min at 2.4 bar.", history: "Earlier cycle: pressure dropped under comparable pump settings. Previous visit: J-04 inspected after a similar drop." },
  { id: "D", crop: "Barhi", flow: 20, pressure: 2.4, moisture: 27, status: "No reported issue" },
  { id: "E", crop: "Khalas", flow: 18, pressure: 2.1, moisture: 12, status: "Low moisture example", cause: "Uneven emitter coverage is one possible explanation.", inspection: "Check emitter coverage and confirm the reading with a field observation.", history: "Earlier cycle: worker noted uneven wetting at the row edge." },
  { id: "F", crop: "Vegetables", flow: 16, pressure: 2.2, moisture: 29, status: "No reported issue" },
  { id: "G", crop: "Date palms", flow: 22, pressure: 2.3, moisture: 24, status: "Elevated soil EC flag", cause: "Dissolved salts or probe conditions could influence the reading.", inspection: "Verify probe calibration and review soil and water samples with an agronomist.", history: "Earlier cycle: elevated EC flagged for follow-up." },
  { id: "H", crop: "New plantation", flow: 15, pressure: 2.2, moisture: 25, status: "No reported issue" },
] as const;

export const sources = {
  ead: "https://www.ead.gov.ae/-/media/Project/EAD/EAD/Biodiversity/ADSOE-2024.pdf#page=47",
  soil: "https://www.ead.gov.ae/-/media/Project/EAD/EAD/Biodiversity/ADSOE-2024.pdf#page=34",
  thingsboard: "https://thingsboard.io/iot-hub/solution-templates/smart-irrigation/",
};

export const equipment = [
  { key: "flow", purpose: "Flow", model: "Dragino SW3L-LB", description: "Track water volume through a compatible meter.", url: "https://wiki.dragino.com/docs/LoRaWAN-End-Node/flow-pressure-weight-sensors/sw3l-lb/" },
  { key: "flow", purpose: "Line metering", model: "Netafim Octave Ultrasonic", description: "Meter a larger irrigation line after checking the size, flow range and available outputs.", url: "https://www.netafim.com/en/products-and-solutions/product-offering/" },
  { key: "pressure", purpose: "Pressure", model: "Milesight EM500-PP", description: "Compare pipe pressure against the zone baseline.", url: "https://www.milesight.com/iot/product/lorawan-sensor/em500-pp" },
  { key: "soil", purpose: "Soil", model: "SenseCAP S2105", description: "Read soil moisture, temperature and electrical conductivity.", url: "https://www.seeedstudio.com/SenseCAP-S2105-LoRaWAN-Soil-Temperature-Moisture-and-EC-Sensor-p-5358.html" },
  { key: "tank", purpose: "Tank level", model: "Milesight EM500-SWL", description: "Observe changes in a tank’s water level.", url: "https://www.milesight.com/iot/product/lorawan-sensor/em500-swl" },
  { key: "gateway", purpose: "Equipment connection", model: "Milesight UC300", description: "Connect compatible equipment inputs. Select connectivity and a network server appropriate to the device variant.", url: "https://www.milesight.com/iot/product/iot-controller/uc300" },
] as const;
