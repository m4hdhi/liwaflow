type Reading = {
  label: string;
  unit: string;
  baseline: number;
  samples: readonly (number | null)[];
};

type Scenario = {
  title: string;
  zone: string;
  readings: readonly Reading[];
  explanation: string;
  inspection: string;
  next: string;
};

export const scenarios: readonly Scenario[] = [
  { title: "Normal irrigation", zone: "A", readings: [
    { label: "Flow", unit: "L/min", baseline: 22, samples: [21, 22, 23, 22, 22] },
    { label: "Pressure", unit: "bar", baseline: 2.4, samples: [2.4, 2.3, 2.4, 2.5, 2.4] },
  ], explanation: "Readings finish near this zone’s example baseline.", inspection: "Continue the routine field walk.", next: "Log the cycle as a baseline reference." },
  { title: "Possible pipe leakage", zone: "C", readings: [
    { label: "Flow", unit: "L/min", baseline: 22, samples: [22, 23, 27, 31, 34] },
    { label: "Pressure", unit: "bar", baseline: 2.4, samples: [2.4, 2.3, 2, 1.7, 1.4] },
  ], explanation: "Higher flow and lower pressure suggest a leak or another hydraulic abnormality. Zone flow deviation is distinct from leakage measured at a joint.", inspection: "Check pump and valve state, then inspect J-04 and measure any leakage at the fitting.", next: "Repeat the joint measurement after repair under comparable conditions." },
  { title: "Possible pipe blockage", zone: "B", readings: [
    { label: "Flow", unit: "L/min", baseline: 24, samples: [24, 23, 21, 18, 15] },
    { label: "Upstream pressure", unit: "bar", baseline: 2.3, samples: [2.3, 2.3, 2.5, 2.6, 2.7] },
  ], explanation: "Lower flow and higher upstream pressure suggest a possible restriction.", inspection: "Check filter condition and valve position. Compare upstream and downstream pressure.", next: "Record whether field observations confirm a restriction." },
  { title: "Sensor malfunction", zone: "H", readings: [
    { label: "Flow", unit: "L/min", baseline: 15, samples: [15, 15, null, 16, null] },
    { label: "Pressure", unit: "bar", baseline: 2.2, samples: [2.2, 2.2, 2.1, 2.2, 2.2] },
  ], explanation: "Intermittent flow readings could indicate a device or communications problem. The current flow is unknown.", inspection: "Check the meter, battery, signal and timestamps. Confirm flow independently in the field.", next: "Mark the flow channel unavailable until it passes a repeat check." },
  { title: "Low soil moisture", zone: "E", readings: [
    { label: "Root-zone moisture", unit: "% VWC", baseline: 26, samples: [24, 22, 19, 15, 12] },
  ], explanation: "The example probe is below its local baseline. Emitter coverage or probe placement could contribute.", inspection: "Check wetting patterns and confirm moisture at a representative location.", next: "Review the result with the irrigation lead before changing schedules." },
  { title: "Elevated soil EC", zone: "G", readings: [
    { label: "Soil EC", unit: "dS/m", baseline: 2.1, samples: [2.1, 2.2, 2.5, 2.8, 3.1] },
    { label: "Root-zone moisture", unit: "% VWC", baseline: 24, samples: [25, 24, 24, 23, 24] },
  ], explanation: "EC can change with dissolved salts, moisture, temperature and probe conditions.", inspection: "Check calibration and arrange representative soil and irrigation-water measurements.", next: "Review readings with an agronomist before changing irrigation." },
];

export const research = {
  programme: "https://www.wam.ae/en/article/c3nydl9-adafsa-launches-water-smart-agriculture-programme",
  meters: "https://www.doe.gov.ae/en/Media-Centre/News/Abu-Dhabi-Department-of-Energy-and-Abu-Dhabi-Agriculture-and-Food-Safety-Authority-Launch",
  wells: "https://www.wam.ae/en/article/bmt9o2g-ead-launches-groundwater-well-preservation",
  waterDay: "https://www.wam.ae/en/article/bzbytmm-abu-dhabi-drives-water-sustainability-through",
  netafim: "https://www.netafim.com/en/digital-farming/",
  wiseconn: "https://wiseconn.com/integrations/",
  hydro: "https://www.mdpi.com/1424-8220/26/10/3010",
};

export const budget = [
  { day: "Mon", planned: 2.6, observed: 2.5 },
  { day: "Tue", planned: 2.6, observed: 2.7 },
  { day: "Wed", planned: 2.6, observed: 2.9 },
  { day: "Thu", planned: 2.6, observed: 2.8 },
  { day: "Fri", planned: 2.6, observed: 3.0 },
  { day: "Sat", planned: 2.6, projected: 2.8 },
  { day: "Sun", planned: 2.6, projected: 3.0 },
] as const;
