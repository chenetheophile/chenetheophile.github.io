// Feature: budget-dashboard, Property 27: Validation des seuils
// **Validates: Requirements 15.3**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { validateThresholds } from './settings';

describe('Property 27: Validation des seuils', () => {
  it('renvoie null ssi 1 <= a < o <= 200 pour des entiers', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -50, max: 250 }),
        fc.integer({ min: -50, max: 250 }),
        (a, o) => {
          const valid = 1 <= a && a < o && o <= 200;
          expect(validateThresholds(a, o) === null).toBe(valid);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('renvoie une erreur pour tout nombre non entier', () => {
    const nonInteger = fc
      .double({ min: 0, max: 200, noNaN: true })
      .filter((x) => !Number.isInteger(x));
    fc.assert(
      fc.property(nonInteger, fc.integer({ min: 1, max: 200 }), fc.boolean(), (x, n, first) => {
        const result = first ? validateThresholds(x, n) : validateThresholds(n, x);
        expect(result).not.toBeNull();
      }),
      { numRuns: 200 },
    );
  });
});
