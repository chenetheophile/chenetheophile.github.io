// Feature: budget-dashboard, Property 18: Fenêtre des graphiques
// **Validates: Requirements 10.3**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { chartWindow } from './window';
import { addMonths } from './month';
import type { YearMonth } from './types';

const ymArb: fc.Arbitrary<YearMonth> = fc
  .tuple(fc.integer({ min: 2000, max: 2100 }), fc.integer({ min: 1, max: 12 }))
  .map(([y, m]) => `${y}-${String(m).padStart(2, '0')}`);

const nArb = fc.constantFrom(1, 3, 6, 12) as fc.Arbitrary<1 | 3 | 6 | 12>;

describe('Property 18: fenêtre des graphiques', () => {
  it('has n strictly increasing months, ends at M, and is consecutive', () => {
    fc.assert(
      fc.property(ymArb, nArb, (m, n) => {
        const w = chartWindow(m, n);
        expect(w).toHaveLength(n);
        expect(w[n - 1]).toBe(m);
        for (let i = 0; i < n - 1; i++) {
          expect(w[i] < w[i + 1]).toBe(true);
          expect(addMonths(w[i], 1)).toBe(w[i + 1]);
        }
      }),
      { numRuns: 200 },
    );
  });
});
