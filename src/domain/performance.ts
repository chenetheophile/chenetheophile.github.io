import type { AppState, Cents, YearMonth } from './types';
import { computeMonthSummary } from './summary';
import { monthEnvelopes } from './envelopes';
import { addMonths, monthIndex, yearOf } from './month';
import { savingsTargets, savingsRealCumulative } from './savings';

// ---------------------------------------------------------------------------
// PerformanceIndicators
// ---------------------------------------------------------------------------

export interface PerformanceIndicators {
  /** Σ budgets of active envelopes in `ym`; 'unclassified' counts as 0. */
  plannedTotal: Cents;
  /** Variable expenses of `ym` (= summary.variableExpenses). */
  spentTotal: Cents;
  /** plannedTotal − spentTotal */
  plannedVsSpent: Cents;
  /** gap = budget − spent per envelope. */
  perEnvelope: Array<{ name: string; gap: Cents }>;
  /** Month-over-month change in variable expenses. */
  evolution: { diff: Cents; pct: number | null };
  /** real − target for the month of `ym` when both exist, otherwise null. */
  overdraftGap: Cents | null;
  /** Cumulative real savings − cumulative target at month N when a target
   *  exists, otherwise null. */
  savingsGap: Cents | null;
}

// ---------------------------------------------------------------------------
// performanceIndicators
// ---------------------------------------------------------------------------

/**
 * Computes performance indicators for a given month.
 *
 * Rules (design §Performance, 15.x):
 *
 * plannedTotal
 *   = Σ amountFor(envelope.versions, ym) for every active envelope except
 *     'unclassified' (which always contributes 0).
 *
 * spentTotal = variableExpenses(ym)   (from computeMonthSummary)
 *
 * plannedVsSpent = plannedTotal − spentTotal
 *
 * perEnvelope
 *   = one entry per active envelope with gap = budget − spent.
 *   The 'unclassified' envelope is included with its real gap (budget = 0).
 *
 * evolution.diff = D(ym) − D(ym−1)   where D = variableExpenses
 * evolution.pct  = round(diff / D(ym−1) × 100)  or null if D(ym−1) = 0
 *
 * overdraftGap
 *   = realBalances[month] − overdraftTargets[month]
 *     for year = yearOf(ym), month = monthIndex(ym),
 *     if both values are defined in state.years[year]; else null.
 *
 * savingsGap
 *   = savingsRealCumulative[N−1] − savingsTargets[N−1]
 *     for N = monthIndex(ym), when savingsTargets is non-null and the
 *     cumulative real value is non-null; else null.
 *
 * Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6
 */
export function performanceIndicators(
  state: AppState,
  ym: YearMonth,
): PerformanceIndicators {
  // -------------------------------------------------------------------------
  // 1. Month summary (gives us variableExpenses and remaining)
  // -------------------------------------------------------------------------
  const summary = computeMonthSummary(state, ym);
  const spentTotal = summary.variableExpenses;

  // -------------------------------------------------------------------------
  // 2. Envelope-level data
  // -------------------------------------------------------------------------
  const envelopeRows = monthEnvelopes(state, ym);

  // plannedTotal: sum budgets, unclassified counts as 0
  let plannedTotal: Cents = 0;
  const perEnvelope: Array<{ name: string; gap: Cents }> = [];

  for (const { envelope, metrics } of envelopeRows) {
    if (envelope.id !== 'unclassified') {
      plannedTotal += metrics.budget;
    }
    perEnvelope.push({ name: envelope.name, gap: metrics.gap });
  }

  const plannedVsSpent = plannedTotal - spentTotal;

  // -------------------------------------------------------------------------
  // 3. Evolution vs previous month
  // -------------------------------------------------------------------------
  const prevYm = addMonths(ym, -1);
  const prevSummary = computeMonthSummary(state, prevYm);
  const prevVariableExpenses = prevSummary.variableExpenses;

  const diff = spentTotal - prevVariableExpenses;
  const pct =
    prevVariableExpenses === 0
      ? null
      : Math.round((diff / prevVariableExpenses) * 100);

  const evolution = { diff, pct };

  // -------------------------------------------------------------------------
  // 4. Overdraft gap for the month
  // -------------------------------------------------------------------------
  const year = yearOf(ym);
  const month = monthIndex(ym);
  const yearGoals = state.years[String(year)];

  let overdraftGap: Cents | null = null;
  if (
    yearGoals !== undefined &&
    yearGoals.overdraftTargets[month] !== undefined &&
    yearGoals.realBalances[month] !== undefined
  ) {
    overdraftGap = yearGoals.realBalances[month] - yearGoals.overdraftTargets[month];
  }

  // -------------------------------------------------------------------------
  // 5. Savings gap at month N
  // -------------------------------------------------------------------------
  let savingsGap: Cents | null = null;
  if (yearGoals !== undefined) {
    const targets = savingsTargets(yearGoals);
    if (targets !== null) {
      const realCumul = savingsRealCumulative(yearGoals);
      const idx = month - 1; // 0-based index
      const realAtN = realCumul[idx];
      const targetAtN = targets[idx];
      if (realAtN !== null) {
        savingsGap = realAtN - targetAtN;
      }
    }
  }

  return {
    plannedTotal,
    spentTotal,
    plannedVsSpent,
    perEnvelope,
    evolution,
    overdraftGap,
    savingsGap,
  };
}
