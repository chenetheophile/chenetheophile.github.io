import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { parseAmount, formatInput } from './money';

// Feature: budget-dashboard, Property 2: Aller-retour et rejet des montants
// **Validates: Requirements 4.6, 5.4, 15.8**
describe('Property 2: Aller-retour et rejet des montants', () => {
  it('parseAmount(formatInput(c)) = c pour c dans [1, 100 000 000], virgule ou point', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100_000_000 }), (c) => {
        const s = formatInput(c);
        expect(parseAmount(s)).toEqual({ ok: true, value: c });
        expect(parseAmount(s.replace(',', '.'))).toEqual({ ok: true, value: c });
      }),
      { numRuns: 200 },
    );
  });

  it('parseAmount(formatInput(c), négatif et zéro autorisés) = c pour c dans [-100 000 000, 100 000 000]', () => {
    fc.assert(
      fc.property(fc.integer({ min: -100_000_000, max: 100_000_000 }), (c) => {
        const opts = { allowNegative: true, allowZero: true };
        const s = formatInput(c);
        expect(parseAmount(s, opts)).toEqual({ ok: true, value: c });
        expect(parseAmount(s.replace(',', '.'), opts)).toEqual({ ok: true, value: c });
      }),
      { numRuns: 200 },
    );
  });

  // Oracle: a Montant_Valide is a positive decimal with at most 2 decimals, in [0,01 ; 1 000 000].
  const isValidAmount = (s: string): boolean => {
    const t = s.trim();
    if (!/^\d+([.,]\d{1,2})?$/.test(t)) return false;
    const n = Number(t.replace(',', '.'));
    return n >= 0.01 && n <= 1_000_000;
  };

  const arbInvalid = fc
    .oneof(
      fc.string({ maxLength: 15 }),
      fc.stringMatching(/^-?[0-9]{0,8}([.,][0-9]{0,4})?$/),
      fc.constantFrom('', '   ', '0', '0,00', '-5', '-0,01', '1,234', '1000000,01', '1 000', 'abc', '1,2,3', '1e3', ',', '.5x'),
      fc.integer({ min: 100_000_001, max: 999_999_999 }).map((c) => formatInput(c)),
    )
    .filter((s) => !isValidAmount(s));

  it('renvoie une erreur pour toute chaîne qui n’est pas un Montant_Valide', () => {
    fc.assert(
      fc.property(arbInvalid, (s) => {
        expect(parseAmount(s).ok).toBe(false);
      }),
      { numRuns: 300 },
    );
  });
});
