import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { validateInitialPair } from './settings';
import type { Cents, YearMonth } from './types';

// Feature: budget-dashboard, Property 28: Validation du solde de départ
// **Validates: Requirements 15.7**
describe('Property 28: Validation du solde de départ', () => {
  const arbBalance = fc.option(fc.integer({ min: -100_000_000, max: 100_000_000 }), {
    nil: undefined,
  });
  const arbMonth = fc.option(
    fc
      .tuple(fc.integer({ min: 2000, max: 2100 }), fc.integer({ min: 1, max: 12 }))
      .map(([y, m]) => `${y}-${String(m).padStart(2, '0')}` as YearMonth),
    { nil: undefined },
  );

  it('renvoie null si et seulement si le solde et le mois sont tous deux présents ou tous deux absents', () => {
    fc.assert(
      fc.property(arbBalance, arbMonth, (balance, month) => {
        const both = balance !== undefined && month !== undefined;
        const neither = balance === undefined && month === undefined;
        expect(validateInitialPair(balance as Cents | undefined, month) === null).toBe(
          both || neither,
        );
      }),
      { numRuns: 200 },
    );
  });
});
