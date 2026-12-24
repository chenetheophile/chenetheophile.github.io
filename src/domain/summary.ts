import type { AppState, Cents, YearMonth } from './types';
import { isActive, amountFor } from './recurring';
import { monthOf } from './month';

// ---------------------------------------------------------------------------
// MonthSummary
// ---------------------------------------------------------------------------

export interface MonthSummary {
  income: Cents;
  fixedCharges: Cents;
  variableExpenses: Cents;
  remaining: Cents;
}

// ---------------------------------------------------------------------------
// computeMonthSummary
// ---------------------------------------------------------------------------

/**
 * Computes the monthly summary for a given month.
 *
 * - `income`           = Σ amountFor of active recurring income items
 *                      + Σ amounts of 'income' transactions dated in ym
 * - `fixedCharges`     = Σ amountFor of active recurring charges
 *                        (regardless of their checked / prélevée state)
 * - `variableExpenses` = Σ amounts of 'expense' transactions dated in ym
 * - `remaining`        = income − fixedCharges − variableExpenses
 *
 * Requirements: 4.6, 9.1, 9.2, 9.3, 9.4
 */
export function computeMonthSummary(state: AppState, ym: YearMonth): MonthSummary {
  // --- recurring income ---
  let recurringIncome: Cents = 0;
  for (const item of state.recurring) {
    if (item.kind !== 'income') continue;
    if (!isActive(item, ym)) continue;
    const amount = amountFor(item.versions, ym);
    if (amount !== undefined) {
      recurringIncome += amount;
    }
  }

  // --- recurring charges (pointage ignored) ---
  let fixedCharges: Cents = 0;
  for (const item of state.recurring) {
    if (item.kind !== 'charge') continue;
    if (!isActive(item, ym)) continue;
    const amount = amountFor(item.versions, ym);
    if (amount !== undefined) {
      fixedCharges += amount;
    }
  }

  // --- transactions ---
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

  const income = recurringIncome + exceptionalIncome;
  const remaining = income - fixedCharges - variableExpenses;

  return { income, fixedCharges, variableExpenses, remaining };
}
