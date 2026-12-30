import type { AppState, Cents, YearMonth } from './types';
import { addMonths } from './month';
import { attachedMonth, buildPeriodIndex } from './period';
import { isEnvelopeActive } from './envelopes';
import { amountFor } from './versions';

// ---------------------------------------------------------------------------
// MonthSummary
// ---------------------------------------------------------------------------

export interface MonthSummary {
  previousIncome: Cents; // Revenus_Mois_Précédent = sum of income transactions in month-1
  income: Cents;         // Revenus_Du_Mois = sum of income transactions in ym
  envelopeBudget: Cents; // Budget_Pochettes = sum of budgets of active envelopes (unclassified = 0)
  expenses: Cents;       // Dépenses_Du_Mois = sum of expense transactions in ym
  remaining: Cents;      // previousIncome − expenses
}

// ---------------------------------------------------------------------------
// monthIncome
// ---------------------------------------------------------------------------

/**
 * Returns the sum of amounts of `type: 'income'` transactions whose date
 * falls in `ym`.
 *
 * Requirements: 6.1, 6.2
 */
export function monthIncome(state: AppState, ym: YearMonth): Cents {
  const idx = buildPeriodIndex(state.transactions);
  let total: Cents = 0;
  for (const tx of state.transactions) {
    if (tx.type === 'income' && attachedMonth(tx, idx) === ym) {
      total += tx.amount;
    }
  }
  return total;
}

// ---------------------------------------------------------------------------
// computeMonthSummary
// ---------------------------------------------------------------------------

/**
 * Computes the monthly summary for a given month.
 *
 * - `previousIncome` = monthIncome(state, addMonths(ym, -1))
 * - `income`         = monthIncome(state, ym)
 * - `envelopeBudget` = Σ amountFor(e.versions, ym) for each active envelope,
 *                      excluding 'unclassified' (counts 0 by convention)
 * - `expenses`       = Σ amounts of 'expense' transactions dated in ym
 * - `remaining`      = previousIncome − expenses
 *
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5
 */
export function computeMonthSummary(state: AppState, ym: YearMonth): MonthSummary {
  const previousIncome = monthIncome(state, addMonths(ym, -1));
  const income = monthIncome(state, ym);

  // --- envelope budget (excludes 'unclassified') ---
  let envelopeBudget: Cents = 0;
  for (const e of state.envelopes) {
    if (e.id === 'unclassified') continue;
    if (!isEnvelopeActive(e, ym)) continue;
    envelopeBudget += amountFor(e.versions, ym) ?? 0;
  }

  // --- expenses ---
  const idx = buildPeriodIndex(state.transactions);
  let expenses: Cents = 0;
  for (const tx of state.transactions) {
    if (tx.type === 'expense' && attachedMonth(tx, idx) === ym) {
      expenses += tx.amount;
    }
  }

  const remaining = previousIncome - expenses;

  return { previousIncome, income, envelopeBudget, expenses, remaining };
}
