import type { AppState, YearMonth } from './types';
import { addMonths, monthsBetween } from './month';
import { balancesFor } from './chain';
import type { MonthBalances } from './chain';
import { chartWindow, pointStatus } from './window';
import type { TrackingPoint } from './window';
import { monthIncome } from './summary';

export type ExitProjection =
  | { kind: 'noOverdraft' }
  | { kind: 'notEstimable' }
  | { kind: 'date'; ym: YearMonth };

/**
 * Tracking points for the overdraft chart: entered target, real forecast
 * balance from the chain, and previous month's income.
 *
 * Requirements: 11.2, 11.3, 11.5, 11.6
 */
export function overdraftPoints(
  state: AppState,
  chain: Map<YearMonth, MonthBalances>,
  months: YearMonth[],
): TrackingPoint[] {
  return months.map((ym) => {
    const year = ym.slice(0, 4);
    const month = Number(ym.slice(5, 7));
    const target = state.years[year]?.overdraftTargets[month] ?? null;
    const real = balancesFor(chain, ym)?.forecast ?? null;
    return {
      ym,
      target,
      real,
      status: pointStatus(real, target),
      previousIncome: monthIncome(state, addMonths(ym, -1)),
    };
  });
}

/**
 * Linear projection of the overdraft exit over the 12 months ending at
 * `selected`. k = ceil(-rn * d / (rn - r1)), computed with integers only.
 *
 * Requirements: 11.7, 11.8, 11.9
 */
export function exitProjection(
  chain: Map<YearMonth, MonthBalances>,
  selected: YearMonth,
): ExitProjection {
  const pts: Array<{ ym: YearMonth; r: number }> = [];
  for (const ym of chartWindow(selected, 12)) {
    const b = balancesFor(chain, ym);
    if (b !== null) pts.push({ ym, r: b.forecast });
  }

  const last = pts[pts.length - 1];
  if (last === undefined || last.ym !== selected) return { kind: 'notEstimable' };

  const rn = last.r;
  if (rn >= 0) return { kind: 'noOverdraft' };

  const first = pts[0];
  if (pts.length < 2 || rn <= first.r) return { kind: 'notEstimable' };

  const d = monthsBetween(first.ym, last.ym);
  const num = -rn * d;
  const den = rn - first.r;
  // num >= 0, den > 0: integer ceiling
  const k = Math.floor((num + den - 1) / den);
  return { kind: 'date', ym: addMonths(selected, k) };
}
