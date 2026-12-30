// Feature: budget-dashboard, Property 36: Un seul Salaire_Retenu par mois civil
// **Validates: Requirements 17.12**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { buildPeriodIndex } from './period';
import { monthOf } from './month';
import type { IsoDate, Transaction, YearMonth } from './types';
import { arbYearMonth, arbCents } from '../../tests/arbitraries';

/** Few months, few days and few createdAt values so ties on date and createdAt are frequent. */
const arbTx: fc.Arbitrary<Omit<Transaction, 'id'>> = fc
  .record({
    ym: fc.constantFrom<YearMonth>('2024-01', '2024-02', '2024-03'),
    day: fc.integer({ min: 1, max: 3 }),
    createdAt: fc.integer({ min: 1, max: 3 }),
    amount: arbCents,
    kind: fc.constantFrom('salary', 'salary', 'salary', 'income', 'expense'),
  })
  .map(({ ym, day, createdAt, amount, kind }) => {
    const base = {
      type: kind === 'expense' ? ('expense' as const) : ('income' as const),
      date: `${ym}-${String(day).padStart(2, '0')}` as IsoDate,
      amount,
      label: 'x',
      createdAt,
    };
    return kind === 'salary' ? { ...base, isSalary: true as const } : base;
  });

const arbTxs: fc.Arbitrary<Transaction[]> = fc
  .array(arbTx, { minLength: 0, maxLength: 25 })
  .map((list) => list.map((t, i) => ({ ...t, id: `tx-${String(i).padStart(3, '0')}` }) as Transaction));

function isSalary(t: Transaction): boolean {
  return t.type === 'income' && t.isSalary === true;
}

describe('Property 36: un seul Salaire_Retenu par mois civil', () => {
  it('retains exactly the earliest (date, createdAt, id) salary of each calendar month', () => {
    fc.assert(
      fc.property(arbTxs, (txs) => {
        const idx = buildPeriodIndex(txs);
        const salaries = txs.filter(isSalary);
        const months = new Set(salaries.map((t) => monthOf(t.date)));

        expect(idx.retainedIds.size).toBe(months.size);
        expect(idx.salaryDates.size).toBe(months.size);

        for (const ym of months) {
          const inMonth = salaries.filter((t) => monthOf(t.date) === ym);
          const retained = inMonth.filter((t) => idx.retainedIds.has(t.id));
          expect(retained).toHaveLength(1);
          const expected = [...inMonth].sort(
            (a, b) =>
              a.date.localeCompare(b.date) || a.createdAt - b.createdAt || a.id.localeCompare(b.id),
          )[0];
          expect(retained[0].id).toBe(expected.id);
          expect(idx.salaryDates.get(ym)).toBe(expected.date);
        }

        // Non-salaries are never retained.
        for (const t of txs) {
          if (!isSalary(t)) expect(idx.retainedIds.has(t.id)).toBe(false);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('is independent of the input order', () => {
    fc.assert(
      fc.property(arbTxs, (txs) => {
        const reversed = [...txs].reverse();
        const a = buildPeriodIndex(txs);
        const b = buildPeriodIndex(reversed);
        expect([...a.retainedIds].sort()).toEqual([...b.retainedIds].sort());
        expect([...a.salaryDates.entries()].sort()).toEqual([...b.salaryDates.entries()].sort());
      }),
      { numRuns: 100 },
    );
  });

  it('retains one salary per month for salaries over arbitrary months', () => {
    fc.assert(
      fc.property(fc.array(arbYearMonth, { minLength: 1, maxLength: 6 }), (yms) => {
        const txs: Transaction[] = yms.flatMap((ym, i) =>
          [0, 1].map(
            (k) =>
              ({
                id: `s-${i}-${k}`,
                type: 'income',
                date: `${ym}-15`,
                amount: 100,
                label: 's',
                createdAt: 5,
                isSalary: true,
              }) as Transaction,
          ),
        );
        const idx = buildPeriodIndex(txs);
        expect(idx.retainedIds.size).toBe(new Set(yms).size);
      }),
      { numRuns: 100 },
    );
  });
});
