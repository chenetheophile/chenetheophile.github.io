// Feature: budget-dashboard, Property 5: Activité d'une pochette
// **Validates: Requirements 2.3**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { isEnvelopeActive } from './envelopes';
import type { Envelope, YearMonth } from './types';

const ymArb: fc.Arbitrary<YearMonth> = fc
  .tuple(fc.integer({ min: 2020, max: 2030 }), fc.integer({ min: 1, max: 12 }))
  .map(([y, m]) => `${y}-${String(m).padStart(2, '0')}`);

const envelopeArb: fc.Arbitrary<Envelope> = fc
  .record({
    startMonth: ymArb,
    endMonth: fc.option(ymArb, { nil: undefined }),
  })
  .map(({ startMonth, endMonth }) => {
    const e: Envelope = { id: 'e', name: 'e', startMonth, versions: [] };
    if (endMonth !== undefined) e.endMonth = endMonth;
    return e;
  });

describe("Property 5: activité d'une pochette", () => {
  it('is active iff startMonth <= m and (no endMonth or m <= endMonth)', () => {
    fc.assert(
      fc.property(envelopeArb, ymArb, (e, m) => {
        const expected =
          e.startMonth <= m && (e.endMonth === undefined || m <= e.endMonth);
        expect(isEnvelopeActive(e, m)).toBe(expected);
      }),
      { numRuns: 200 },
    );
  });
});
