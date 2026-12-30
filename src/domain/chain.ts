import type { AppState, Cents, YearMonth } from './types';
import { addMonths } from './month';
import { attachedMonth, buildPeriodIndex } from './period';
import { isEnvelopeActive } from './envelopes';
import { amountFor } from './versions';

// ---------------------------------------------------------------------------
// MonthBalances
// ---------------------------------------------------------------------------

export interface MonthBalances {
  opening: Cents;
  actual: Cents;
  forecast: Cents;
}

// ---------------------------------------------------------------------------
// computeBalanceChain
// ---------------------------------------------------------------------------

/**
 * Computes the balance chain from initialMonth up to `until` (inclusive).
 *
 * Rules (design §Chaîne des soldes, Requirements 7.1–7.4, 7.6, 7.8):
 *   - If initialBalance or initialMonth is absent from state.settings, or if
 *     until < initialMonth, return an empty Map.
 *   - Otherwise iterate ym from initialMonth to until:
 *       opening(initialMonth) = initialBalance
 *       opening(ym)           = forecast(ym − 1)   for every subsequent month
 *       actual  = opening + income(ym) − expenses(ym)
 *       forecast = actual − Σ remaining of active envelopes in ym
 *   - income(ym)    = sum of 'income' transactions dated in ym
 *   - expenses(ym)  = sum of 'expense' transactions dated in ym
 *   - remaining of an envelope = max(0, amountFor(versions, ym) − spent)
 *     where spent = sum of 'expense' transactions for that envelopeId in ym
 *   - 'unclassified' envelope counts 0 budget (like in summary.ts)
 *   - The full chain is recomputed on every call (no partial invalidation needed).
 *
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.6, 7.8
 */
export function computeBalanceChain(
  state: AppState,
  until: YearMonth,
): Map<YearMonth, MonthBalances> {
  const { initialBalance, initialMonth } = state.settings;

  // Guard: settings not configured or range is empty
  if (initialBalance === undefined || initialMonth === undefined) {
    return new Map();
  }
  if (until < initialMonth) {
    return new Map();
  }

  // Pre-compute per-month income and expenses in a single pass through transactions
  const incomeByMonth = new Map<YearMonth, Cents>();
  const expensesByMonth = new Map<YearMonth, Cents>();
  const expensesByEnvByMonth = new Map<YearMonth, Map<string, Cents>>();

  const idx = buildPeriodIndex(state.transactions);
  for (const tx of state.transactions) {
    const ym = attachedMonth(tx, idx);
    // Only accumulate months within our range
    if (ym < initialMonth || ym > until) continue;

    if (tx.type === 'income') {
      incomeByMonth.set(ym, (incomeByMonth.get(ym) ?? 0) + tx.amount);
    } else {
      expensesByMonth.set(ym, (expensesByMonth.get(ym) ?? 0) + tx.amount);
      if (tx.envelopeId !== undefined) {
        let envMap = expensesByEnvByMonth.get(ym);
        if (envMap === undefined) {
          envMap = new Map();
          expensesByEnvByMonth.set(ym, envMap);
        }
        envMap.set(tx.envelopeId, (envMap.get(tx.envelopeId) ?? 0) + tx.amount);
      }
    }
  }

  const result = new Map<YearMonth, MonthBalances>();

  let prevForecast: Cents = initialBalance;
  let ym: YearMonth = initialMonth;

  while (ym <= until) {
    const opening: Cents = prevForecast;

    const income = incomeByMonth.get(ym) ?? 0;
    const expenses = expensesByMonth.get(ym) ?? 0;
    const actual = opening + income - expenses;

    // Σ remaining of active envelopes (unclassified counts 0 budget)
    const envMap = expensesByEnvByMonth.get(ym);
    let totalRemaining: Cents = 0;
    for (const envelope of state.envelopes) {
      if (envelope.id === 'unclassified') continue;
      if (!isEnvelopeActive(envelope, ym)) continue;
      const budget = amountFor(envelope.versions, ym) ?? 0;
      const spent = envMap?.get(envelope.id) ?? 0;
      totalRemaining += Math.max(0, budget - spent);
    }

    const forecast = actual - totalRemaining;

    result.set(ym, { opening, actual, forecast });
    prevForecast = forecast;
    ym = addMonths(ym, 1);
  }

  return result;
}

// ---------------------------------------------------------------------------
// balancesFor
// ---------------------------------------------------------------------------

/**
 * Returns the MonthBalances for `ym` from the chain, or null if the month
 * is not present (before initialMonth, or settings not configured).
 *
 * Requirements: 7.6, 7.7
 */
export function balancesFor(
  chain: Map<YearMonth, MonthBalances>,
  ym: YearMonth,
): MonthBalances | null {
  return chain.get(ym) ?? null;
}
