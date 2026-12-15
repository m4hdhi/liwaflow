type Reading = Pick<HTMLInputElement, "value" | "min" | "max" | "step"> & { validity: Partial<ValidityState> };

/** What is wrong with a number field, in words a field worker can act on, or null when it can be saved. */
export function numberProblem({ value, min, max, step, validity }: Reading, name: string, example: string): string | null {
  if (validity.badInput) return `Enter ${name} as a number, for example ${example}.`;
  if (validity.valueMissing) return `Enter ${name}, for example ${example}.`;
  if (validity.rangeUnderflow) return `${value} is too low. The lowest value is ${min}.`;
  if (validity.rangeOverflow) return `${value} is too high. The highest value is ${max}.`;
  if (validity.stepMismatch) {
    const decimals = step.split(".")[1]?.length ?? 0;
    return decimals
      ? `${value} has too many decimals. Use up to ${decimals}, for example ${example}.`
      : `${value} has decimals. Enter a whole number, for example ${example}.`;
  }
  return null;
}
