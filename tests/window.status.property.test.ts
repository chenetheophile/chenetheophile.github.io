// Feature: budget-dashboard, Property 19: Statut des points de suivi

import * as fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { pointStatus } from '../src/domain/window';

// ---------------------------------------------------------------------------
// Property 19: Statut des points de suivi
// Validates: Requirements 10.4, 10.7, 10.8, 10.9
// ---------------------------------------------------------------------------

const arbCents = fc.integer({ min: -100_000_000, max: 100_000_000 });
const arbNullableCents = fc.option(arbCents, { nil: null });

describe('Property 19: pointStatus', () => {
  it('suit la règle null / neutral / met / missed pour tout couple (réel, objectif)', () => {
    fc.assert(
      fc.property(arbNullableCents, arbNullableCents, (real, target) => {
        const status = pointStatus(real, target);
        if (real === null) return status === null;
        if (target === null) return status === 'neutral';
        return status === (real >= target ? 'met' : 'missed');
      }),
      { numRuns: 100 },
    );
  });

  it('réel égal à l’objectif est atteint (frontière)', () => {
    fc.assert(
      fc.property(arbCents, (v) => pointStatus(v, v) === 'met'),
      { numRuns: 100 },
    );
  });

  it('exemples', () => {
    expect(pointStatus(null, 100)).toBeNull();
    expect(pointStatus(50, null)).toBe('neutral');
    expect(pointStatus(100, 100)).toBe('met');
    expect(pointStatus(99, 100)).toBe('missed');
  });
});
