// Feature: budget-dashboard, Property 18: Répartition proportionnelle

import * as fc from 'fast-check';
import { describe, it } from 'vitest';
import { breakdownSegments } from '../src/domain/breakdown';
import type { MonthSummary } from '../src/domain/summary';
import { arbCents } from './arbitraries';

// ---------------------------------------------------------------------------
// Arbitraries specific to this module
// ---------------------------------------------------------------------------

/** Generates a MonthSummary with arbitrary (but structurally valid) values. */
const arbMonthSummary: fc.Arbitrary<MonthSummary> = fc.record({
  income: fc.integer({ min: 0, max: 100_000_000 }),
  fixedCharges: fc.integer({ min: 0, max: 100_000_000 }),
  variableExpenses: fc.integer({ min: 0, max: 100_000_000 }),
  remaining: fc.integer({ min: -100_000_000, max: 100_000_000 }),
});

/** Generates a list of envelope summaries with positive spent amounts. */
const arbEnvelopeList = fc.array(
  fc.record({
    name: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0),
    spent: arbCents,
  }),
  { maxLength: 8 },
);

// ---------------------------------------------------------------------------
// Property 18: Répartition proportionnelle
// Validates: Requirements 12.1, 12.2, 12.3
// ---------------------------------------------------------------------------

describe('Property 18: breakdownSegments – répartition proportionnelle', () => {
  it('chaque segment a un montant strictement positif', () => {
    fc.assert(
      fc.property(arbMonthSummary, arbEnvelopeList, (summary, envelopes) => {
        const segments = breakdownSegments(summary, envelopes);
        return segments.every((s) => s.amount > 0);
      }),
      { numRuns: 100 },
    );
  });

  it("la somme des shares vaut 1 à 1e-9 près lorsque la liste n'est pas vide", () => {
    fc.assert(
      fc.property(arbMonthSummary, arbEnvelopeList, (summary, envelopes) => {
        const segments = breakdownSegments(summary, envelopes);
        if (segments.length === 0) return true;
        const sumShares = segments.reduce((acc, s) => acc + s.share, 0);
        return Math.abs(sumShares - 1) < 1e-9;
      }),
      { numRuns: 100 },
    );
  });

  it(
    'le montant total des segments est égal à fixedCharges + Σ spent + max(0, remaining)',
    () => {
      fc.assert(
        fc.property(arbMonthSummary, arbEnvelopeList, (summary, envelopes) => {
          const segments = breakdownSegments(summary, envelopes);
          if (segments.length === 0) return true;

          const expectedTotal =
            summary.fixedCharges +
            envelopes.reduce((acc, e) => acc + e.spent, 0) +
            Math.max(0, summary.remaining);

          const actualTotal = segments.reduce((acc, s) => acc + s.amount, 0);
          return actualTotal === expectedTotal;
        }),
        { numRuns: 100 },
      );
    },
  );

  it('retourne [] lorsque la somme totale est nulle', () => {
    // Build a summary + envelopes that produce a zero total:
    // fixedCharges=0, all spent=0, remaining<=0
    const zeroSummary: MonthSummary = {
      income: 0,
      fixedCharges: 0,
      variableExpenses: 0,
      remaining: 0,
    };
    const result = breakdownSegments(zeroSummary, []);
    expect(result).toHaveLength(0);
  });

  it('retourne [] lorsque remaining est négatif et les autres montants sont nuls', () => {
    const summary: MonthSummary = {
      income: 0,
      fixedCharges: 0,
      variableExpenses: 100,
      remaining: -100,
    };
    const result = breakdownSegments(summary, []);
    expect(result).toHaveLength(0);
  });
});
