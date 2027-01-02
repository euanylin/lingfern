// Ignore floating-point noise at whole-minute and growth thresholds.
export function nearInteger(value: number) {
  const nearest = Math.round(value);
  return Math.abs(value - nearest) <= Number.EPSILON * Math.abs(value) ? nearest : value;
}

export function measuredSum(values: number[]) {
  let total = 0, carry = 0;
  for (const value of values) {
    const adjusted = value - carry;
    const next = total + adjusted;
    carry = (next - total) - adjusted;
    total = next;
  }
  return nearInteger(total);
}
