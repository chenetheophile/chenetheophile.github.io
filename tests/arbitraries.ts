/**
 * Shared fast-check arbitraries for property-based tests.
 * Feature: budget-dashboard
 * Requirements: 16.5
 */

import * as fc from 'fast-check';
import type {
  AmountVersion,
  AppState,
  Envelope,
  IsoDate,
  RecurringItem,
  Settings,
  Transaction,
  YearGoals,
  YearMonth,
} from '../src/domain/types';
import { daysInMonth } from '../src/domain/month';

// ---------------------------------------------------------------------------
// Primitive generators
// ---------------------------------------------------------------------------

/**
 * Generates valid YearMonth strings 'YYYY-MM' (years 2020–2035, months 1–12).
 */
export const arbYearMonth: fc.Arbitrary<YearMonth> = fc
  .record({
    year: fc.integer({ min: 2020, max: 2035 }),
    month: fc.integer({ min: 1, max: 12 }),
  })
  .map(({ year, month }) => {
    const y = String(year).padStart(4, '0');
    const m = String(month).padStart(2, '0');
    return `${y}-${m}` as YearMonth;
  });

/**
 * Generates valid ISO date strings 'YYYY-MM-DD'.
 * Day is clamped to the number of days in the generated month.
 */
export const arbIsoDate: fc.Arbitrary<IsoDate> = fc
  .record({
    year: fc.integer({ min: 2020, max: 2035 }),
    month: fc.integer({ min: 1, max: 12 }),
  })
  .chain(({ year, month }) => {
    const ym: YearMonth = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
    const maxDay = daysInMonth(ym);
    return fc.integer({ min: 1, max: maxDay }).map((day) => {
      const d = String(day).padStart(2, '0');
      return `${ym}-${d}` as IsoDate;
    });
  });

/**
 * Generates positive integer cent amounts (1 to 100_000_000, i.e. 1 centime to 1 000 000 €).
 */
export const arbCents: fc.Arbitrary<number> = fc.integer({ min: 1, max: 100_000_000 });

// ---------------------------------------------------------------------------
// Domain model generators
// ---------------------------------------------------------------------------

/**
 * Generates a non-empty array of AmountVersion sorted by `from` ascending,
 * with no duplicate `from` values.
 */
export const arbAmountVersions: fc.Arbitrary<AmountVersion[]> = fc
  .uniqueArray(arbYearMonth, { minLength: 1, maxLength: 6 })
  .chain((froms) => {
    const sorted = [...froms].sort();
    return fc
      .array(arbCents, { minLength: sorted.length, maxLength: sorted.length })
      .map((amounts) =>
        sorted.map((from, i) => ({ from, amount: amounts[i] })),
      );
  });

/** Generates a non-empty label string (1–60 chars, trimmed). */
const arbLabel: fc.Arbitrary<string> = fc
  .string({ minLength: 1, maxLength: 60 })
  .filter((s) => s.trim().length >= 1 && s.trim().length <= 60);

/** Generates a UUID-like id string. */
const arbId: fc.Arbitrary<string> = fc.uuid();

/**
 * Generates a valid RecurringItem.
 * - `kind` is 'charge' or 'income'
 * - `isSalary` is false when kind is 'charge'
 * - `day` is 1–31
 * - `versions` are non-empty and sorted by `from` >= `startMonth`
 */
