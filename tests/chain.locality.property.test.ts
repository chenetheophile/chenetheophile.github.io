// Feature: budget-dashboard, Property 15: Modification sans effet sur les mois antérieurs
import * as fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { computeBalanceChain } from '../src/domain/chain';
import { addMonths } from '../src/domain/month';
import { attachedMonth, buildPeriodIndex } from '../src/domain/period';
import type { AppState, Transaction } from '../src/domain/types';
import { arbAppState, arbCents, arbLabel, arbYearMonth } from './arbitraries';

// ---------------------------------------------------------------------------
// Property 15: Modification sans effet sur les mois antérieurs
// **Validates: Requirements 7.8**
// ---------------------------------------------------------------------------

describe('Property 15: Modification sans effet sur les mois antérieurs', () => {
  it('adding a transaction dated in M leaves months < M unchanged; an income of x raises every forecast >= M by exactly x', () => {
    fc.assert(
      fc.property(
        arbAppState,
        arbYearMonth,
        fc.integer({ min: -200_000_000, max: 200_000_000 }),
        fc.integer({ min: -3, max: 6 }),
        fc.integer({ min: 0, max: 8 }),
        fc.integer({ min: 1, max: 28 }),
        fc.constantFrom<'income' | 'expense'>('income', 'expense'),
        arbCents,
        arbLabel,
        (base, initialMonth, initialBalance, mOffset, span, day, type, amount, label) => {
          const state: AppState = {
            ...base,
            settings: { ...base.settings, initialBalance, initialMonth },
          };
          const M = addMonths(initialMonth, mOffset);
          const until = addMonths(M, span);
          const tx: Transaction = {
            id: 'added-tx',
            type,
            date: `${M}-${String(day).padStart(2, '0')}` as Transaction['date'],
            amount,
            label,
            createdAt: 1_000_000_000_000,
          };
          const after: AppState = { ...state, transactions: [...state.transactions, tx] };
          // Attached month of the (non-salary) added transaction on the modified state.
          const attached = attachedMonth(tx, buildPeriodIndex(after.transactions));

          const before = computeBalanceChain(state, until);
          const next = computeBalanceChain(after, until);

          expect([...next.keys()]).toEqual([...before.keys()]);
          for (const [ym, b] of before) {
            const n = next.get(ym)!;
            if (ym < attached) {
              expect(n).toEqual(b);
            } else if (type === 'income') {
              // A transaction attached before the Mois_Initial is outside the chain.
              expect(n.forecast).toBe(b.forecast + (attached >= initialMonth ? amount : 0));
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
