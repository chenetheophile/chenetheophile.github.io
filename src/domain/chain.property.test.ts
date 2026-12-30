// Feature: budget-dashboard, Property 14: Chaîne des soldes
// **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.6**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { computeBalanceChain, balancesFor } from './chain';
import { addMonths } from './month';
import { attachedMonth, buildPeriodIndex } from './period';
import { amountFor } from './versions';
import type { AppState, YearMonth } from './types';
import { arbAppState, arbYearMonth } from '../../tests/arbitraries';

/** Moves transactions into [I, I + span] so the chain actually has activity. */
function remapTransactions(state: AppState, initial: YearMonth, span: number): AppState {
  return {
    ...state,
    transactions: state.transactions.map((tx, i) => ({
      ...tx,
      date: `${addMonths(initial, i % (span + 1))}-${tx.date.slice(8, 10)}`,
    })),
  };
}

describe('Property 14: chaîne des soldes', () => {
  it('respecte les mois, les soldes d\'ouverture, réel et prévisionnel', () => {
    fc.assert(
      fc.property(
        arbAppState,
        fc.integer({ min: -10_000_000, max: 10_000_000 }),
        arbYearMonth,
        fc.integer({ min: 0, max: 24 }),
        fc.boolean(),
        (base, balance, initial, span, remap) => {
          const withTx = remap ? remapTransactions(base, initial, span) : base;
          const state: AppState = {
            ...withTx,
            settings: { ...withTx.settings, initialBalance: balance, initialMonth: initial },
          };
          const idx = buildPeriodIndex(state.transactions);
          const until = addMonths(initial, span);
          const chain = computeBalanceChain(state, until);

          // Exactly the months I..U
          const expectedMonths = Array.from({ length: span + 1 }, (_, k) => addMonths(initial, k));
          expect([...chain.keys()]).toEqual(expectedMonths);

          expect(chain.get(initial)!.opening).toBe(balance);

          for (let k = 0; k < expectedMonths.length; k++) {
            const m = expectedMonths[k];
            const b = chain.get(m)!;

            if (k > 0) {
              expect(b.opening).toBe(chain.get(expectedMonths[k - 1])!.forecast);
            }

            // Reference model
            const inMonth = state.transactions.filter((t) => attachedMonth(t, idx) === m);
            const income = inMonth.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
            const expenses = inMonth.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
            expect(b.actual).toBe(b.opening + income - expenses);

            let remaining = 0;
            for (const e of state.envelopes) {
              if (e.id === 'unclassified') continue;
              if (!(e.startMonth <= m && (e.endMonth === undefined || m <= e.endMonth))) continue;
              const budget = amountFor(e.versions, m) ?? 0;
              const spent = inMonth
                .filter((t) => t.type === 'expense' && t.envelopeId === e.id)
                .reduce((s, t) => s + t.amount, 0);
              remaining += Math.max(0, budget - spent);
            }
            expect(b.forecast).toBe(b.actual - remaining);
            expect(balancesFor(chain, m)).toEqual(b);
          }

          // Months before I are absent
          expect(balancesFor(chain, addMonths(initial, -1))).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  it('renvoie une chaîne vide si le solde ou le mois initial est absent, ou si until < initialMonth', () => {
    fc.assert(
      fc.property(
        arbAppState,
        arbYearMonth,
        arbYearMonth,
        fc.integer({ min: -1_000_000, max: 1_000_000 }),
        (base, a, b, balance) => {
          const noBalance: AppState = {
            ...base,
            settings: { ...base.settings, initialBalance: undefined, initialMonth: a },
          };
          const noMonth: AppState = {
            ...base,
            settings: { ...base.settings, initialBalance: balance, initialMonth: undefined },
          };
          for (const s of [noBalance, noMonth]) {
            const chain = computeBalanceChain(s, b);
            expect(chain.size).toBe(0);
            expect(balancesFor(chain, b)).toBeNull();
          }

          const lo = a < b ? a : b;
          const hi = a < b ? b : a;
          if (lo !== hi) {
            const s: AppState = {
              ...base,
              settings: { ...base.settings, initialBalance: balance, initialMonth: hi },
            };
            const chain = computeBalanceChain(s, lo);
            expect(chain.size).toBe(0);
            expect(balancesFor(chain, lo)).toBeNull();
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
