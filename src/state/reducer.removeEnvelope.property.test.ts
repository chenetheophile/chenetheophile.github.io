// Feature: budget-dashboard, Property 8: Rattachement des dépenses à partir du mois supprimé
// **Validates: Requirements 2.8**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { appReducer, type IdGen } from './reducer';
import { emptyState } from '../domain/types';
import { attachedMonth, buildPeriodIndex } from '../domain/period';
import type { AppState, Envelope, Transaction } from '../domain/types';

const gen: IdGen = { newId: () => 'new-id', now: () => 0 };

const ENV_IDS = ['e1', 'e2', 'e3'];

const monthArb = fc
  .tuple(fc.integer({ min: 2023, max: 2025 }), fc.integer({ min: 1, max: 12 }))
  .map(([y, m]) => `${y}-${String(m).padStart(2, '0')}`);

const dateArb = fc
  .tuple(monthArb, fc.integer({ min: 1, max: 28 }))
  .map(([ym, d]) => `${ym}-${String(d).padStart(2, '0')}`);

const envelopesArb: fc.Arbitrary<Envelope[]> = fc.tuple(monthArb, monthArb, monthArb).map(
  (starts) =>
    ENV_IDS.map((id, i) => ({
      id,
      name: `Env ${id}`,
      startMonth: starts[i],
      versions: [{ from: starts[i], amount: 10000 }],
    })),
);

const txArb = (i: number): fc.Arbitrary<Transaction> =>
  fc.oneof(
    fc.record({
      id: fc.constant(`t${i}`),
      type: fc.constant('expense' as const),
      date: dateArb,
      amount: fc.integer({ min: 1, max: 100000 }),
      label: fc.constant('x'),
      envelopeId: fc.constantFrom(...ENV_IDS, 'unclassified'),
      createdAt: fc.constant(i),
    }),
    fc.record({
      id: fc.constant(`t${i}`),
      type: fc.constant('income' as const),
      isSalary: fc.boolean(),
      date: dateArb,
      amount: fc.integer({ min: 1, max: 100000 }),
      label: fc.constant('x'),
      createdAt: fc.constant(i),
    }),
  );

const stateArb: fc.Arbitrary<AppState> = fc
  .tuple(envelopesArb, fc.integer({ min: 0, max: 15 }))
  .chain(([envelopes, n]) =>
    fc.tuple(...Array.from({ length: n }, (_, i) => txArb(i))).map((transactions) => ({
      ...emptyState(),
      envelopes,
      transactions: transactions as Transaction[],
    })),
  );

function byMonth(txs: Transaction[]): Map<string, { count: number; sum: number }> {
  const map = new Map<string, { count: number; sum: number }>();
  for (const t of txs) {
    const k = t.date.slice(0, 7);
    const cur = map.get(k) ?? { count: 0, sum: 0 };
    cur.count += 1;
    cur.sum += t.amount;
    map.set(k, cur);
  }
  return map;
}

describe('Property 8: rattachement des dépenses à partir du mois supprimé', () => {
  it('reassigns expenses dated >= M to unclassified, keeps others and totals', () => {
    fc.assert(
      fc.property(
        stateArb,
        fc.constantFrom(...ENV_IDS),
        monthArb,
        (state, p, M) => {
          const next = appReducer(state, { type: 'envelope/remove', id: p, from: M }, gen);

          // Count and sum per month unchanged
          expect(byMonth(next.transactions)).toEqual(byMonth(state.transactions));
          expect(next.transactions).toHaveLength(state.transactions.length);

          const idx = buildPeriodIndex(state.transactions);
          next.transactions.forEach((after, i) => {
            const before = state.transactions[i];
            expect(after.id).toBe(before.id);
            const month = attachedMonth(before, idx);
            if (before.type === 'expense' && before.envelopeId === p) {
              if (month >= M) {
                expect(after.envelopeId).toBe('unclassified');
              } else {
                expect(after.envelopeId).toBe(p);
              }
            } else {
              expect(after).toEqual(before);
            }
            if (month >= M && after.type === 'expense') {
              expect(after.envelopeId).not.toBe(p);
            }
          });
        },
      ),
      { numRuns: 100 },
    );
  });
});