export const arbRecurringItem: fc.Arbitrary<RecurringItem> = arbYearMonth.chain(
  (startMonth) =>
    fc
      .record({
        id: arbId,
        kind: fc.constantFrom('charge' as const, 'income' as const),
        label: arbLabel,
        day: fc.integer({ min: 1, max: 31 }),
        startMonth: fc.constant(startMonth),
        isSalary: fc.boolean(),
        // versions must have from >= startMonth; generate YearMonths after startMonth
        versions: fc
          .uniqueArray(
            fc
              .record({
                year: fc.integer({ min: 2020, max: 2035 }),
                month: fc.integer({ min: 1, max: 12 }),
              })
              .map(({ year, month }) => {
                const y = String(year).padStart(4, '0');
                const m = String(month).padStart(2, '0');
                return `${y}-${m}` as YearMonth;
              })
              .filter((ym) => ym >= startMonth),
            { minLength: 1, maxLength: 5 },
          )
          .chain((froms) => {
            const sorted = [...froms].sort();
            return fc
              .array(arbCents, {
                minLength: sorted.length,
                maxLength: sorted.length,
              })
              .map((amounts) =>
                sorted.map((from, i) => ({ from, amount: amounts[i] })),
              );
          }),
      })
      .map((item) => ({
        ...item,
        // Charges can never be a salary
        isSalary: item.kind === 'charge' ? false : item.isSalary,
      })),
);

/**
 * Generates a valid Envelope.
 * - id is a UUID (never 'unclassified')
 * - `system` is absent (regular envelope)
 * - `versions` are non-empty and sorted by `from` >= `startMonth`
 */
export const arbEnvelope: fc.Arbitrary<Envelope> = arbYearMonth.chain(
  (startMonth) =>
    fc.record({
      id: fc.uuid(),
      name: arbLabel,
      startMonth: fc.constant(startMonth),
      versions: fc
        .uniqueArray(
          fc
            .record({
              year: fc.integer({ min: 2020, max: 2035 }),
              month: fc.integer({ min: 1, max: 12 }),
            })
            .map(({ year, month }) => {
              const y = String(year).padStart(4, '0');
              const m = String(month).padStart(2, '0');
              return `${y}-${m}` as YearMonth;
            })
            .filter((ym) => ym >= startMonth),
          { minLength: 1, maxLength: 5 },
        )
        .chain((froms) => {
          const sorted = [...froms].sort();
          return fc
            .array(arbCents, {
              minLength: sorted.length,
              maxLength: sorted.length,
            })
            .map((amounts) =>
              sorted.map((from, i) => ({ from, amount: amounts[i] })),
            );
        }),
    }),
);

/**
 * Generates a valid Transaction.
 * - `type` is 'expense' or 'income'
 * - `amount` > 0
 * - `envelopeId` is undefined (coherent state is built in `arbAppState`)
 */
export const arbTransaction: fc.Arbitrary<Transaction> = fc.record({
  id: arbId,
  type: fc.constantFrom('expense' as const, 'income' as const),
  date: arbIsoDate,
  amount: arbCents,
  label: arbLabel,
  createdAt: fc.integer({ min: 1_000_000_000_000, max: 9_999_999_999_999 }),
});

/**
 * Generates a valid YearGoals.
 * - `overdraftTargets` and `realBalances` have optional entries for months 1–12
 * - `savingsMonthly` and `savingsAnnual` are optional positive cent amounts
 * - `savingsReal` has optional entries for months 1–12
 */
export const arbYearGoals: fc.Arbitrary<YearGoals> = fc
  .record({
    overdraftTargets: fc.dictionary(
      fc.integer({ min: 1, max: 12 }).map(String),
      fc.integer({ min: -10_000_000, max: 10_000_000 }),
      { maxKeys: 12 },
    ),
    realBalances: fc.dictionary(
      fc.integer({ min: 1, max: 12 }).map(String),
      fc.integer({ min: -10_000_000, max: 10_000_000 }),
      { maxKeys: 12 },
    ),
    savingsMonthly: fc.option(arbCents, { nil: undefined }),
    savingsAnnual: fc.option(arbCents, { nil: undefined }),
    savingsReal: fc.dictionary(
      fc.integer({ min: 1, max: 12 }).map(String),
      arbCents,
      { maxKeys: 12 },
    ),
  })
  .map((g) => ({
    // fc.dictionary produces string keys; cast them to number-keyed records
    overdraftTargets: Object.fromEntries(
      Object.entries(g.overdraftTargets).map(([k, v]) => [Number(k), v]),
    ) as Record<number, number>,
    realBalances: Object.fromEntries(
      Object.entries(g.realBalances).map(([k, v]) => [Number(k), v]),
    ) as Record<number, number>,
    savingsMonthly: g.savingsMonthly,
    savingsAnnual: g.savingsAnnual,
    savingsReal: Object.fromEntries(
      Object.entries(g.savingsReal).map(([k, v]) => [Number(k), v]),
    ) as Record<number, number>,
  }));

