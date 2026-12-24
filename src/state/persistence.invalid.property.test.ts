// Feature: budget-dashboard, Property 25: Rejet des données stockées invalides
// **Validates: Requirements 13.3**
import { beforeEach, describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { loadState } from './persistence';
import { emptyState } from '../domain/types';
import { appStateSchema, appStateV1Schema } from './schema';

const STORAGE_KEY = 'budget-dashboard:v1';

function isValidStored(raw: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return false;
  }
  return appStateSchema.safeParse(parsed).success || appStateV1Schema.safeParse(parsed).success;
}

/** Strings that are not valid JSON, or JSON that matches neither schema. */
const invalidRawArb = fc
  .oneof(
    fc.string(),
    fc.string().map((s) => '{' + s),
    fc.jsonValue().map((v) => JSON.stringify(v)),
    fc.record({ schemaVersion: fc.integer({ min: 3, max: 99 }) }).map((v) => JSON.stringify(v)),
    fc.record({ schemaVersion: fc.constant(2), settings: fc.jsonValue() }).map((v) => JSON.stringify(v)),
  )
  .filter((raw) => !isValidStored(raw));

describe('Property 25: rejet des données stockées invalides', () => {
  beforeEach(() => localStorage.clear());

  it('returns an empty state with an error and backs up the raw string unchanged', () => {
    fc.assert(
      fc.property(invalidRawArb, (raw) => {
        localStorage.clear();
        localStorage.setItem(STORAGE_KEY, raw);

        const { state, error } = loadState();

        expect(state).toEqual(emptyState());
        expect(error).toBeTruthy();

        const backups: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i)!;
          if (key.startsWith('budget-dashboard:backup:')) backups.push(localStorage.getItem(key)!);
        }
        expect(backups).toContain(raw);
      }),
      { numRuns: 150 },
    );
  });
});
