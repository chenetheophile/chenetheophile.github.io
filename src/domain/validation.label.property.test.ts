import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { validateLabel } from './validation';

// Feature: budget-dashboard, Property 3: Validation des intitulés
// **Validates: Requirements 4.7, 5.4**
describe('Property 3: Validation des intitulés', () => {
  const ws = fc
    .array(fc.constantFrom(' ', '\t', '\n'), { maxLength: 5 })
    .map((a) => a.join(''));
  const core = fc.string({ minLength: 0, maxLength: 80 });
  const arbLabel = fc.oneof(
    fc.string({ maxLength: 100 }),
    fc.tuple(ws, core, ws).map(([a, b, c]) => a + b + c),
    fc.integer({ min: 55, max: 65 }).chain((n) =>
      fc.tuple(ws, fc.string({ minLength: n, maxLength: n }), ws).map(([a, b, c]) => a + b + c),
    ),
  );

  it('renvoie null si et seulement si 1 <= s.trim().length <= 60', () => {
    fc.assert(
      fc.property(arbLabel, (s) => {
        const len = s.trim().length;
        const valid = len >= 1 && len <= 60;
        expect(validateLabel(s) === null).toBe(valid);
      }),
      { numRuns: 200 },
    );
  });
});
