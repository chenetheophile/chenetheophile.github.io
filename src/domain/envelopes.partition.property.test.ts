// Feature: budget-dashboard, Property 42: Partition des pochettes en charges fixes et autres
// **Validates: Requirements 19.5, 19.15**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { partitionEnvelopes, monthEnvelopes, isFixedEnvelope } from './envelopes';
import { computeMonthSummary } from './summary';
import { arbAppState, arbYearMonth } from '../../tests/arbitraries';

describe('Property 42: partition des pochettes en charges fixes et autres', () => {
  it('returns disjoint order-preserving lists covering the input, with fixedBudget matching the summary', () => {
    fc.assert(
      fc.property(arbAppState, arbYearMonth, (state, ym) => {
        const items = monthEnvelopes(state, ym);
        const { fixed, others } = partitionEnvelopes(items);

        // Union = original, disjoint (by reference), order preserved.
        expect(fixed.length + others.length).toBe(items.length);
        expect(new Set([...fixed, ...others]).size).toBe(items.length);
        expect(items.filter((i) => fixed.includes(i))).toEqual(fixed);
        expect(items.filter((i) => others.includes(i))).toEqual(others);
        for (const i of items) {
          expect(fixed.includes(i) !== others.includes(i)).toBe(true);
        }

        expect(fixed.every((i) => isFixedEnvelope(i.envelope))).toBe(true);
        expect(others.some((i) => isFixedEnvelope(i.envelope))).toBe(false);

        const sum = fixed.reduce((acc, i) => acc + i.metrics.budget, 0);
        expect(sum).toBe(computeMonthSummary(state, ym).fixedBudget);
      }),
      { numRuns: 100 },
    );
  });
});
