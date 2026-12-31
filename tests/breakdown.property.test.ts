// Feature: budget-dashboard, Property 17: Répartition proportionnelle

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

// ---------------------------------------------------------------------------
// Property 17: Répartition proportionnelle
// Validates: Requirements 9.1, 9.2, 9.3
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

  it('le montant total des segments est égal à Σ spent + fixedUpcoming + max(0, freeRemaining)', () => {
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

  it('retourne [] lorsque la somme totale est nulle', () => {
    // No envelopes, remaining <= 0 → total is 0
    const zeroSummary: MonthSummary = {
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
    };
    const result = breakdownSegments(zeroSummary, []);
    expect(result).toHaveLength(0);
  });

  it('retourne [] lorsque remaining est négatif et les enveloppes sont vides', () => {
    const summary: MonthSummary = {
      previousIncome: 200,
      income: 0,
      envelopeBudget: 0,
      expenses: 300,
      remaining: -100,
      fixedBudget: 0,
      freeBudget: 0,
      fixedUpcoming: 0,
      freeRemaining: -100,
      hasFixed: false,
    };
    const result = breakdownSegments(summary, []);
    expect(result).toHaveLength(0);
  });

  it("n'inclut pas de segment pour les enveloppes avec spent = 0", () => {
    const summary: MonthSummary = {
      previousIncome: 500,
      income: 500,
      envelopeBudget: 200,
      expenses: 100,
      remaining: 400,
      fixedBudget: 0,
      freeBudget: 0,
      fixedUpcoming: 0,
      freeRemaining: 400,
      hasFixed: false,
    };
    const envelopes = [
      { name: 'Courses', spent: 100, isFixed: false },
      { name: 'Loisirs', spent: 0, isFixed: false },
    ];
    const segments = breakdownSegments(summary, envelopes);
    expect(segments.some((s) => s.label === 'Loisirs')).toBe(false);
    expect(segments.some((s) => s.label === 'Courses')).toBe(true);
    expect(segments.some((s) => s.label === 'Disponible')).toBe(true);
  });
});
