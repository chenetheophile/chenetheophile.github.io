import { addMonths } from './month';
import type { Cents, YearGoals, YearMonth } from './types';

export type ExitProjection =
  | { kind: 'noOverdraft' }
  | { kind: 'notEstimable' }
  | { kind: 'date'; ym: YearMonth };

/**
 * Returns an array of 12 entries (months 1..12) with the overdraft target and
 * real balance for each month. Missing values are represented as `null`.
 */
export function overdraftSeries(
  goals: YearGoals,
): Array<{ month: number; target: Cents | null; real: Cents | null }> {
  const result: Array<{ month: number; target: Cents | null; real: Cents | null }> = [];
  for (let m = 1; m <= 12; m++) {
    const target = goals.overdraftTargets[m] !== undefined ? goals.overdraftTargets[m] : null;
    const real = goals.realBalances[m] !== undefined ? goals.realBalances[m] : null;
    result.push({ month: m, target, real });
  }
  return result;
}

/**
 * Returns the gap (real − target) for the most recent month in the year that
 * has both a real balance and a target. Returns `null` if no such month exists.
 */
export function latestGap(goals: YearGoals): { month: number; gap: Cents } | null {
  let latestMonth: number | null = null;
  let latestGapValue: Cents = 0;

  for (let m = 1; m <= 12; m++) {
    if (goals.overdraftTargets[m] !== undefined && goals.realBalances[m] !== undefined) {
      latestMonth = m;
      latestGapValue = goals.realBalances[m] - goals.overdraftTargets[m];
    }
  }

  if (latestMonth === null) return null;
  return { month: latestMonth, gap: latestGapValue };
}

/**
 * Projects when the overdraft will end based on a linear extrapolation of the
 * real balance trend across the year.
 *
 * Let R be the list of months with a real balance entered, (m₁, r₁) the first
 * and (mₙ, rₙ) the last:
 * - If rₙ >= 0 → noOverdraft
 * - Else if n < 2 or rₙ <= r₁ → notEstimable
 * - Else: k = ceil(−rₙ × (mₙ − m₁) / (rₙ − r₁)), result is addMonths(`${year}-${mₙ}`, k)
 */
export function exitProjection(year: number, goals: YearGoals): ExitProjection {
  // Collect months with a real balance, in ascending order
  const months: Array<{ m: number; r: Cents }> = [];
  for (let m = 1; m <= 12; m++) {
    if (goals.realBalances[m] !== undefined) {
      months.push({ m, r: goals.realBalances[m] });
    }
  }

  if (months.length === 0) {
    return { kind: 'notEstimable' };
  }

  const first = months[0];
  const last = months[months.length - 1];

  const rn = last.r;
  const r1 = first.r;
  const mn = last.m;
  const m1 = first.m;

  // If the latest real balance is non-negative: no overdraft
  if (rn >= 0) {
    return { kind: 'noOverdraft' };
  }

  // Not enough data or non-improving trend
  const n = months.length;
  if (n < 2 || rn <= r1) {
    return { kind: 'notEstimable' };
  }

  // k = ceil(−rₙ × (mₙ − m₁) / (rₙ − r₁)), computed with integers to avoid rounding errors
  // rₙ < 0, rₙ > r₁ so (rₙ − r₁) > 0 and −rₙ > 0, meaning k > 0
  const numerator = -rn * (mn - m1);   // positive integer (rn < 0)
  const denominator = rn - r1;         // positive (rn > r1)

  // Integer ceiling: ceil(a / b) = floor((a + b - 1) / b) when a, b > 0
  const k = Math.floor((numerator + denominator - 1) / denominator);

  // Build the YearMonth for mₙ in the given year, then add k months
  const lastMonthStr = `${String(year).padStart(4, '0')}-${String(mn).padStart(2, '0')}` as YearMonth;
  const ym = addMonths(lastMonthStr, k);

  return { kind: 'date', ym };
}