/** Generates a valid hex colour string '#RRGGBB'. */
const arbColor: fc.Arbitrary<string> = fc
  .integer({ min: 0, max: 0xffffff })
  .map((n) => `#${n.toString(16).padStart(6, '0')}`);

/**
 * Generates valid Settings.
 * - `alertPct` in 1–99
 * - `overPct` in alertPct+1 to 200 (so alertPct < overPct always)
 * - colours are '#RRGGBB'
 * - `historyOrder` is 'asc' or 'desc'
 */
export const arbSettings: fc.Arbitrary<Settings> = fc
  .integer({ min: 1, max: 199 })
  .chain((alertPct) =>
    fc.record({
      alertPct: fc.constant(alertPct),
      overPct: fc.integer({ min: alertPct + 1, max: 200 }),
      colors: fc.record({
        ok: arbColor,
        warn: arbColor,
        over: arbColor,
      }),
      historyOrder: fc.constantFrom('asc' as const, 'desc' as const),
    }),
  );

// ---------------------------------------------------------------------------
// Coherent AppState generator
// ---------------------------------------------------------------------------

/**
 * Generates a coherent AppState where:
 * - all expense transactions reference an existing envelope id in `envelopes`
 * - income transactions have no envelopeId
 * - amounts are positive integers (Cents)
 */
export const arbAppState: fc.Arbitrary<AppState> = fc
  .record({
    settings: arbSettings,
    recurring: fc.array(arbRecurringItem, { maxLength: 5 }),
    envelopes: fc.array(arbEnvelope, { maxLength: 5 }),
  })
  .chain(({ settings, recurring, envelopes }) => {
    const envelopeIds = envelopes.map((e) => e.id);

    // Build transactions that reference existing envelopes for expenses
    const arbCoherentTransaction: fc.Arbitrary<Transaction> = fc
      .record({
        id: arbId,
        type: fc.constantFrom('expense' as const, 'income' as const),
        date: arbIsoDate,
        amount: arbCents,
        label: arbLabel,
        createdAt: fc.integer({
          min: 1_000_000_000_000,
          max: 9_999_999_999_999,
        }),
      })
      .chain((tx): fc.Arbitrary<Transaction> => {
        if (tx.type === 'income' || envelopeIds.length === 0) {
          // Income transactions never carry an envelopeId;
          // if there are no envelopes we also emit income-only transactions
          return fc.constant({ ...tx, type: 'income' as const } as Transaction);
        }
        // Expense must reference one of the existing envelopes
        return fc
          .constantFrom(...envelopeIds)
          .map((envelopeId) => ({ ...tx, type: 'expense' as const, envelopeId } as Transaction));
      });

    return fc
      .record({
        transactions: fc.array(arbCoherentTransaction, { maxLength: 10 }),
        months: fc.dictionary(
          arbYearMonth,
          fc.record({
            openingBalance: fc.option(
              fc.integer({ min: -10_000_000, max: 10_000_000 }),
              { nil: undefined },
            ),
            checked: fc.array(fc.uuid(), { maxLength: 3 }),
          }),
          { maxKeys: 6 },
        ),
        years: fc.dictionary(
          fc.integer({ min: 2020, max: 2035 }).map((y) => String(y)),
          arbYearGoals,
          { maxKeys: 4 },
        ),
      })
      .map(({ transactions, months, years }) => ({
        schemaVersion: 1 as const,
        settings,
        recurring,
        envelopes,
        transactions,
        months,
        years,
      }));
  });
