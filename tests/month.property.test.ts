// Feature: budget-dashboard, Property 1: Navigation mensuelle réversible

import * as fc from 'fast-check';
import { describe, it } from 'vitest';
import { addMonths, monthIndex, yearOf } from '../src/domain/month';
import { arbYearMonth } from './arbitraries';

// ---------------------------------------------------------------------------
// Property 1: Navigation mensuelle réversible
// Validates: Requirements 1.3, 1.4
// ---------------------------------------------------------------------------

describe('Property 1: addMonths – navigation mensuelle réversible', () => {
  it('addMonths(addMonths(m, 1), -1) = m (aller-retour)', () => {
    fc.assert(
      fc.property(arbYearMonth, (m) => {
        return addMonths(addMonths(m, 1), -1) === m;
      }),
      { numRuns: 100 },
    );
  });

  it('addMonths(m, 1) > m (le mois suivant est strictement postérieur)', () => {
    fc.assert(
      fc.property(arbYearMonth, (m) => {
        return addMonths(m, 1) > m;
      }),
      { numRuns: 100 },
    );
  });

  it("le mois de addMonths(m, 1) vaut 1 exactement quand m est en décembre, avec l'année incrémentée de 1", () => {
    fc.assert(
      fc.property(arbYearMonth, (m) => {
        const next = addMonths(m, 1);
        const isDecember = monthIndex(m) === 12;
        const nextIsJanuary = monthIndex(next) === 1;
        const yearIncremented = yearOf(next) === yearOf(m) + 1;

        if (isDecember) {
          // Must wrap to January of the next year
          return nextIsJanuary && yearIncremented;
        } else {
          // Must NOT be January-wrap
          return !nextIsJanuary || !yearIncremented;
        }
      }),
      { numRuns: 100 },
    );
  });
});
