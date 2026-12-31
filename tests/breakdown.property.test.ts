// Feature: budget-dashboard, Property 17: Répartition proportionnelle
// Feature: budget-dashboard, Property 43: Répartition avec charges fixes

import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { breakdownSegments } from '../src/domain/breakdown';
import type { MonthSummary } from '../src/domain/summary';
import { arbCents } from './arbitraries';

// ---------------------------------------------------------------------------
// Arbitraries specific to this module
// ---------------------------------------------------------------------------

/** Generates a MonthSummary with arbitrary (but structurally valid) values. */
const arbMonthSummary: fc.Arbitrary<MonthSummary> = fc.record({
  previousIncome: fc.integer({ min: 0, max: 100_000_000 }),
  income: fc.integer({ min: 0, max: 100_000_000 }),
  envelopeBudget: fc.integer({ min: 0, max: 100_000_000 }),
  expenses: fc.integer({ min: 0, max: 100_000_000 }),
  remaining: fc.integer({ min: -100_000_000, max: 100_000_000 }),
  fixedBudget: fc.integer({ min: 0, max: 100_000_000 }),
  freeBudget: fc.integer({ min: -100_000_000, max: 100_000_000 }),
  fixedUpcoming: fc.integer({ min: 0, max: 100_000_000 }),
  freeRemaining: fc.integer({ min: -100_000_000, max: 100_000_000 }),
  hasFixed: fc.boolean(),
});

/** Generates a list of envelope summaries with positive spent amounts. */
const arbEnvelopeList = fc.array(
  fc.record({
    name: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0),
    spent: arbCents,
    isFixed: fc.boolean(),
  }),
  { maxLength: 8 },
);

function summaryOf(overrides: Partial<MonthSummary>): MonthSummary {
  return {
    previousIncome: 0,
    income: 0,
    envelopeBudget: 0,
    expenses: 0,
    remaining: 0,
    fixedBudget: 0,
    freeBudget: 0,
    fixedUpcoming: 0,
    freeRemaining: 0,
    hasFixed: false,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Property 17 / 43: Répartition proportionnelle
// Validates: Requirements 9.1, 9.2, 9.3, 19.18
// ---------------------------------------------------------------------------

describe('Property 17: breakdownSegments – répartition proportionnelle', () => {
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

  it('le total est Σ spent + fixedUpcoming + max(0, freeRemaining)', () => {
    fc.assert(
      fc.property(arbMonthSummary, arbEnvelopeList, (summary, envelopes) => {
        const segments = breakdownSegments(summary, envelopes);
        if (segments.length === 0) return true;

        const expectedTotal =
          envelopes.reduce((acc, e) => acc + e.spent, 0) +
          summary.fixedUpcoming +
          Math.max(0, summary.freeRemaining);

        const actualTotal = segments.reduce((acc, s) => acc + s.amount, 0);
        return actualTotal === expectedTotal;
      }),
      { numRuns: 100 },
    );
  });

  it("le type d'un segment de pochette est 'fixed' si et seulement si la pochette est fixe", () => {
    fc.assert(
      fc.property(arbMonthSummary, arbEnvelopeList, (summary, envelopes) => {
        const segments = breakdownSegments(summary, envelopes);
        return segments
          .filter((s) => s.kind === 'fixed' || s.kind === 'envelope')
          .every((s) => {
            // Names may repeat in generated data: any envelope with this name and spent matching.
            const matches = envelopes.filter((e) => e.name === s.key && e.spent === s.amount);
            return matches.some((e) => e.isFixed === (s.kind === 'fixed'));
          });
      }),
      { numRuns: 100 },
    );
  });

  it('retourne [] lorsque la somme totale est nulle', () => {
    const result = breakdownSegments(summaryOf({}), []);
    expect(result).toHaveLength(0);
  });

  it('retourne [] lorsque freeRemaining est négatif et les enveloppes sont vides', () => {
    const summary = summaryOf({
      previousIncome: 200,
      expenses: 300,
      remaining: -100,
      freeRemaining: -100,
    });
    const result = breakdownSegments(summary, []);
    expect(result).toHaveLength(0);
  });

  it("n'inclut pas de segment pour les enveloppes avec spent = 0", () => {
    const summary = summaryOf({
      previousIncome: 500,
      income: 500,
      envelopeBudget: 200,
      expenses: 100,
      remaining: 400,
      freeRemaining: 400,
    });
    const envelopes = [
      { name: 'Courses', spent: 100, isFixed: false },
      { name: 'Loisirs', spent: 0, isFixed: false },
    ];
    const segments = breakdownSegments(summary, envelopes);
    expect(segments.some((s) => s.label === 'Loisirs')).toBe(false);
    expect(segments.some((s) => s.label === 'Courses')).toBe(true);
    expect(segments.some((s) => s.label === 'Marge restante')).toBe(true);
  });

  it('produit les segments fixed, fixedUpcoming et available', () => {
    const summary = summaryOf({
      previousIncome: 2000,
      expenses: 300,
      remaining: 1700,
      fixedUpcoming: 900,
      freeRemaining: 800,
      hasFixed: true,
    });
    const segments = breakdownSegments(summary, [
      { name: 'Loyer', spent: 0, isFixed: true },
      { name: 'Courses', spent: 300, isFixed: false },
    ]);
    expect(segments.map((s) => [s.kind, s.amount])).toEqual([
      ['envelope', 300],
      ['fixedUpcoming', 900],
      ['available', 800],
    ]);
    expect(segments.reduce((a, s) => a + s.amount, 0)).toBe(2000);
  });
});
