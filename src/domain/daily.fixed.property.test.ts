// Feature: budget-dashboard, Property 41: Plafond par jour calculé hors charges fixes
// **Validates: Requirements 8.1, 8.3, 19.8, 19.12**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { computeMonthSummary } from './summary';
import { dailyBudget } from './daily';
import { addDays } from './month';
import type { IsoDate } from './types';
import { arbAppState, arbAppStateNoFixed, arbYearMonth } from '../../tests/arbitraries';

const arbToday = fc
  .date({ min: new Date('2000-01-01T12:00:00Z'), max: new Date('2100-12-31T12:00:00Z'), noInvalidDate: true })
  .map((d) => d.toISOString().slice(0, 10) as IsoDate);
const arbOffset = fc.integer({ min: 0, max: 400 });

describe('Property 41: Plafond par jour calculé hors charges fixes', () => {
  it('perDay × days ≤ max(0, freeRemaining) et exhausted = (freeRemaining ≤ 0)', () => {
    fc.assert(
      fc.property(arbAppState, arbYearMonth, arbToday, arbOffset, (state, ym, today, offset) => {
        const s = computeMonthSummary(state, ym);
        const end = addDays(today, offset);
        const r = dailyBudget(s.freeRemaining, today, end);
        expect(r).toEqual(dailyBudget(s.freeRemaining, today, end));
        expect(r.perDay * r.days).toBeLessThanOrEqual(Math.max(0, s.freeRemaining));
        expect(r.perDay).toBe(Math.floor(Math.max(0, s.freeRemaining) / r.days));
        expect(r.exhausted).toBe(s.freeRemaining <= 0);
      }),
      { numRuns: 100 },
    );
  });

  it('sans pochette fixe active : identique à dailyBudget(remaining)', () => {
    fc.assert(
      fc.property(arbAppStateNoFixed, arbYearMonth, arbToday, arbOffset, (state, ym, today, offset) => {
        const s = computeMonthSummary(state, ym);
        const end = addDays(today, offset);
        expect(dailyBudget(s.freeRemaining, today, end)).toEqual(dailyBudget(s.remaining, today, end));
      }),
      { numRuns: 100 },
    );
  });
});
