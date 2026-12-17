export function roundCurrency(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function reconcileDisplayedBreakdown(values: number[], total: number) {
  const cents = values.map((value) => Math.max(0, Math.round((value + Number.EPSILON) * 100)));
  if (cents.length === 0) return cents;

  const targetCents = Math.max(0, Math.round((total + Number.EPSILON) * 100));
  let difference = targetCents - cents.reduce((sum, value) => sum + value, 0);

  if (difference > 0) {
    const largestValueIndex = cents.indexOf(Math.max(...cents));
    cents[largestValueIndex] += difference;
  } else if (difference < 0) {
    const largestFirst = cents
      .map((value, index) => ({ value, index }))
      .sort((left, right) => right.value - left.value);
    difference = Math.abs(difference);
    for (const item of largestFirst) {
      const reduction = Math.min(item.value, difference);
      cents[item.index] -= reduction;
      difference -= reduction;
      if (difference === 0) break;
    }
  }

  return cents.map((value) => value / 100);
}
