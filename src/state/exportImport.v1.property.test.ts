// Feature: budget-dashboard, Property 31: Import de données v1
// **Validates: Requirements 16.5**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { parseImport } from './exportImport';
import { migrateV1 } from './migration';
import { arbAppStateV1, arbIsoDate } from '../../tests/arbitraries';

describe('Property 31: import de données v1', () => {
  it('parseImport of a version-1 file equals migrateV1 of the state for the same date', () => {
    fc.assert(
      fc.property(arbAppStateV1, arbIsoDate, (v1, today) => {
        const text = JSON.stringify({
          format: 'budget-dashboard',
          version: 1,
          exportedAt: '2024-01-01T00:00:00.000Z',
          state: v1,
        });
        const result = parseImport(text, today);
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.state).toEqual(migrateV1(v1, today));
        }
      }),
      { numRuns: 100 },
    );
  });
});
