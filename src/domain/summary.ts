import type { AppState, Cents, YearMonth } from './types';
import { addMonths } from './month';
import { attachedMonth, buildPeriodIndex } from './period';
import { isEnvelopeActive, isFixedEnvelope, monthEnvelopes } from './envelopes';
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
  fixedBudget: Cents;    // Budget_Charges_Fixes : Σ budgets of active fixed envelopes (19.5)
  freeBudget: Cents;     // Budget_Hors_Charges_Fixes : previousIncome − fixedBudget, may be negative (19.6)
  fixedUpcoming: Cents;  // Charges_Fixes_À_Venir : Σ Restant_Pochette of active fixed envelopes (19.7)
  freeRemaining: Cents;  // Restant_Hors_Charges_Fixes : remaining − fixedUpcoming (19.8)
  hasFixed: boolean;     // at least one active fixed envelope (19.12)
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

  // --- fixed expenses (19.5–19.8) ---
  let fixedBudget: Cents = 0;
  let fixedUpcoming: Cents = 0;
  let hasFixed = false;
  for (const { envelope, metrics } of monthEnvelopes(state, ym)) {
    if (!isFixedEnvelope(envelope)) continue;
    hasFixed = true;
    fixedBudget += metrics.budget;
    fixedUpcoming += metrics.remaining;
  }
  const freeBudget = previousIncome - fixedBudget;
  const freeRemaining = remaining - fixedUpcoming;

  return {
    previousIncome,
    income,
    envelopeBudget,
    expenses,
    remaining,
    fixedBudget,
    freeBudget,
    fixedUpcoming,
    freeRemaining,
    hasFixed,
  };
}
