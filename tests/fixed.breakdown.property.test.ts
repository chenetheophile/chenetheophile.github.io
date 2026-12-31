// Feature: budget-dashboard, Property 43: Conservation de la répartition avec dépenses fixes
// **Validates: Requirements 9.1, 19.12, 19.18**
import * as fc from 'fast-check';
import { describe, it } from 'vitest';
import { breakdownSegments } from '../src/domain/breakdown';
import { monthEnvelopes } from '../src/domain/envelopes';
import { computeMonthSummary } from '../src/domain/summary';
import type { AppState, YearMonth } from '../src/domain/types';
import { arbAppStateNoFixed, arbAppStateNoSalary, arbYearMonth } from './arbitraries';

function segmentsFor(state: AppState, ym: YearMonth) {
  const summary = computeMonthSummary(state, ym);
  const rows = monthEnvelopes(state, ym).map(({ envelope, metrics }) => ({
    name: envelope.name,
    spent: metrics.spent,
    isFixed: envelope.isFixed === true,
  }));
  return { summary, rows, segments: breakdownSegments(summary, rows) };
}

describe('Property 43: conservation de la répartition avec dépenses fixes', () => {
  it('segments positifs, somme = previousIncome, fixedUpcoming/available exacts, type fixed ssi pochette fixe', () => {
    fc.assert(
      fc.property(arbAppStateNoSalary, arbYearMonth, (state, ym) => {
        const { summary, rows, segments } = segmentsFor(state, ym);
        fc.pre(summary.freeRemaining >= 0);

        if (!segments.every((s) => s.amount > 0)) return false;
        if (segments.reduce((a, s) => a + s.amount, 0) !== summary.previousIncome) return false;

        const upcoming = segments.find((s) => s.kind === 'fixedUpcoming');
        if (upcoming && upcoming.amount !== summary.fixedUpcoming) return false;
        if (!upcoming && summary.fixedUpcoming !== 0) return false;

        const available = segments.find((s) => s.kind === 'available');
        if (available && available.amount !== summary.freeRemaining) return false;
        if (!available && summary.freeRemaining !== 0) return false;

        // Envelope segments come first, in row order, skipping zero amounts.
        const envSegments = segments.filter((s) => s.kind === 'envelope' || s.kind === 'fixed');
        const expected = rows.filter((r) => r.spent > 0);
        if (envSegments.length !== expected.length) return false;
        return envSegments.every(
          (s, i) => s.amount === expected[i].spent && (s.kind === 'fixed') === expected[i].isFixed,
        );
      }),
      { numRuns: 200 },
    );
  });

  it('sans pochette fixe, égal au modèle de référence sans dépenses fixes', () => {
    fc.assert(
      fc.property(arbAppStateNoFixed, arbYearMonth, (state, ym) => {
        const { summary, rows, segments } = segmentsFor(state, ym);
        fc.pre(summary.freeRemaining >= 0);

        const reference = rows
          .filter((r) => r.spent > 0)
          .map((r) => ({ kind: 'envelope', amount: r.spent }));
        if (summary.freeRemaining > 0) {
          reference.push({ kind: 'available', amount: summary.freeRemaining });
        }
        const actual = segments.map((s) => ({ kind: s.kind, amount: s.amount }));
        return JSON.stringify(actual) === JSON.stringify(reference);
      }),
      { numRuns: 200 },
    );
  });
});
