import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { effectiveAnnualTarget, monthlySavingsTarget } from './savings';
import type { YearGoals } from './types';

// Feature: budget-dashboard, Property 22: Objectif d'épargne du mois
// **Validates: Requirements 12.4, 12.6**
describe("Property 22: Objectif d'épargne du mois", () => {
  const arbOpt = fc.option(fc.integer({ min: 0, max: 100_000_000 }), { nil: undefined });

  it('monthlySavingsTarget and effectiveAnnualTarget follow the fallback rules', () => {
    fc.assert(
      fc.property(arbOpt, arbOpt, (monthly, annual) => {
        const goals: YearGoals = {
          overdraftTargets: {},
          savingsReal: {},
          savingsMonthly: monthly,
          savingsAnnual: annual,
        };
        const expMonthly =
          monthly !== undefined
            ? monthly
            : annual !== undefined
              ? Math.round(annual / 12)
              : undefined;
        const expAnnual =
          annual !== undefined ? annual : monthly !== undefined ? 12 * monthly : undefined;
        expect(monthlySavingsTarget(goals)).toBe(expMonthly);
        expect(effectiveAnnualTarget(goals)).toBe(expAnnual);
      }),
      { numRuns: 100 },
    );
  });

  it('returns undefined when goals are absent', () => {
    expect(monthlySavingsTarget(undefined)).toBeUndefined();
    expect(effectiveAnnualTarget(undefined)).toBeUndefined();
  });
});
