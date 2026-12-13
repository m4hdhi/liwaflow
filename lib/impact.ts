export const referenceScenario = {
  before: 1.2,
  after: 0.1,
  minutes: 60,
  cycles: 2,
};

export function calculateImpact({ before, after, minutes, cycles }: typeof referenceScenario) {
  if (![before, after, minutes, cycles].every(value => Number.isFinite(value) && value >= 0)) {
    return { error: "Enter a finite number of zero or more in each field." } as const;
  }
  if (!Number.isInteger(cycles)) {
    return { error: "Enter a whole number of cycles per day." } as const;
  }
  const dailyMinutes = minutes * cycles;
  if (dailyMinutes > 1440) {
    return { error: "Your irrigation schedule cannot exceed 1,440 minutes per day." } as const;
  }

  const beforeDaily = before * dailyMinutes;
  const afterDaily = after * dailyMinutes;
  const daily = (before - after) * dailyMinutes;
  const monthly = daily * 30;
  const annual = daily * 365;
  const reduction = before > 0 ? ((before - after) / before) * 100 : null;
  if (![beforeDaily, afterDaily, monthly, annual, reduction ?? 0].every(Number.isFinite)) {
    return { error: "These inputs exceed the calculator’s range." } as const;
  }

  return { beforeDaily, afterDaily, daily, monthly, annual, reduction };
}
