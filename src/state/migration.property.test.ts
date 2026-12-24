// Feature: budget-dashboard, Property 26: Conversion des données v1
// **Validates: Requirements 13.7, 13.8, 13.9, 13.10, 13.11**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { migrateV1 } from './migration';
import { isEnvelopeActive } from '../domain/envelopes';
import { addMonths, effectiveDate, monthOf } from '../domain/month';
import { amountFor } from '../domain/versions';
import { DEFAULT_SETTINGS } from '../domain/types';
import type { AmountVersion, IsoDate, Transaction, YearMonth } from '../domain/types';
import type {
  AppStateV1,
  EnvelopeV1,
  MonthData,
  RecurringItem,
  YearGoalsV1,
} from '../domain/typesV1';

const ym = (y: number, m: number): YearMonth => `${y}-${String(m).padStart(2, '0')}`;
const ymArb: fc.Arbitrary<YearMonth> = fc
  .tuple(fc.integer({ min: 2022, max: 2025 }), fc.integer({ min: 1, max: 12 }))
  .map(([y, m]) => ym(y, m));
const dateArb: fc.Arbitrary<IsoDate> = fc
  .tuple(ymArb, fc.integer({ min: 1, max: 28 }))
  .map(([m, d]) => `${m}-${String(d).padStart(2, '0')}`);
const centsArb = fc.integer({ min: 1, max: 1_000_000 });

// Small alphabet to force name collisions (case / whitespace insensitive).
const labelArb = fc.constantFrom('Loyer', 'loyer', ' LOYER ', 'Sport', 'sport', 'Netflix', 'Salaire');

const versionsArb = (start: YearMonth): fc.Arbitrary<AmountVersion[]> =>
  fc
    .tuple(
      centsArb,
      fc.array(fc.tuple(fc.integer({ min: 1, max: 30 }), centsArb), { maxLength: 3 }),
    )
    .map(([first, rest]) => {
      const byFrom = new Map<YearMonth, number>([[start, first]]);
      for (const [offset, amount] of rest) byFrom.set(addMonths(start, offset), amount);
      return [...byFrom.entries()]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([from, amount]) => ({ from, amount }));
    });

const recurringArb: fc.Arbitrary<RecurringItem[]> = fc
  .array(
    fc
      .record({
        kind: fc.constantFrom<'charge' | 'income'>('charge', 'income'),
        label: labelArb,
        day: fc.integer({ min: 1, max: 31 }),
        startMonth: ymArb,
        endOffset: fc.option(fc.integer({ min: 0, max: 36 }), { nil: undefined }),
        endDay: fc.integer({ min: 1, max: 28 }),
        isSalary: fc.boolean(),
      })
      .chain((r) =>
        versionsArb(r.startMonth).map((versions) => ({ r, versions })),
      ),
    { maxLength: 6 },
  )
  .map((items) =>
    items.map(({ r, versions }, i): RecurringItem => {
      const item: RecurringItem = {
        id: `r${i}`,
        kind: r.kind,
        label: r.label,
        day: r.day,
        startMonth: r.startMonth,
        isSalary: r.isSalary,
        versions,
      };
      if (r.endOffset !== undefined) {
        item.endDate = `${addMonths(r.startMonth, r.endOffset)}-${String(r.endDay).padStart(2, '0')}`;
      }
      return item;
    }),
  );

const envelopesV1Arb: fc.Arbitrary<EnvelopeV1[]> = fc
  .uniqueArray(fc.tuple(labelArb, ymArb), {
    maxLength: 4,
    selector: ([name]) => name.trim().toLowerCase(),
  })
  .chain((list) =>
    fc.tuple(...list.map(([, start]) => versionsArb(start))).map((vs) =>
      list.map(([name, startMonth], i): EnvelopeV1 => ({
        id: `e${i}`,
        name,
        startMonth,
        versions: vs[i],
      })),
    ),
  );

const monthsArb: fc.Arbitrary<Record<YearMonth, MonthData>> = fc
  .uniqueArray(ymArb, { maxLength: 6 })
  .chain((list) =>
    fc
      .tuple(...list.map(() => fc.option(fc.integer({ min: -100_000, max: 1_000_000 }), { nil: undefined })))
      .map((balances) => {
        const out: Record<YearMonth, MonthData> = {};
        list.forEach((m, i) => {
          const d: MonthData = { checked: [] };
          if (balances[i] !== undefined) d.openingBalance = balances[i];
          out[m] = d;
        });
        return out;
      }),
  );

const monthMapArb = fc.dictionary(
  fc.constantFrom('1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'),
  centsArb,
);

const yearsArb: fc.Arbitrary<Record<string, YearGoalsV1>> = fc.dictionary(
  fc.constantFrom('2022', '2023', '2024', '2025'),
  fc.record(
    {
      overdraftTargets: monthMapArb,
      realBalances: monthMapArb,
      savingsMonthly: centsArb,
      savingsAnnual: centsArb,
      savingsReal: monthMapArb,
    },
    { requiredKeys: ['overdraftTargets', 'realBalances', 'savingsReal'] },
  ) as unknown as fc.Arbitrary<YearGoalsV1>,
);

