// Feature: budget-dashboard, Property 20: Solde réel du découvert calculé
// **Validates: Requirements 11.3**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { computeBalanceChain, balancesFor } from './chain';
import { overdraftPoints } from './overdraft';
import { addMonths } from './month';
import type { AppState } from './types';
import { arbAppState, arbYearMonth } from '../../tests/arbitraries';

describe('Property 20: solde réel du découvert calculé', () => {
  it('real = solde prévisionnel de la chaîne (ou null), target = objectif saisi (ou null)', () => {
    fc.assert(
      fc.property(
        arbAppState,
        fc.option(fc.integer({ min: -10_000_000, max: 10_000_000 }), { nil: undefined }),
        fc.option(arbYearMonth, { nil: undefined }),
        arbYearMonth,
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: -6, max: 6 }),
        fc.array(
          fc.record({
            month: fc.integer({ min: 1, max: 12 }),
            value: fc.integer({ min: -5_000_000, max: 5_000_000 }),
          }),
          { maxLength: 6 },
        ),
        (base, balance, initial, selected, n, offset, targets) => {
          const months = Array.from({ length: n }, (_, k) => addMonths(selected, offset - k));
          // Put target entries on the years of the displayed months
          const years = { ...base.years };
          for (const ym of months) {
            const y = ym.slice(0, 4);
            const prev = years[y];
            const overdraftTargets: Record<number, number> = {};
            for (const t of targets) overdraftTargets[t.month] = t.value;
            years[y] = {
              savingsReal: {},
              ...(prev ?? {}),
              overdraftTargets: prev ? { ...prev.overdraftTargets, ...overdraftTargets } : overdraftTargets,
            };
          }
          const state: AppState = {
            ...base,
            years,
            settings: { ...base.settings, initialBalance: balance, initialMonth: initial },
          };
          const chain = computeBalanceChain(state, selected);
          const points = overdraftPoints(state, chain, months);

          expect(points.map((p) => p.ym)).toEqual(months);
          for (const p of points) {
            const b = balancesFor(chain, p.ym);
            expect(p.real).toBe(b === null ? null : b.forecast);
            const expectedTarget =
              state.years[p.ym.slice(0, 4)]?.overdraftTargets[Number(p.ym.slice(5, 7))] ?? null;
            expect(p.target).toBe(expectedTarget);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
