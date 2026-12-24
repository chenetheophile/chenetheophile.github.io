// Feature: budget-dashboard, Property 4: Unicité des noms parmi les pochettes non terminées
// **Validates: Requirements 2.2**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { validateEnvelopeName } from './validation';
import type { Envelope, YearMonth } from './types';

// Small alphabet (with case and whitespace variants) to force frequent collisions.
const nameArb = fc
  .tuple(
    fc.constantFrom('', ' ', '  '),
    fc.constantFrom('a', 'A', 'b', 'B', 'ab', 'Ab', 'AB'),
    fc.constantFrom('', ' ', '  '),
  )
  .map(([l, core, r]) => l + core + r);

const ymArb: fc.Arbitrary<YearMonth> = fc
  .tuple(fc.integer({ min: 2023, max: 2026 }), fc.integer({ min: 1, max: 12 }))
  .map(([y, m]) => `${y}-${String(m).padStart(2, '0')}` as YearMonth);

const envelopeArb = (id: string): fc.Arbitrary<Envelope> =>
  fc
    .record({
      name: nameArb,
      startMonth: ymArb,
      endMonth: fc.option(ymArb, { nil: undefined }),
    })
    .map(({ name, startMonth, endMonth }) => {
      const e: Envelope = { id, name, startMonth, versions: [] };
      if (endMonth !== undefined) e.endMonth = endMonth;
      return e;
    });

const envelopesArb = fc
  .integer({ min: 0, max: 6 })
  .chain((n) =>
    fc.tuple(...Array.from({ length: n }, (_, i) => envelopeArb(`e${i}`))),
  );

describe('Property 4: unicité des noms parmi les pochettes non terminées', () => {
  it('renvoie une erreur ssi une autre pochette non terminée porte le même nom normalisé', () => {
    fc.assert(
      fc.property(envelopesArb, ymArb, nameArb, (envelopes, month, candidate) => {
        const expectedConflict = envelopes.some(
          (e) =>
            e.name.trim().toLowerCase() === candidate.trim().toLowerCase() &&
            (e.endMonth === undefined || e.endMonth >= month),
        );
        const result = validateEnvelopeName(candidate, envelopes, month);
        expect(result !== null).toBe(expectedConflict);
      }),
      { numRuns: 200 },
    );
  });

  it('ignore la pochette elle-même (selfId)', () => {
    fc.assert(
      fc.property(envelopesArb, ymArb, (envelopes, month) => {
        for (const e of envelopes) {
          const others = envelopes.filter((o) => o.id !== e.id);
          const expected = others.some(
            (o) =>
              o.name.trim().toLowerCase() === e.name.trim().toLowerCase() &&
              (o.endMonth === undefined || o.endMonth >= month),
          );
          expect(validateEnvelopeName(e.name, envelopes, month, e.id) !== null).toBe(expected);
        }
      }),
      { numRuns: 100 },
    );
  });
});
