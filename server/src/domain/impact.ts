/** Water-saving formulas from docs/PRODUCT.md ("Impact methodology"). */

export function leakRateLpm(collectedMl: number, seconds: number) {
  if (!Number.isFinite(collectedMl) || collectedMl < 0) throw new RangeError("Collected volume must be zero or more.");
  if (!Number.isFinite(seconds) || seconds <= 0) throw new RangeError("Measurement duration must be greater than zero.");
  return (collectedMl / 1000) * (60 / seconds);
}

export type ImpactInput = { before: number; after: number; minutes: number; cycles: number };

export type ImpactResult = {
  beforeDaily: number;
  afterDaily: number;
  daily: number;
  monthly: number;
  annual: number;
  reduction: number | null;
};

export function projectImpact({ before, after, minutes, cycles }: ImpactInput): ImpactResult {
  if (![before, after, minutes, cycles].every(value => Number.isFinite(value) && value >= 0)) {
    throw new RangeError("Inputs must be finite numbers of zero or more.");
  }
  if (!Number.isInteger(cycles)) throw new RangeError("Cycles per day must be a whole number.");
  const dailyMinutes = minutes * cycles;
  if (dailyMinutes > 1440) throw new RangeError("Irrigation cannot exceed 1,440 minutes per day.");
  const beforeDaily = before * dailyMinutes;
  const afterDaily = after * dailyMinutes;
  const daily = (before - after) * dailyMinutes;
  const r = (value: number) => Math.round(value * 100) / 100;
  return {
    beforeDaily: r(beforeDaily),
    afterDaily: r(afterDaily),
    daily: r(daily),
    monthly: r(daily * 30),
    annual: r(daily * 365),
    reduction: before > 0 ? r(((before - after) / before) * 100) : null,
  };
}

export type MeasurementConditions = { pressureBar: number | null; pumpState: string; valveState: string };

/** Measurements are comparable when pump/valve states match and pressure is within tolerance. */
export function compareConditions(before: MeasurementConditions, after: MeasurementConditions, toleranceBar: number) {
  const reasons: string[] = [];
  if (before.pumpState !== after.pumpState) reasons.push(`Pump state differs (${before.pumpState} → ${after.pumpState}).`);
  if (before.valveState !== after.valveState) reasons.push(`Valve state differs (${before.valveState} → ${after.valveState}).`);
  if (before.pressureBar == null || after.pressureBar == null) reasons.push("Line pressure was not recorded for both measurements.");
  else if (Math.abs(before.pressureBar - after.pressureBar) > toleranceBar + 1e-9) {
    reasons.push(`Pressure differs by ${Math.abs(before.pressureBar - after.pressureBar).toFixed(2)} bar (tolerance ${toleranceBar} bar).`);
  }
  return { comparable: reasons.length === 0, reasons };
}
