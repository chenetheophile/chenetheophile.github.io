import type { Cents, YearGoals } from './types';

/**
 * Computes the effective annual savings target.
 * - Returns `savingsAnnual` if defined.
 * - Otherwise returns 12 × `savingsMonthly` if defined.
 * - Otherwise returns `undefined`.
 */
export function effectiveAnnualTarget(goals: YearGoals): Cents | undefined {
  if (goals.savingsAnnual !== undefined) {
    return goals.savingsAnnual;
  }
  if (goals.savingsMonthly !== undefined) {
    return 12 * goals.savingsMonthly;
  }
  return undefined;
}

/**
 * Returns 12 cumulative savings targets (index 0 = month 1, index 11 = month 12),
 * or `null` if no savings objective is defined.
 *
 * Month N target:
 * - N × savingsMonthly  if savingsMonthly is defined
 * - round(N × annual / 12)  otherwise
 */
export function savingsTargets(goals: YearGoals): Cents[] | null {
  const annual = effectiveAnnualTarget(goals);
  if (annual === undefined) {
    return null;
  }

  const targets: Cents[] = [];
  for (let n = 1; n <= 12; n++) {
    if (goals.savingsMonthly !== undefined) {
      targets.push(n * goals.savingsMonthly);
    } else {
      targets.push(Math.round((n * annual) / 12));
    }
  }
  return targets;
}

/**
 * Returns 12 entries of cumulative real savings (index 0 = month 1 … index 11 = month 12).
 * - Months before the last entered month that have no entry count as 0.
 * - Entries after the last entered month are `null`.
 * - If no month has been entered, all 12 entries are `null`.
 */
export function savingsRealCumulative(goals: YearGoals): Array<Cents | null> {
  // Find the highest month index (1-based) that has a real entry.
  let lastEnteredMonth = 0;
  for (let m = 1; m <= 12; m++) {
    if (goals.savingsReal[m] !== undefined) {
      lastEnteredMonth = m;
    }
  }

  const result: Array<Cents | null> = [];
  let cumulative = 0;

  for (let m = 1; m <= 12; m++) {
    if (m > lastEnteredMonth) {
      result.push(null);
    } else {
      const monthValue = goals.savingsReal[m] ?? 0;
      cumulative += monthValue;
      result.push(cumulative);
    }
  }

  return result;
}

/**
 * Returns savings progress metrics, or `null` if no annual target is defined.
 *
 * - `cumulative`: total real savings accumulated (sum over all entered months, missing = 0)
 * - `remaining`: max(0, annual − cumulative)
 * - `pct`: round(cumulative / annual × 100), 0 if annual = 0
 * - `barPct`: clamp(pct, 0, 100)
 */
export function savingsProgress(
  goals: YearGoals,
): { cumulative: Cents; remaining: Cents; pct: number; barPct: number } | null {
  const annual = effectiveAnnualTarget(goals);
  if (annual === undefined) {
    return null;
  }

  // Sum all real entries (missing months count as 0)
  let cumulative = 0;
  for (let m = 1; m <= 12; m++) {
    cumulative += goals.savingsReal[m] ?? 0;
  }

  const remaining = Math.max(0, annual - cumulative);
  const pct = annual === 0 ? 0 : Math.round((cumulative / annual) * 100);
  const barPct = Math.min(100, Math.max(0, pct));

  return { cumulative, remaining, pct, barPct };
}
