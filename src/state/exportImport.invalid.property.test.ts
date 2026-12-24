// Feature: budget-dashboard, Property 30: Rejet des fichiers d'import invalides
// **Validates: Requirements 16.3, 16.4**
import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { parseImport } from './exportImport';
import { emptyState } from '../domain/types';

const validTx = {
  id: 't1',
  type: 'expense',
  date: '2025-01-15',
  amount: 100,
  label: 'x',
  createdAt: 0,
};

const wrap = (over: Record<string, unknown>) => ({
  format: 'budget-dashboard',
  version: 2,
  exportedAt: '2025-01-01T00:00:00.000Z',
  state: emptyState(),
  ...over,
});

const nonInteger = fc.double({ noNaN: true, noDefaultInfinity: true }).filter((n) => !Number.isInteger(n));

const invalidTextArb = fc.oneof(
  // random strings (almost never valid JSON of the right form)
  fc.string(),
  // truncated JSON
  fc.string().map((s) => '{"format":"budget-dashboard",' + s),
  // arbitrary JSON values
  fc.jsonValue().map((v) => JSON.stringify(v)),
  // wrong format
  fc
    .string()
    .filter((s) => s !== 'budget-dashboard')
    .map((format) => JSON.stringify(wrap({ format }))),
  // wrong version
  fc
    .integer()
    .filter((v) => v !== 1 && v !== 2)
    .map((version) => JSON.stringify(wrap({ version }))),
  fc.string().map((version) => JSON.stringify(wrap({ version }))),
  // missing/invalid state
  fc.jsonValue().map((state) => JSON.stringify(wrap({ state: { schemaVersion: 99, state } }))),
  // non-integer amount in a transaction
  nonInteger.map((amount) =>
    JSON.stringify(
      wrap({ state: { ...emptyState(), transactions: [{ ...validTx, amount }] } }),
    ),
  ),
  // non-integer amount in a version-1 file
  nonInteger.map((amount) =>
    JSON.stringify(
      wrap({
        version: 1,
        state: {
          schemaVersion: 1,
          settings: emptyState().settings,
          recurring: [],
          envelopes: [],
          transactions: [{ ...validTx, amount }],
          months: {},
          years: {},
        },
      }),
    ),
  ),
);

describe('Property 30: rejet des fichiers d\'import invalides', () => {
  it('parseImport returns { ok: false } for any invalid import file', () => {
    fc.assert(
      fc.property(invalidTextArb, (text) => {
        const result = parseImport(text, '2025-06-15');
        return result.ok === false && typeof result.error === 'string' && result.error.length > 0;
      }),
      { numRuns: 200 },
    );
  });
});
