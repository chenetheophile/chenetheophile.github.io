import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { dailyBudget } from './daily';
import { addDays, daysBetween } from './month';
import type { IsoDate } from './types';

// Feature: budget-dashboard, Property 16: Budget journalier jusqu'Ã  la fin de la période
// **Validates: Requirements 8.1, 8.2**
describe("Property 16: Budget journalier jusqu'Ã  la fin de la période", () => {
  const dateArb = fc
    .date({ min: new Date('2000-01-01T12:00:00Z'), max: new Date('2100-12-31T12:00:00Z'), noInvalidDate: true })
    .map((d) => d.toISOString().slice(0, 10) as IsoDate);

  it('days, perDay et exhausted respectent la formule', () => {
    fc.assert(
      fc.property(dateArb, fc.integer({ min: 0, max: 400 }), fc.integer({ min: -100_000_000, max: 100_000_000 }), (t, offset, remaining) => {
        const e = addDays(t, offset);
        const r = dailyBudget(remaining, t, e);
        const expectedDays = daysBetween(t, e) + 1;
        const pos = Math.max(0, remaining);

        expect(r.days).toBe(expectedDays);
        expect(r.days).toBeGreaterThanOrEqual(1);
        expect(r.days).toBeLessThanOrEqual(401);
        expect(r.perDay).toBe(Math.floor(pos / r.days));
        expect(r.perDay * r.days).toBeLessThanOrEqual(pos);
        expect(r.exhausted).toBe(remaining <= 0);
      }),
      { numRuns: 200 },
    );
  });
});
