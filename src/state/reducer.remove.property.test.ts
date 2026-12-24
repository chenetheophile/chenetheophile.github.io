// Feature: budget-dashboard, Property 7: Suppression de pochette sans effet sur le passé
// **Validates: Requirements 2.6, 2.7, 2.9**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { appReducer, type IdGen } from './reducer';
import { isEnvelopeActive, monthEnvelopes } from '../domain/envelopes';
import { addMonths } from '../domain/month';
import { arbAppState } from '../../tests/arbitraries';

const gen: IdGen = { newId: () => 'new-id', now: () => 1 };

describe('Property 7: suppression de pochette sans effet sur le passé', () => {
  it('ne change pas les mois < M, retire la pochette des mois >= M, la supprime physiquement ssi startMonth >= M', () => {
    const arbCase = arbAppState
      .filter((s) => s.envelopes.length > 0)
      .chain((state) =>
        fc
          .record({
            index: fc.integer({ min: 0, max: state.envelopes.length - 1 }),
            offset: fc.integer({ min: 0, max: 24 }),
          })
          .map(({ index, offset }) => {
            const p = state.envelopes[index];
            const candidate = addMonths(p.startMonth, offset);
            const M = isEnvelopeActive(p, candidate) ? candidate : p.startMonth;
            return { state, p, M };
          }),
      );

    fc.assert(
      fc.property(arbCase, ({ state, p, M }) => {
        const after = appReducer(state, { type: 'envelope/remove', id: p.id, from: M }, gen);

        for (let k = -8; k <= 8; k++) {
          const m = addMonths(M, k);
          const before = monthEnvelopes(state, m);
          const now = monthEnvelopes(after, m);
          if (m < M) {
            // endMonth is the only field the removal may add to a past envelope
            const strip = (list: typeof before) =>
              list.map(({ envelope, metrics }) => ({
                envelope: { ...envelope, endMonth: undefined },
                metrics,
              }));
            expect(strip(now)).toEqual(strip(before));
          } else {
            expect(now.some((x) => x.envelope.id === p.id)).toBe(false);
          }
        }

        expect(after.envelopes.some((e) => e.id === p.id)).toBe(!(p.startMonth >= M));
      }),
      { numRuns: 100 },
    );
  });
});
