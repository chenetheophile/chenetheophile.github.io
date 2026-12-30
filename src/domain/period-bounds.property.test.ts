// Feature: budget-dashboard, Property 33: Bornes des périodes budgétaires
// **Validates: Requirements 17.5, 17.6**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { buildPeriodIndex, periodStart, periodEnd } from './period';
import { addDays, addMonths, daysInMonth } from './month';
import type { Transaction, YearMonth } from './types';
import { arbAppState, arbYearMonth } from '../../tests/arbitraries';

describe('Property 33: period bounds', () => {
  it('start/end follow the salary dates, and start <= end unless the period is empty', () => {
    fc.assert(
      fc.property(
        arbAppState,
        arbYearMonth,
        fc.nat(),
        fc.boolean(),
        (state, randomYm, pick, useSalaryMonth) => {
          const txs: Transaction[] = state.transactions;
          const idx = buildPeriodIndex(txs);
          const months = [...idx.salaryDates.keys()];
          const m: YearMonth =
            useSalaryMonth && months.length > 0 ? months[pick % months.length] : randomYm;

          const prev = idx.salaryDates.get(addMonths(m, -1));
          const cur = idx.salaryDates.get(m);
          const start = periodStart(m, idx);
          const end = periodEnd(m, idx);

          expect(start).toBe(prev ?? `${m}-01`);
          expect(end).toBe(
            cur !== undefined
              ? addDays(cur, -1)
              : `${m}-${String(daysInMonth(m)).padStart(2, '0')}`,
          );

          const empty = cur === `${m}-01` && prev === undefined;
          if (empty) {
            expect(start > end).toBe(true);
          } else {
            expect(start <= end).toBe(true);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
