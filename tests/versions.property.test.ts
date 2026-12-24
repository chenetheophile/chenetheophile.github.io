// Feature: budget-dashboard, Property 6: Versionnage des budgets sans effet rétroactif

import * as fc from 'fast-check';
import { describe, it } from 'vitest';
import { addMonths } from '../src/domain/month';
import type { AmountVersion, YearMonth } from '../src/domain/types';
import { amountFor, setAmountFrom } from '../src/domain/versions';
import { arbAmountVersions, arbCents, arbYearMonth } from './arbitraries';

// ---------------------------------------------------------------------------
// Property 6: Versionnage des budgets sans effet rétroactif
// Validates: Requirements 2.5
// ---------------------------------------------------------------------------

/**
 * Returns true when the interval ]f, m] (f exclusive, m inclusive) contains
 * at least one version `from` from the original list V.
 * Used to identify months where V already has a version that overrides after f.
 */
function hasVersionInInterval(
  versions: AmountVersion[],
  f: YearMonth,
  m: YearMonth,
): boolean {
  return versions.some((v) => v.from > f && v.from <= m);
}

describe('Property 6: setAmountFrom – versionnage sans effet rétroactif', () => {
  it('les mois antérieurs à f restent inchangés après setAmountFrom(V, f, a)', () => {
    fc.assert(
      fc.property(arbAmountVersions, arbYearMonth, arbCents, (V, f, a) => {
        const Vprime = setAmountFrom(V, f, a);

        // Pick a month strictly before f to verify no change
        const mBefore = addMonths(f, -1);
        return amountFor(Vprime, mBefore) === amountFor(V, mBefore);
      }),
      { numRuns: 100 },
    );
  });

  it('plusieurs mois antérieurs à f sont tous inchangés', () => {
    fc.assert(
      fc.property(
        arbAmountVersions,
        arbYearMonth,
        arbCents,
        fc.integer({ min: 1, max: 6 }),
        (V, f, a, stepsBack) => {
          const Vprime = setAmountFrom(V, f, a);

          // Check stepsBack months before f
          for (let i = 1; i <= stepsBack; i++) {
            const mBefore = addMonths(f, -i);
            if (amountFor(Vprime, mBefore) !== amountFor(V, mBefore)) {
              return false;
            }
          }
          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  it('amountFor(V′, f) vaut a (le mois de départ lui-même est mis à jour)', () => {
    fc.assert(
      fc.property(arbAmountVersions, arbYearMonth, arbCents, (V, f, a) => {
        const Vprime = setAmountFrom(V, f, a);
        return amountFor(Vprime, f) === a;
      }),
      { numRuns: 100 },
    );
  });

  it('pour tout m >= f sans version de V dans ]f, m], amountFor(V′, m) vaut a', () => {
    fc.assert(
      fc.property(
        arbAmountVersions,
        arbYearMonth,
        arbCents,
        fc.integer({ min: 0, max: 12 }),
        (V, f, a, stepsForward) => {
          const Vprime = setAmountFrom(V, f, a);
          const m = addMonths(f, stepsForward);

          // Skip months where V already has an overriding version in ]f, m]
          if (hasVersionInInterval(V, f, m)) return true;

          return amountFor(Vprime, m) === a;
        },
      ),
      { numRuns: 100 },
    );
  });

  it('les versions de V qui débutent après f sont préservées dans V′', () => {
    fc.assert(
      fc.property(arbAmountVersions, arbYearMonth, arbCents, (V, f, a) => {
        const Vprime = setAmountFrom(V, f, a);

        // For each version in V that starts strictly after f, the amount
        // at that month in V′ should equal the amount at that month in V
        // (since those versions supersede whatever f introduced)
        return V.filter((v) => v.from > f).every(
          (v) => amountFor(Vprime, v.from) === amountFor(V, v.from),
        );
      }),
      { numRuns: 100 },
    );
  });

  it('V′ est triée par `from` croissant', () => {
    fc.assert(
      fc.property(arbAmountVersions, arbYearMonth, arbCents, (V, f, a) => {
        const Vprime = setAmountFrom(V, f, a);
        for (let i = 1; i < Vprime.length; i++) {
          if (Vprime[i].from <= Vprime[i - 1].from) return false;
        }
        return true;
      }),
      { numRuns: 100 },
    );
  });
});
