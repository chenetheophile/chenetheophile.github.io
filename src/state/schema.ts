/**
 * Zod schema for AppState.
 * - All amounts are integers (z.number().int())
 * - Colors must match #RRGGBB
 * - settings uses DEFAULT_SETTINGS as field-level defaults
 */

import { z } from 'zod';
import { DEFAULT_SETTINGS } from '../domain/types';

// ---------------------------------------------------------------------------
// Scalar helpers
// ---------------------------------------------------------------------------

/** Integer amount in cents. */
const zCents = z.number().int();

/** 'YYYY-MM' */
const zYearMonth = z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/);

/** 'YYYY-MM-DD' */
const zIsoDate = z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/);

/** '#RRGGBB' */
const zColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

// ---------------------------------------------------------------------------
// Sub-schemas
// ---------------------------------------------------------------------------

const zAmountVersion = z.object({
  from: zYearMonth,
  amount: zCents,
});

const zRecurringItem = z.object({
  id: z.string(),
  kind: z.enum(['charge', 'income']),
  label: z.string(),
  day: z.number().int().min(1).max(31),
  startMonth: zYearMonth,
  endDate: zIsoDate.optional(),
  isSalary: z.boolean(),
  versions: z.array(zAmountVersion).min(1),
});

const zEnvelopeV1 = z.object({
  id: z.string(),
  name: z.string(),
  startMonth: zYearMonth,
  versions: z.array(zAmountVersion),
  system: z.literal(true).optional(),
});

const zEnvelope = z.object({
  id: z.string(),
  name: z.string(),
  startMonth: zYearMonth,
  endMonth: zYearMonth.optional(),
  versions: z.array(zAmountVersion),
  system: z.literal(true).optional(),
  isFixed: z.literal(true).optional(),
})
  .superRefine((env, ctx) => {
    if (env.id === 'unclassified' && env.isFixed === true) {
      ctx.addIssue({
        code: 'custom',
        path: ['isFixed'],
        message: 'isFixed is not allowed on the unclassified envelope',
      });
    }
  });

const zTransaction = z.object({
  id: z.string(),
  type: z.enum(['expense', 'income']),
  date: zIsoDate,
  amount: zCents,
  label: z.string(),
  envelopeId: z.string().optional(),
  createdAt: z.number(),
  isSalary: z.literal(true).optional(),
})
  .superRefine((tx, ctx) => {
    if (tx.type === 'expense' && tx.isSalary === true) {
      ctx.addIssue({
        code: 'custom',
        path: ['isSalary'],
        message: 'isSalary is not allowed on an expense',
      });
    }
  });

const zMonthData = z.object({
  openingBalance: zCents.optional(),
  checked: z.array(z.string()),
});

const zYearGoalsV1 = z.object({
  overdraftTargets: z.record(z.string(), zCents),
  realBalances: z.record(z.string(), zCents),
  savingsMonthly: zCents.optional(),
  savingsAnnual: zCents.optional(),
  savingsReal: z.record(z.string(), zCents),
});

const zYearGoals = z.object({
  overdraftTargets: z.record(z.string(), zCents),
  savingsMonthly: zCents.optional(),
  savingsAnnual: zCents.optional(),
  savingsReal: z.record(z.string(), zCents),
});

const zSettingsBase = z.object({
  alertPct: z.number().int().default(DEFAULT_SETTINGS.alertPct),
  overPct: z.number().int().default(DEFAULT_SETTINGS.overPct),
  colors: z
    .object({
      ok: zColor.default(DEFAULT_SETTINGS.colors.ok),
      warn: zColor.default(DEFAULT_SETTINGS.colors.warn),
      over: zColor.default(DEFAULT_SETTINGS.colors.over),
    })
    .default(DEFAULT_SETTINGS.colors),
  historyOrder: z
    .enum(['asc', 'desc'])
    .default(DEFAULT_SETTINGS.historyOrder),
});

const zSettingsV1 = zSettingsBase.default(DEFAULT_SETTINGS);

const zSettings = zSettingsBase
  .extend({
    initialBalance: zCents.optional(),
    initialMonth: zYearMonth.optional(),
  })
  .default(DEFAULT_SETTINGS);

// ---------------------------------------------------------------------------
// AppState schemas
// ---------------------------------------------------------------------------

/** Legacy v1 schema, kept for migration. */
export const appStateV1Schema = z.object({
  schemaVersion: z.literal(1),
  settings: zSettingsV1,
  recurring: z.array(zRecurringItem),
  envelopes: z.array(zEnvelopeV1),
  transactions: z.array(zTransaction),
  months: z.record(zYearMonth, zMonthData),
  years: z.record(z.string(), zYearGoalsV1),
});

export const appStateSchema = z.object({
  schemaVersion: z.literal(2),
  settings: zSettings,
  envelopes: z.array(zEnvelope),
  transactions: z.array(zTransaction),
  years: z.record(z.string(), zYearGoals),
});

export type AppStateSchema = z.infer<typeof appStateSchema>;
export type AppStateV1Schema = z.infer<typeof appStateV1Schema>;
