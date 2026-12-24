// Feature: budget-dashboard, Property 24: Aller-retour de la persistance
// **Validates: Requirements 13.2, 13.5**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { deserialize, serialize } from './persistence';
import type { AppState, Envelope, Transaction, YearGoals } from '../domain/types';

const ymArb = fc
  .tuple(fc.integer({ min: 2000, max: 2099 }), fc.integer({ min: 1, max: 12 }))
  .map(([y, m]) => `${y}-${String(m).padStart(2, '0')}`);
const dateArb = fc
  .tuple(ymArb, fc.integer({ min: 1, max: 28 }))
  .map(([m, d]) => `${m}-${String(d).padStart(2, '0')}`);
const centsArb = fc.integer({ min: -1_000_000_000, max: 1_000_000_000 });
const posCentsArb = fc.integer({ min: 1, max: 1_000_000_000 });
const colorArb = fc
  .array(fc.integer({ min: 0, max: 15 }), { minLength: 6, maxLength: 6 })
  .map((ds) => '#' + ds.map((d) => d.toString(16).toUpperCase()).join(''));

const settingsArb = fc.record(
  {
    alertPct: fc.integer({ min: 0, max: 1000 }),
    overPct: fc.integer({ min: 0, max: 1000 }),
    colors: fc.record({ ok: colorArb, warn: colorArb, over: colorArb }),
    historyOrder: fc.constantFrom<'asc' | 'desc'>('asc', 'desc'),
    initialBalance: centsArb,
    initialMonth: ymArb,
  },
  { requiredKeys: ['alertPct', 'overPct', 'colors', 'historyOrder'] },
);

const envelopeArb: fc.Arbitrary<Envelope> = fc.record(
  {
    id: fc.string({ minLength: 1, maxLength: 10 }),
    name: fc.string({ maxLength: 20 }),
    startMonth: ymArb,
    endMonth: ymArb,
    versions: fc.array(fc.record({ from: ymArb, amount: posCentsArb }), { maxLength: 4 }),
    system: fc.constant(true as const),
  },
  { requiredKeys: ['id', 'name', 'startMonth', 'versions'] },
);

const transactionArb: fc.Arbitrary<Transaction> = fc.record(
  {
    id: fc.string({ minLength: 1, maxLength: 10 }),
    type: fc.constantFrom<'expense' | 'income'>('expense', 'income'),
    date: dateArb,
    amount: posCentsArb,
    label: fc.string({ maxLength: 20 }),
    envelopeId: fc.string({ minLength: 1, maxLength: 10 }),
    createdAt: fc.integer({ min: 0, max: 2_000_000_000_000 }),
  },
  { requiredKeys: ['id', 'type', 'date', 'amount', 'label', 'createdAt'] },
);

const monthMapArb = fc.dictionary(
  fc.constantFrom('1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'),
  centsArb,
);

const yearGoalsArb: fc.Arbitrary<YearGoals> = fc.record(
  {
    overdraftTargets: monthMapArb,
    savingsMonthly: centsArb,
    savingsAnnual: centsArb,
    savingsReal: monthMapArb,
  },
  { requiredKeys: ['overdraftTargets', 'savingsReal'] },
) as unknown as fc.Arbitrary<YearGoals>;

const arbAppState: fc.Arbitrary<AppState> = fc.record({
  schemaVersion: fc.constant(2 as const),
  settings: settingsArb,
  envelopes: fc.array(envelopeArb, { maxLength: 5 }),
  transactions: fc.array(transactionArb, { maxLength: 8 }),
  years: fc.dictionary(fc.constantFrom('2022', '2023', '2024', '2025'), yearGoalsArb),
});

/** Collects every number found in `value` that sits under an amount-like key. */
function collectAmounts(state: AppState): number[] {
  const out: number[] = [];
  const s = state.settings;
  if (s.initialBalance !== undefined) out.push(s.initialBalance);
  for (const e of state.envelopes) for (const v of e.versions) out.push(v.amount);
  for (const t of state.transactions) out.push(t.amount);
  for (const g of Object.values(state.years)) {
    out.push(...Object.values(g.overdraftTargets), ...Object.values(g.savingsReal));
    if (g.savingsMonthly !== undefined) out.push(g.savingsMonthly);
    if (g.savingsAnnual !== undefined) out.push(g.savingsAnnual);
  }
  return out;
}

describe('Property 24: aller-retour de la persistance', () => {
  it('deserialize(serialize(state)) deep-equals state and all amounts are integers', () => {
    fc.assert(
      fc.property(arbAppState, (state) => {
        const restored = deserialize(serialize(state));
        expect(restored).toEqual(state);
        expect(collectAmounts(restored).every(Number.isInteger)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });
});
