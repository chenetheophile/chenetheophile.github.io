// Feature: budget-dashboard, Property 23: Progression annuelle de l'épargne
// **Validates: Requirements 12.7, 12.8**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { savingsProgress } from './savings';
import type { YearGoals } from './types';

const realArb = fc
  .array(fc.option(fc.integer({ min: 0, max: 100_000_000 }), { nil: undefined }), {
    minLength: 12,
    maxLength: 12,
  })
  .map((arr) => {
    const rec: Record<number, number> = {};
    arr.forEach((v, i) => {
      if (v !== undefined) rec[i + 1] = v;
    });
    return rec;
  });

describe('Property 23: progression annuelle de l\'épargne', () => {
  it('computes total, remaining, pct and barPct from the annual target', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_200_000_000 }), realArb, (A, savingsReal) => {
        const goals: YearGoals = { overdraftTargets: {}, savingsAnnual: A, savingsReal };
        const p = savingsProgress(goals);
        expect(p).not.toBeNull();
        const total = Object.values(savingsReal).reduce((a, b) => a + b, 0);
        expect(p!.total).toBe(total);
        expect(p!.remaining).toBe(Math.max(0, A - total));
        expect(p!.pct).toBe(Math.round((total / A) * 100));
        expect(p!.barPct).toBeGreaterThanOrEqual(0);
        expect(p!.barPct).toBeLessThanOrEqual(100);
      }),
      { numRuns: 100 },
    );
  });

  it('returns null without any target', () => {
    expect(savingsProgress({ overdraftTargets: {}, savingsReal: { 1: 500 } })).toBeNull();
    expect(savingsProgress(undefined)).toBeNull();
  });
});
