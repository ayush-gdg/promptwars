// Brief §4.3 / §5: money is handled in integer minor units, splits support
// equal and exact modes, and the parts must always add up to the whole.
// Invariants here are covered by tests/logic.test.ts.

/**
 * Splits an integer total into stable equal shares whose sum equals the total.
 * @param totalMinor Total in integer minor units.
 * @param participantIds Member ids; de-duplicated and sorted for stability.
 */
export function splitMinor(
  totalMinor: number,
  participantIds: string[],
): Record<string, number> {
  const ids = [...new Set(participantIds)].sort();
  if (ids.length === 0) throw new Error('Cannot split among zero people');
  const total = Math.round(totalMinor);
  const base = Math.floor(total / ids.length);
  const remainder = total - base * ids.length;
  const shares: Record<string, number> = {};
  for (const id of ids) shares[id] = base;
  // All equal shares have identical fractional remainders, so a stable
  // id-based tie-break makes the distribution deterministic for everyone.
  for (let i = 0; i < remainder; i += 1) shares[ids[i % ids.length]] += 1;
  const sum = Object.values(shares).reduce((a, b) => a + b, 0);
  if (sum !== total)
    throw new Error(`Split invariant failed: ${sum} != ${total}`);
  return shares;
}

// Exact splits can be entered inconsistently; push the residual onto the
// largest share so the split always sums to the expense total.
export function normalizeExact(
  exact: Record<string, number>,
  totalMinor: number,
): Record<string, number> {
  const ids = Object.keys(exact);
  if (ids.length === 0) throw new Error('Cannot split among zero people');
  const result: Record<string, number> = {};
  for (const id of ids) result[id] = Math.round(exact[id] ?? 0);
  const sum = Object.values(result).reduce((a, b) => a + b, 0);
  const residual = Math.round(totalMinor) - sum;
  if (residual !== 0) {
    const largest = ids.reduce(
      (best, id) => (result[id] > result[best] ? id : best),
      ids[0],
    );
    result[largest] += residual;
  }
  const finalSum = Object.values(result).reduce((a, b) => a + b, 0);
  if (finalSum !== Math.round(totalMinor))
    throw new Error('Exact split invariant failed');
  return result;
}
