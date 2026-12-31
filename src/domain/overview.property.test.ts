// Feature: budget-dashboard, Property 40: Barres en cascade bornées et alignées
// **Validates: Requirements 19.10, 19.11**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { overviewBars } from './overview';
import type { MonthSummary } from './summary';

const EPS = 1e-9;

const arbSummary: fc.Arbitrary<MonthSummary> = fc
  .record({
    previousIncome: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 100_000_000 })),
    fixedBudget: fc.integer({ min: 0, max: 150_000_000 }),
    fixedUpcoming: fc.integer({ min: 0, max: 150_000_000 }),
    expenses: fc.integer({ min: 0, max: 150_000_000 }),
    income: fc.integer({ min: 0, max: 100_000_000 }),
    freeRemaining: fc.integer({ min: -150_000_000, max: 150_000_000 }),
    hasFixed: fc.boolean(),
  })
  .map((r) => ({
    previousIncome: r.previousIncome,
    income: r.income,
    envelopeBudget: r.fixedBudget,
    expenses: r.expenses,
    remaining: r.previousIncome - r.expenses,
    fixedBudget: r.fixedBudget,
    freeBudget: r.previousIncome - r.fixedBudget,
    fixedUpcoming: r.fixedUpcoming,
    freeRemaining: r.freeRemaining,
    hasFixed: r.hasFixed,
  }));

describe('Property 40: Barres en cascade bornées et alignées', () => {
  it('returns four ordered, bounded and aligned bars', () => {
    fc.assert(
      fc.property(arbSummary, (summary) => {
        const bars = overviewBars(summary);
        expect(bars.map((b) => b.key)).toEqual(['income', 'fixed', 'free', 'freeRemaining']);
        for (const b of bars) {
          expect(b.offsetPct).toBeGreaterThanOrEqual(0);
          expect(b.widthPct).toBeGreaterThanOrEqual(0);
          expect(b.offsetPct + b.widthPct).toBeLessThanOrEqual(100 + EPS);
        }
        const [, fixed, free, rem] = bars;
        expect(fixed.offsetPct).toBe(0);
        expect(Math.abs(free.offsetPct - (fixed.offsetPct + fixed.widthPct))).toBeLessThanOrEqual(EPS);
        expect(rem.offsetPct).toBeGreaterThanOrEqual(free.offsetPct - EPS);
        expect(rem.widthPct).toBeLessThanOrEqual(free.widthPct + EPS);
        expect(
          Math.abs(rem.offsetPct + rem.widthPct - (free.offsetPct + free.widthPct)),
        ).toBeLessThanOrEqual(EPS);
      }),
      { numRuns: 200 },
    );
  });

  it('has all widths equal to 0 when previousIncome = 0', () => {
    fc.assert(
      fc.property(arbSummary, (s) => {
        const bars = overviewBars({ ...s, previousIncome: 0, freeBudget: -s.fixedBudget });
        for (const b of bars) expect(b.widthPct).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});
