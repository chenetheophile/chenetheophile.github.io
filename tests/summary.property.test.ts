// Feature: budget-dashboard, Property 13: Résumé mensuel conforme au modèle de référence
import * as fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { addMonths } from '../src/domain/month';
import { attachedMonth, buildPeriodIndex } from '../src/domain/period';
import { computeMonthSummary } from '../src/domain/summary';
import type { AppState, Cents, Transaction, YearMonth } from '../src/domain/types';
import { amountFor } from '../src/domain/versions';
import { arbAppState, arbCents, arbLabel, arbYearMonth } from './arbitraries';

// ---------------------------------------------------------------------------
// Property 13: Résumé mensuel conforme au modèle de référence
// **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5**
// ---------------------------------------------------------------------------

/** Naive reference model: plain filtering and summing. */
function reference(state: AppState, ym: YearMonth) {
  const prev = addMonths(ym, -1);
  const idx = buildPeriodIndex(state.transactions);
  const sum = (type: 'income' | 'expense', month: YearMonth): Cents =>
    state.transactions
      .filter((t) => t.type === type && attachedMonth(t, idx) === month)
      .reduce((acc, t) => acc + t.amount, 0);
  const envelopeBudget = state.envelopes
    .filter(
      (e) =>
        e.id !== 'unclassified' &&
        e.startMonth <= ym &&
        (e.endMonth === undefined || ym <= e.endMonth),
    )
    .reduce((acc, e) => acc + (amountFor(e.versions, ym) ?? 0), 0);
  const previousIncome = sum('income', prev);
  const expenses = sum('expense', ym);
  return {
    previousIncome,
    income: sum('income', ym),
    envelopeBudget,
    expenses,
    remaining: previousIncome - expenses,
  };
}

function withTx(state: AppState, type: 'income' | 'expense', ym: YearMonth, amount: Cents, day: number, label: string): AppState {
  const date = `${ym}-${String(day).padStart(2, '0')}` as Transaction['date'];
  const tx: Transaction = {
    id: 'added-tx',
    type,
    date,
    amount,
    label,
    createdAt: 1_000_000_000_000,
  };
  return { ...state, transactions: [...state.transactions, tx] };
}

describe('Property 13: computeMonthSummary conforme au modèle de référence', () => {
  it('égal au calcul naïf, previousIncome et remaining cohérents', () => {
    fc.assert(
      fc.property(arbAppState, arbYearMonth, (state, m) => {
        const s = computeMonthSummary(state, m);
        // Fixed-expense fields are covered by Property 39 (tests/summary.fixed.property.test.ts).
        expect(s).toMatchObject(reference(state, m));
        expect(s.previousIncome).toBe(computeMonthSummary(state, addMonths(m, -1)).income);
        expect(s.remaining).toBe(s.previousIncome - s.expenses);
      }),
      { numRuns: 100 },
    );
  });

  it("l'ajout d'une dépense augmente expenses en m sans toucher les autres mois", () => {
    fc.assert(
      fc.property(
        arbAppState,
        arbYearMonth,
        arbYearMonth,
        arbCents,
        fc.integer({ min: 1, max: 28 }),
        arbLabel,
        (state, m, other, x, day, label) => {
          const after = withTx(state, 'expense', m, x, day, label);
          const added = after.transactions[after.transactions.length - 1];
          const a = attachedMonth(added, buildPeriodIndex(after.transactions));
          fc.pre(other !== a);
          expect(computeMonthSummary(after, a).expenses).toBe(computeMonthSummary(state, a).expenses + x);
          expect(computeMonthSummary(after, other)).toEqual(computeMonthSummary(state, other));
        },
      ),
      { numRuns: 100 },
    );
  });

  it("l'ajout d'un revenu augmente income en m et remaining en m+1, pas remaining en m", () => {
    fc.assert(
      fc.property(
        arbAppState,
        arbYearMonth,
        arbCents,
        fc.integer({ min: 1, max: 28 }),
        arbLabel,
        (state, m0, x, day, label) => {
          const after = withTx(state, 'income', m0, x, day, label);
          const added = after.transactions[after.transactions.length - 1];
          const m = attachedMonth(added, buildPeriodIndex(after.transactions));
          const next = addMonths(m, 1);
          const b = computeMonthSummary(state, m);
          const a = computeMonthSummary(after, m);
          expect(a.income).toBe(b.income + x);
          expect(a.remaining).toBe(b.remaining);
          expect(computeMonthSummary(after, next).remaining).toBe(
            computeMonthSummary(state, next).remaining + x,
          );
        },
      ),
      { numRuns: 100 },
    );
  });
});
