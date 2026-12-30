// Feature: budget-dashboard, Property 12: Historique du mois ordonné
// **Validates: Requirements 5.1, 5.5**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { monthTransactions } from './history';
import { attachedMonth, buildPeriodIndex } from './period';
import type { Transaction } from './types';

const dateArb = fc
  .record({
    y: fc.integer({ min: 2023, max: 2024 }),
    m: fc.integer({ min: 1, max: 3 }),
    d: fc.integer({ min: 1, max: 28 }),
  })
  .map(({ y, m, d }) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);

const txsArb = fc
  .array(
    fc.record({
      type: fc.constantFrom<'expense' | 'income'>('expense', 'income'),
      date: dateArb,
      amount: fc.integer({ min: 1, max: 100000 }),
      label: fc.constant('x'),
      salary: fc.boolean(),
    }),
    { maxLength: 40 },
  )
  .map((items) =>
    items.map(({ salary, ...t }, i): Transaction => {
      const tx: Transaction = { ...t, id: `t${i}`, createdAt: i * 7 + 1 };
      if (salary && t.type === 'income') tx.isSalary = true;
      return tx;
    }),
  )
  .chain((txs) => fc.shuffledSubarray(txs, { minLength: txs.length, maxLength: txs.length }));

const monthArb = fc
  .record({ y: fc.integer({ min: 2023, max: 2024 }), m: fc.integer({ min: 1, max: 3 }) })
  .map(({ y, m }) => `${y}-${String(m).padStart(2, '0')}`);

describe('Property 12: Historique du mois ordonné', () => {
  it('filtre le mois, trie par (date, createdAt) et desc est l\'inverse de asc', () => {
    fc.assert(
      fc.property(txsArb, monthArb, (txs, ym) => {
        const asc = monthTransactions(txs, ym, 'asc');
        const desc = monthTransactions(txs, ym, 'desc');

        const idx = buildPeriodIndex(txs);
        const expectedIds = txs.filter((t) => attachedMonth(t, idx) === ym).map((t) => t.id).sort();
        expect(asc.map((t) => t.id).sort()).toEqual(expectedIds);

        for (let i = 1; i < asc.length; i++) {
          const a = asc[i - 1];
          const b = asc[i];
          const ordered = a.date < b.date || (a.date === b.date && a.createdAt < b.createdAt);
          expect(ordered).toBe(true);
        }

        expect(desc).toEqual([...asc].reverse());
      }),
      { numRuns: 100 },
    );
  });
});
