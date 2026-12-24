import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { envelopeMetrics } from './envelopes';

// Feature: budget-dashboard, Property 9: Indicateurs et statut de pochette
// **Validates: Requirements 3.1, 3.2, 3.7, 3.8, 3.9**
describe('Property 9: Indicateurs et statut de pochette', () => {
  const arbThresholds = fc
    .integer({ min: 1, max: 199 })
    .chain((a) => fc.integer({ min: a + 1, max: 200 }).map((o) => ({ alertPct: a, overPct: o })));
  const arbAmount = fc.oneof(
    fc.integer({ min: 0, max: 20 }),
    fc.integer({ min: 0, max: 100_000_000 }),
  );

  it('gap, remaining, barPct et statut sont cohérents', () => {
    fc.assert(
      fc.property(arbAmount, arbAmount, arbThresholds, (b, s, t) => {
        const m = envelopeMetrics(b, s, t);
        expect(m.gap).toBe(b - s);
        expect(m.remaining).toBe(Math.max(0, b - s));
        expect(m.barPct).toBeGreaterThanOrEqual(0);
        expect(m.barPct).toBeLessThanOrEqual(100);

        if (b === 0 && s === 0) {
          expect(m.status).toBe('ok');
          expect(m.barPct).toBe(0);
        } else if (s * 100 < b * t.alertPct) {
          expect(m.status).toBe('ok');
        } else if (s * 100 > b * t.overPct) {
          expect(m.status).toBe('over');
        } else {
          expect(m.status).toBe('warn');
        }
      }),
      { numRuns: 200 },
    );
  });

  it('statut exact aux seuils (frontières)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }),
        arbThresholds,
        (b, t) => {
          // s * 100 === b * alertPct requires b * alertPct divisible by 100
          const s = (b * t.alertPct) / 100;
          if (Number.isInteger(s)) {
            expect(envelopeMetrics(b, s, t).status).not.toBe('ok');
          }
          const o = (b * t.overPct) / 100;
          if (Number.isInteger(o)) {
            expect(envelopeMetrics(b, o, t).status).not.toBe('over');
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
