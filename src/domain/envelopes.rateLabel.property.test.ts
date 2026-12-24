import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { envelopeMetrics, envelopeRateLabel } from './envelopes';

// Feature: budget-dashboard, Property 10: Pourcentage affiché d'une pochette
// **Validates: Requirements 3.3**
describe("Property 10: Pourcentage affiché d'une pochette", () => {
  const arbThresholds = fc
    .integer({ min: 1, max: 199 })
    .chain((a) =>
      fc.integer({ min: a + 1, max: 200 }).map((o) => ({ alertPct: a, overPct: o })),
    );

  it('affiche Math.round(s × 100 / b) %, sans plafond à 100', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100_000_000 }),
        fc.oneof(
          fc.integer({ min: 0, max: 100_000_000 }),
          fc.integer({ min: 0, max: 1_000_000_000 }),
        ),
        arbThresholds,
        (b, s, t) => {
          const label = envelopeRateLabel(envelopeMetrics(b, s, t));
          expect(label).toBe(`${Math.round((s * 100) / b)} %`);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('dépasse 100 % lorsque le dépensé dépasse nettement le budget', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }),
        fc.integer({ min: 2, max: 10 }),
        (b, k) => {
          const label = envelopeRateLabel(
            envelopeMetrics(b, b * k, { alertPct: 80, overPct: 100 }),
          );
          expect(label).toBe(`${k * 100} %`);
        },
      ),
      { numRuns: 100 },
    );
  });
});
