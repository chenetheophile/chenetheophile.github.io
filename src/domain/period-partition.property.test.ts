// Feature: budget-dashboard, Property 34: Partition des dates en périodes
// **Validates: Requirements 17.7, 17.8, 17.9, 1.1**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { addDays, addMonths, monthOf } from './month';
import { buildPeriodIndex, periodEnd, periodOf, periodStart } from './period';
import type { Transaction } from './types';
import { arbIsoDate, arbTransaction, arbYearMonth } from '../../tests/arbitraries';

describe('Property 34: Partition des dates en périodes', () => {
  it('exactly one month contains each date, it is periodOf(d), and periods are contiguous', () => {
    fc.assert(
      fc.property(
        fc.array(arbTransaction, { maxLength: 30 }),
        arbIsoDate,
        arbYearMonth,
        (txs: Transaction[], d, m) => {
          const idx = buildPeriodIndex(txs);

          // Exactly one month M in a window around monthOf(d) contains d.
          const base = monthOf(d);
          const matches = [];
          for (let k = -2; k <= 2; k++) {
            const M = addMonths(base, k);
            if (periodStart(M, idx) <= d && d <= periodEnd(M, idx)) matches.push(M);
          }
          expect(matches).toHaveLength(1);
          expect(matches[0]).toBe(periodOf(d, idx));

          // Contiguity: the day after the end of M is the start of M+1.
          expect(addDays(periodEnd(m, idx), 1)).toBe(periodStart(addMonths(m, 1), idx));
        },
      ),
      { numRuns: 200 },
    );
  });

  it('holds with salaries placed around d (including salary on the 1st, empty periods)', () => {
    fc.assert(
      fc.property(
        arbIsoDate,
        fc.array(fc.tuple(fc.integer({ min: -2, max: 2 }), fc.integer({ min: 1, max: 28 })), {
          maxLength: 5,
        }),
        (d, salaries) => {
          const base = monthOf(d);
          const txs: Transaction[] = salaries.map(([k, day], i) => ({
            id: `s${i}`,
            type: 'income',
            isSalary: true,
            amountCents: 100,
            date: `${addMonths(base, k)}-${String(day).padStart(2, '0')}`,
            createdAt: `2020-01-01T00:00:00.${String(i).padStart(3, '0')}Z`,
          })) as unknown as Transaction[];
          const idx = buildPeriodIndex(txs);
          const matches = [];
          for (let k = -3; k <= 3; k++) {
            const M = addMonths(base, k);
            if (periodStart(M, idx) <= d && d <= periodEnd(M, idx)) matches.push(M);
            expect(addDays(periodEnd(M, idx), 1)).toBe(periodStart(addMonths(M, 1), idx));
          }
          expect(matches).toEqual([periodOf(d, idx)]);
        },
      ),
      { numRuns: 200 },
    );
  });
});
