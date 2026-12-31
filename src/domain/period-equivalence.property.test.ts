// Feature: budget-dashboard, Property 37: Équivalence avec le calcul par mois civil sans salaire marqué
// **Validates: Requirements 17.14**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { buildPeriodIndex, periodOf } from './period';
import { addMonths, monthOf } from './month';
import { computeMonthSummary } from './summary';
import { monthEnvelopes, envelopeMetrics, isEnvelopeActive } from './envelopes';
import { monthTransactions } from './history';
import { computeBalanceChain } from './chain';
import { amountFor } from './versions';
import type { AppState, Cents, Transaction, YearMonth } from './types';
import { arbAppStateNoSalary, arbIsoDate, arbYearMonth } from '../../tests/arbitraries';

const sumBy = (txs: Transaction[], type: 'income' | 'expense', ym: YearMonth): Cents =>
  txs.filter((t) => t.type === type && monthOf(t.date) === ym).reduce((a, t) => a + t.amount, 0);

function refSummary(state: AppState, ym: YearMonth) {
  let envelopeBudget = 0;
  for (const e of state.envelopes) {
    if (e.id === 'unclassified' || !isEnvelopeActive(e, ym)) continue;
    envelopeBudget += amountFor(e.versions, ym) ?? 0;
  }
  const previousIncome = sumBy(state.transactions, 'income', addMonths(ym, -1));
  const expenses = sumBy(state.transactions, 'expense', ym);
  return {
    previousIncome,
    income: sumBy(state.transactions, 'income', ym),
    envelopeBudget,
    expenses,
    remaining: previousIncome - expenses,
  };
}

function refEnvelopes(state: AppState, ym: YearMonth) {
  const spent = (id: string) =>
    state.transactions
      .filter((t) => t.type === 'expense' && t.envelopeId === id && monthOf(t.date) === ym)
      .reduce((a, t) => a + t.amount, 0);
  const out = [];
  for (const envelope of state.envelopes) {
    if (!isEnvelopeActive(envelope, ym)) continue;
    if (envelope.id === 'unclassified' && spent('unclassified') === 0 &&
      !state.transactions.some((t) => t.type === 'expense' && t.envelopeId === 'unclassified' && monthOf(t.date) === ym)) continue;
    out.push({
      envelope,
      metrics: envelopeMetrics(amountFor(envelope.versions, ym) ?? 0, spent(envelope.id), state.settings),
    });
  }
  return out;
}

function refTransactions(txs: Transaction[], ym: YearMonth, order: 'asc' | 'desc') {
  const f = txs
    .filter((t) => monthOf(t.date) === ym)
    .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.createdAt - b.createdAt));
  return order === 'desc' ? f.reverse() : f;
}

function refChain(state: AppState, until: YearMonth) {
  const { initialBalance, initialMonth } = state.settings;
  const res = new Map<YearMonth, { opening: Cents; actual: Cents; forecast: Cents }>();
  if (initialBalance === undefined || initialMonth === undefined || until < initialMonth) return res;
  let prev: Cents = initialBalance;
  for (let ym = initialMonth; ym <= until; ym = addMonths(ym, 1)) {
    const actual = prev + sumBy(state.transactions, 'income', ym) - sumBy(state.transactions, 'expense', ym);
    let remaining = 0;
    for (const e of state.envelopes) {
      if (e.id === 'unclassified' || !isEnvelopeActive(e, ym)) continue;
      const spent = state.transactions
        .filter((t) => t.type === 'expense' && t.envelopeId === e.id && monthOf(t.date) === ym)
        .reduce((a, t) => a + t.amount, 0);
      remaining += Math.max(0, (amountFor(e.versions, ym) ?? 0) - spent);
    }
    const forecast = actual - remaining;
    res.set(ym, { opening: prev, actual, forecast });
    prev = forecast;
  }
  return res;
}

describe('Property 37: equivalence with calendar-month computation when no salary is marked', () => {
  it('periodOf(d) = monthOf(d)', () => {
    fc.assert(
      fc.property(arbAppStateNoSalary, arbIsoDate, (state, d) => {
        const idx = buildPeriodIndex(state.transactions);
        expect(periodOf(d, idx)).toBe(monthOf(d));
      }),
      { numRuns: 100 },
    );
  });

  it('summary, envelopes, transactions and chain match the calendar-month reference model', () => {
    fc.assert(
      fc.property(arbAppStateNoSalary, arbYearMonth, (state, ym0) => {
        const months = new Set<YearMonth>([ym0, addMonths(ym0, 1)]);
        for (const t of state.transactions) months.add(monthOf(t.date));
        if (state.settings.initialMonth) months.add(state.settings.initialMonth);
        for (const ym of months) {
          expect(computeMonthSummary(state, ym)).toMatchObject(refSummary(state, ym));
          expect(monthEnvelopes(state, ym)).toEqual(refEnvelopes(state, ym));
          for (const order of ['asc', 'desc'] as const) {
            expect(monthTransactions(state.transactions, ym, order)).toEqual(
              refTransactions(state.transactions, ym, order),
            );
          }
        }
        const until = [...months].sort().at(-1)!;
        const initial = state.settings.initialMonth;
        // keep the chain range bounded
        if (initial === undefined || until < addMonths(initial, 240)) {
          expect(computeBalanceChain(state, until)).toEqual(refChain(state, until));
        }
      }),
      { numRuns: 100 },
    );
  });
});
