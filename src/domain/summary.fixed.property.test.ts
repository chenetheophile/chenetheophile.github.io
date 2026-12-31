// Feature: budget-dashboard, Property 39: Indicateurs de dépenses fixes conformes au modèle de référence
// **Validates: Requirements 19.5, 19.6, 19.7, 19.8, 19.12**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { computeMonthSummary } from './summary';
import { isEnvelopeActive, isFixedEnvelope } from './envelopes';
import { attachedMonth, buildPeriodIndex } from './period';
import { amountFor } from './versions';
import { arbAppState, arbAppStateNoFixed, arbYearMonth } from '../../tests/arbitraries';

describe('Property 39: indicateurs de dépenses fixes conformes au modèle de référence', () => {
  it('fixedBudget, freeBudget, fixedUpcoming et freeRemaining suivent le modèle de référence', () => {
    fc.assert(
      fc.property(arbAppState, arbYearMonth, (state, ym) => {
        const s = computeMonthSummary(state, ym);
        const idx = buildPeriodIndex(state.transactions);
        const spentOf = (id: string): number =>
          state.transactions
            .filter((t) => t.type === 'expense' && t.envelopeId === id && attachedMonth(t, idx) === ym)
            .reduce((a, t) => a + t.amount, 0);

        const fixed = state.envelopes.filter((e) => isFixedEnvelope(e) && isEnvelopeActive(e, ym));
        const fixedBudget = fixed.reduce((a, e) => a + (amountFor(e.versions, ym) ?? 0), 0);
        const fixedUpcoming = fixed.reduce(
          (a, e) => a + Math.max(0, (amountFor(e.versions, ym) ?? 0) - spentOf(e.id)),
          0,
        );

        expect(s.hasFixed).toBe(fixed.length > 0);
        expect(s.fixedBudget).toBe(fixedBudget);
        expect(s.freeBudget).toBe(s.previousIncome - fixedBudget);
        expect(s.fixedUpcoming).toBe(fixedUpcoming);
        expect(s.freeRemaining).toBe(s.remaining - fixedUpcoming);

        // Formule alternative : revenu − dépenses non fixes − Σ max(budget, dépensé) des fixes
        const fixedIds = new Set(fixed.map((e) => e.id));
        const nonFixedExpenses = state.transactions
          .filter(
            (t) =>
              t.type === 'expense' &&
              attachedMonth(t, idx) === ym &&
              !(t.envelopeId !== undefined && fixedIds.has(t.envelopeId)),
          )
          .reduce((a, t) => a + t.amount, 0);
        const fixedMax = fixed.reduce(
          (a, e) => a + Math.max(amountFor(e.versions, ym) ?? 0, spentOf(e.id)),
          0,
        );
        expect(s.freeRemaining).toBe(s.previousIncome - nonFixedExpenses - fixedMax);
      }),
      { numRuns: 100 },
    );
  });

  it('sans pochette fixe active : hasFixed faux, valeurs neutres', () => {
    fc.assert(
      fc.property(arbAppStateNoFixed, arbYearMonth, (state, ym) => {
        const s = computeMonthSummary(state, ym);
        expect(s.hasFixed).toBe(false);
        expect(s.fixedBudget).toBe(0);
        expect(s.freeBudget).toBe(s.previousIncome);
        expect(s.fixedUpcoming).toBe(0);
        expect(s.freeRemaining).toBe(s.remaining);
      }),
      { numRuns: 100 },
    );
  });
});
