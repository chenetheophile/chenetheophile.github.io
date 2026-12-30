// Feature: budget-dashboard, Property 32: Barres de revenus des graphiques de suivi
// **Validates: Requirements 10.10, 10.13**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { computeBalanceChain } from './chain';
import { overdraftPoints } from './overdraft';
import { savingsPoints } from './savings';
import { addMonths } from './month';
import { attachedMonth, buildPeriodIndex } from './period';
import { arbAppState, arbYearMonth } from '../../tests/arbitraries';

describe('Property 32: barres de revenus des graphiques de suivi', () => {
  it('previousIncome = somme des revenus du mois précédent, et >= 0', () => {
    fc.assert(
      fc.property(
        arbAppState,
        arbYearMonth,
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: -6, max: 6 }),
        (state, selected, n, offset) => {
          const months = Array.from({ length: n }, (_, k) => addMonths(selected, offset - k));
          const chain = computeBalanceChain(state, selected);
          const idx = buildPeriodIndex(state.transactions);
          const expectedFor = (ym: string): number => {
            const prev = addMonths(ym, -1);
            return state.transactions
              .filter((t) => t.type === 'income' && attachedMonth(t, idx) === prev)
              .reduce((s, t) => s + t.amount, 0);
          };
          for (const points of [overdraftPoints(state, chain, months), savingsPoints(state, months)]) {
            expect(points).toHaveLength(months.length);
            for (const p of points) {
              expect(p.previousIncome).toBe(expectedFor(p.ym));
              expect(p.previousIncome).toBeGreaterThanOrEqual(0);
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
