import type { AppState, Cents, YearGoals, YearMonth } from './types';
import { addMonths, monthIndex, yearOf } from './month';
import { monthIncome } from './summary';
import { pointStatus, type TrackingPoint } from './window';

/** Annual target: `savingsAnnual`, else 12 × `savingsMonthly`, else undefined. */
export function effectiveAnnualTarget(goals: YearGoals | undefined): Cents | undefined {
  if (!goals) return undefined;
  if (goals.savingsAnnual !== undefined) return goals.savingsAnnual;
  if (goals.savingsMonthly !== undefined) return 12 * goals.savingsMonthly;
  return undefined;
}

/** Monthly target: `savingsMonthly`, else round(`savingsAnnual` / 12), else undefined. */
export function monthlySavingsTarget(goals: YearGoals | undefined): Cents | undefined {
  if (!goals) return undefined;
  if (goals.savingsMonthly !== undefined) return goals.savingsMonthly;
  if (goals.savingsAnnual !== undefined) return Math.round(goals.savingsAnnual / 12);
  return undefined;
}

/** One tracking point per month: monthly target, real savings, status, previous month's income. */
export function savingsPoints(state: AppState, months: YearMonth[]): TrackingPoint[] {
  return months.map((ym) => {
    const goals: YearGoals | undefined = state.years[String(yearOf(ym))];
    const t = monthlySavingsTarget(goals);
    const target = t === undefined ? null : t;
    const r = goals?.savingsReal[monthIndex(ym)];
    const real = r === undefined ? null : r;
    return {
      ym,
      target,
      real,
      status: pointStatus(real, target),
      previousIncome: monthIncome(state, addMonths(ym, -1)),
    };
  });
}

/** Annual savings progress, or null without any target. */
export function savingsProgress(
  goals: YearGoals | undefined,
): { total: Cents; remaining: Cents; pct: number; barPct: number } | null {
  const annual = effectiveAnnualTarget(goals);
  if (annual === undefined || !goals) return null;

  let total = 0;
  for (let m = 1; m <= 12; m++) total += goals.savingsReal[m] ?? 0;

  const remaining = Math.max(0, annual - total);
  const pct = annual === 0 ? 0 : Math.round((total / annual) * 100);
  const barPct = Math.min(100, Math.max(0, pct));
  return { total, remaining, pct, barPct };
}
