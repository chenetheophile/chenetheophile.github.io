import type { AppState, Cents, YearMonth } from './types';
import { isActive, amountFor } from './recurring';
import { monthOf, addMonths, monthIndex, yearOf } from './month';
import { monthEnvelopes } from './envelopes';

// ---------------------------------------------------------------------------
// resolveOpeningBalance
// ---------------------------------------------------------------------------

/**
 * Resolves the opening balance for a given month using three fallback levels:
 *
 * 1. `state.months[ym]?.openingBalance` if it is defined (the user entered it).
 * 2. The real balance of the previous month: `years[year(ym-1)].realBalances[month(ym-1)]`,
 *    including year boundaries (e.g. January → December of the previous year).
 * 3. `0` with source `'default'`.
 *
 * Requirements: 10.1, 10.2, 10.3
 */
export function resolveOpeningBalance(
  state: AppState,
  ym: YearMonth,
): { value: Cents; source: 'entered' | 'previousReal' | 'default' } {
  // 1. User-entered opening balance for this month
  const entered = state.months[ym]?.openingBalance;
  if (entered !== undefined) {
    return { value: entered, source: 'entered' };
  }

  // 2. Real balance of the previous month (handles year crossings)
  const prevYm = addMonths(ym, -1);
  const prevYear = String(yearOf(prevYm));
  const prevMonth = monthIndex(prevYm); // 1..12
  const prevReal = state.years[prevYear]?.realBalances[prevMonth];
  if (prevReal !== undefined) {
    return { value: prevReal, source: 'previousReal' };
  }

  // 3. Default
  return { value: 0, source: 'default' };
}

// ---------------------------------------------------------------------------
// computeBalances
// ---------------------------------------------------------------------------

/**
 * Computes the opening, actual and forecast balances for a given month.
 *
 * `opening` = resolveOpeningBalance(state, ym).value
 *
 * `actual` = opening
 *           + Σ amounts of active recurring incomes whose id is in months[ym].checked
 *           + Σ amounts of 'income' transactions dated in ym
 *           − Σ amounts of active recurring charges whose id is in months[ym].checked
 *           − Σ amounts of 'expense' transactions dated in ym
 *
 * `forecast` = actual
 *             + Σ amounts of active recurring incomes NOT in checked
 *             − Σ amounts of active recurring charges NOT in checked
 *             − Σ remaining budget of each active envelope (max(0, budget − spent))
 *
 * A recurring item is deducted from exactly one of `actual` or `forecast`
 * depending on its checked state → no double-deduction.
 *
 * Requirements: 10.4, 10.5
 */
export function computeBalances(
  state: AppState,
  ym: YearMonth,
): { opening: Cents; actual: Cents; forecast: Cents } {
  const opening = resolveOpeningBalance(state, ym).value;
  const checkedSet = new Set<string>(state.months[ym]?.checked ?? []);

  // --- Recurring incomes: split by checked state ---
  let checkedIncome: Cents = 0;
  let uncheckedIncome: Cents = 0;
  for (const item of state.recurring) {
    if (item.kind !== 'income') continue;
    if (!isActive(item, ym)) continue;
    const amount = amountFor(item.versions, ym);
    if (amount === undefined) continue;
    if (checkedSet.has(item.id)) {
      checkedIncome += amount;
    } else {
      uncheckedIncome += amount;
    }
  }

  // --- Recurring charges: split by checked state ---
  let checkedCharges: Cents = 0;
  let uncheckedCharges: Cents = 0;
  for (const item of state.recurring) {
    if (item.kind !== 'charge') continue;
    if (!isActive(item, ym)) continue;
    const amount = amountFor(item.versions, ym);
    if (amount === undefined) continue;
    if (checkedSet.has(item.id)) {
      checkedCharges += amount;
    } else {
      uncheckedCharges += amount;
    }
  }

  // --- Transactions ---
  let exceptionalIncome: Cents = 0;
  let variableExpenses: Cents = 0;
  for (const tx of state.transactions) {
    if (monthOf(tx.date) !== ym) continue;
    if (tx.type === 'income') {
      exceptionalIncome += tx.amount;
    } else {
      variableExpenses += tx.amount;
    }
  }

  // actual = opening + perceived incomes + exceptional incomes
  //                  − drawn charges − variable expenses
  const actual =
    opening + checkedIncome + exceptionalIncome - checkedCharges - variableExpenses;

  // --- Remaining budget of each active envelope (Restant_Pochette) ---
  // remaining = max(0, budget − spent) for each active envelope
  const envelopes = monthEnvelopes(state, ym);
  let totalEnvelopeRemaining: Cents = 0;
  for (const { metrics } of envelopes) {
    totalEnvelopeRemaining += metrics.remaining;
  }

  // forecast = actual + future incomes − future charges − Σ Restant_Pochette
  const forecast = actual + uncheckedIncome - uncheckedCharges - totalEnvelopeRemaining;

  return { opening, actual, forecast };
}