const transactionsArb: fc.Arbitrary<Transaction[]> = fc
  .array(
    fc.record({
      type: fc.constantFrom<'expense' | 'income'>('expense', 'income'),
      date: dateArb,
      amount: centsArb,
      label: fc.string({ maxLength: 8 }),
    }),
    { maxLength: 6 },
  )
  .map((list) =>
    list.map((t, i): Transaction => {
      const tx: Transaction = { id: `t${i}`, createdAt: i + 1, ...t };
      if (t.type === 'expense') tx.envelopeId = 'e0';
      return tx;
    }),
  );

const arbAppStateV1: fc.Arbitrary<AppStateV1> = fc
  .record({
    recurring: recurringArb,
    envelopes: envelopesV1Arb,
    transactions: transactionsArb,
    months: monthsArb,
    years: yearsArb,
  })
  .map((r) => ({
    schemaVersion: 1 as const,
    settings: { ...DEFAULT_SETTINGS, colors: { ...DEFAULT_SETTINGS.colors } },
    ...r,
  }));

const todayArb: fc.Arbitrary<IsoDate> = fc
  .tuple(fc.integer({ min: 2022, max: 2026 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 28 }))
  .map(([y, m, d]) => `${ym(y, m)}-${String(d).padStart(2, '0')}`);

// Months checked for the per-month properties (covers all generated data).
const checkedMonths: YearMonth[] = Array.from({ length: 12 * 8 }, (_, i) => addMonths('2021-01', i));

describe('Property 26: conversion des données v1', () => {
  it('converts charges, incomes, opening balance and preserves the rest', () => {
    fc.assert(
      fc.property(arbAppStateV1, todayArb, (v1, today) => {
        const v2 = migrateV1(v1, today);
        expect(v2.schemaVersion).toBe(2);

        // Existing data preserved (13.9)
        expect(v2.transactions.slice(0, v1.transactions.length)).toEqual(v1.transactions);
        expect(v2.envelopes.slice(0, v1.envelopes.length)).toEqual(v1.envelopes);
        for (const [y, g] of Object.entries(v1.years)) {
          expect(v2.years[y].overdraftTargets).toEqual(g.overdraftTargets);
          expect(v2.years[y].savingsReal).toEqual(g.savingsReal);
          expect(v2.years[y].savingsMonthly).toEqual(g.savingsMonthly);
          expect(v2.years[y].savingsAnnual).toEqual(g.savingsAnnual);
        }

        // Charges -> envelopes active on the same months with same amounts (13.7)
        const charges = v1.recurring.filter((r) => r.kind === 'charge');
        const converted = v2.envelopes.slice(v1.envelopes.length);
        expect(converted).toHaveLength(charges.length);
        charges.forEach((c, i) => {
          const env = converted[i];
          for (const m of checkedMonths) {
            const active = c.startMonth <= m && (c.endDate === undefined || m <= monthOf(c.endDate));
            expect(isEnvelopeActive(env, m)).toBe(active);
            if (active) expect(amountFor(env.versions, m)).toBe(amountFor(c.versions, m));
          }
        });

        // Unique names among non-terminated envelopes, case-insensitive (13.8)
        const live = v2.envelopes.filter((e) => e.endMonth === undefined);
        expect(new Set(live.map((e) => e.name.trim().toLowerCase())).size).toBe(live.length);

        // Incomes -> income transactions up to `today` (13.10)
        const createdIncomes = v2.transactions.slice(v1.transactions.length);
        expect(createdIncomes.every((t) => t.type === 'income' && t.date <= today)).toBe(true);
        for (const m of checkedMonths) {
          const actual = createdIncomes
            .filter((t) => monthOf(t.date) === m)
            .reduce((s, t) => s + t.amount, 0);
          let expected = 0;
          for (const r of v1.recurring) {
            if (r.kind !== 'income') continue;
            if (r.startMonth > m) continue;
            if (r.endDate !== undefined && monthOf(r.endDate) < m) continue;
            if (effectiveDate(r.day, m) > today) continue;
            expected += amountFor(r.versions, m) ?? 0;
          }
          expect(actual).toBe(expected);
        }

        // Initial balance from the oldest opening balance (13.11)
        const withBalance = Object.keys(v1.months)
          .filter((m) => v1.months[m].openingBalance !== undefined)
          .sort();
        if (withBalance.length > 0) {
          expect(v2.settings.initialMonth).toBe(withBalance[0]);
          expect(v2.settings.initialBalance).toBe(v1.months[withBalance[0]].openingBalance);
        } else {
          expect(v2.settings.initialMonth).toBeUndefined();
          expect(v2.settings.initialBalance).toBeUndefined();
        }
      }),
      { numRuns: 200 },
    );
  });
});
