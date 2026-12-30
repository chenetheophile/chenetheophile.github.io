// Feature: budget-dashboard, Property 11: Pochettes proposées à la saisie
// **Validates: Requirements 4.4**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { selectableEnvelopes, isEnvelopeActive } from './envelopes';
import { buildPeriodIndex, periodOf } from './period';
import type { Envelope } from './types';
import { arbAppState, arbIsoDate } from '../../tests/arbitraries';

const unclassified: Envelope = {
  id: 'unclassified',
  name: 'Non classé',
  startMonth: '2020-01',
  versions: [],
  system: true,
};

describe('Property 11: pochettes proposées à la saisie', () => {
  it('contient exactement les pochettes actives au mois de la date, sans « Non classé »', () => {
    fc.assert(
      fc.property(arbAppState, arbIsoDate, fc.boolean(), (state, date, withUnclassified) => {
        const s = withUnclassified
          ? { ...state, envelopes: [...state.envelopes, unclassified] }
          : state;
        const ym = periodOf(date, buildPeriodIndex(s.transactions));
        const result = selectableEnvelopes(s, ym);

        const expectedIds = s.envelopes
          .filter((e) => e.id !== 'unclassified' && isEnvelopeActive(e, ym))
          .map((e) => e.id);

        expect(result.map((e) => e.id).sort()).toEqual([...expectedIds].sort());
        expect(result.some((e) => e.id === 'unclassified')).toBe(false);
        for (const e of result) {
          expect(e.startMonth <= ym).toBe(true);
          expect(e.endMonth === undefined || ym <= e.endMonth).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });
});
