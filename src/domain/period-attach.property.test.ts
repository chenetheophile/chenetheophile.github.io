// Feature: budget-dashboard, Property 35: Rattachement d'une transaction à son mois
// **Validates: Requirements 17.8, 17.9, 17.10**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { attachedMonth, buildPeriodIndex, periodOf } from './period';
import { addMonths, monthOf } from './month';
import { computeMonthSummary } from './summary';
import { emptyState } from './types';
import type { IsoDate, Transaction, YearMonth } from './types';
import { arbCents } from '../../tests/arbitraries';

const arbTx: fc.Arbitrary<Omit<Transaction, 'id'>> = fc
  .record({
    ym: fc.constantFrom<YearMonth>('2024-01', '2024-02', '2024-03', '2024-12'),
    day: fc.integer({ min: 1, max: 28 }),
    createdAt: fc.integer({ min: 1, max: 5 }),
    amount: arbCents,
    kind: fc.constantFrom('salary', 'salary', 'income', 'expense'),
  })
  .map(({ ym, day, createdAt, amount, kind }) => {
    const base = {
      type: kind === 'expense' ? ('expense' as const) : ('income' as const),
      date: `${ym}-${String(day).padStart(2, '0')}` as IsoDate,
      amount,
      label: 'x',
      createdAt,
      ...(kind === 'expense' ? { envelopeId: 'unclassified' } : {}),
    };
    return kind === 'salary' ? { ...base, isSalary: true as const } : base;
  });

const arbTxs: fc.Arbitrary<Transaction[]> = fc
  .array(arbTx, { minLength: 1, maxLength: 25 })
  .map((list) => list.map((t, i) => ({ ...t, id: `tx-${String(i).padStart(3, '0')}` }) as Transaction));

describe('Property 35: rattachement d\'une transaction à son mois', () => {
  it('attaches a Salaire_Retenu to its civil month, any other transaction to periodOf(date)', () => {
    fc.assert(
      fc.property(arbTxs, (txs) => {
        const idx = buildPeriodIndex(txs);
        for (const tx of txs) {
          const expected = idx.retainedIds.has(tx.id) ? monthOf(tx.date) : periodOf(tx.date, idx);
          expect(attachedMonth(tx, idx)).toBe(expected);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('a Salaire_Retenu of civil month C opens period C+1 but stays attached to C and counts in previousIncome(C+1)', () => {
    fc.assert(
      fc.property(arbTxs, (txs) => {
        const idx = buildPeriodIndex(txs);
        const state = { ...emptyState(), transactions: txs };
        for (const tx of txs) {
          if (!idx.retainedIds.has(tx.id)) continue;
          const c = monthOf(tx.date);
          expect(periodOf(tx.date, idx)).toBe(addMonths(c, 1));
          expect(attachedMonth(tx, idx)).toBe(c);

          const attachedIncome = txs
            .filter((t) => t.type === 'income' && attachedMonth(t, idx) === c)
            .reduce((s, t) => s + t.amount, 0);
          const { previousIncome } = computeMonthSummary(state, addMonths(c, 1));
          expect(previousIncome).toBeGreaterThanOrEqual(tx.amount);
          expect(previousIncome).toBe(attachedIncome);
        }
      }),
      { numRuns: 100 },
    );
  });
});
