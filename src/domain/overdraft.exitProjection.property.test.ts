// Feature: budget-dashboard, Property 21: Projection de sortie du découvert
// **Validates: Requirements 11.6, 11.7, 11.8, 11.9**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { exitProjection } from './overdraft';
import { chartWindow } from './window';
import { addMonths, monthsBetween } from './month';
import type { MonthBalances } from './chain';
import type { YearMonth } from './types';

const ymArb: fc.Arbitrary<YearMonth> = fc
  .tuple(fc.integer({ min: 2000, max: 2100 }), fc.integer({ min: 1, max: 12 }))
  .map(([y, m]) => `${y}-${String(m).padStart(2, '0')}`);

// One optional forecast (cents) per month of the 12-month window.
const forecastsArb = fc.array(
  fc.option(fc.integer({ min: -2_000_000, max: 2_000_000 }), { nil: null }),
  { minLength: 12, maxLength: 12 },
);

describe('Property 21: projection de sortie du découvert', () => {
  it('matches the specification for any chain and selected month', () => {
    fc.assert(
      fc.property(ymArb, forecastsArb, (selected, forecasts) => {
        const window = chartWindow(selected, 12);
        const chain = new Map<YearMonth, MonthBalances>();
        const pts: Array<{ ym: YearMonth; r: number }> = [];
        window.forEach((ym, i) => {
          const f = forecasts[i];
          if (f !== null) {
            chain.set(ym, { opening: 0, actual: f, forecast: f });
            pts.push({ ym, r: f });
          }
        });

        const result = exitProjection(chain, selected);
        const last = pts[pts.length - 1];

        if (last === undefined || last.ym !== selected) {
          expect(result).toEqual({ kind: 'notEstimable' });
          return;
        }
        if (last.r >= 0) {
          expect(result).toEqual({ kind: 'noOverdraft' });
          return;
        }
        const first = pts[0];
        if (pts.length < 2 || last.r <= first.r) {
          expect(result).toEqual({ kind: 'notEstimable' });
          return;
        }
        // Smallest k >= 1 with rn + k*(rn-r1)/d >= 0, i.e. rn*d + k*(rn-r1) >= 0
        const d = monthsBetween(first.ym, last.ym);
        let k = 1;
        while (last.r * d + k * (last.r - first.r) < 0) k++;
        expect(result).toEqual({ kind: 'date', ym: addMonths(selected, k) });
      }),
      { numRuns: 200 },
    );
  });

  it('projects a concrete example', () => {
    // r1 = -1200 at 2025-01, rn = -600 at 2025-07 -> slope 100/month -> k = 6
    const chain = new Map<YearMonth, MonthBalances>([
      ['2025-01', { opening: 0, actual: -1200, forecast: -1200 }],
      ['2025-07', { opening: 0, actual: -600, forecast: -600 }],
    ]);
    expect(exitProjection(chain, '2025-07')).toEqual({ kind: 'date', ym: '2026-01' });
  });
});
