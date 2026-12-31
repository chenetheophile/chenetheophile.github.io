// Feature: budget-dashboard, Property 38: Statut fixe uniforme et jamais sur « Non classé »
// **Validates: Requirements 19.3, 19.4**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { appReducer, type IdGen } from './reducer';
import { arbAppState } from '../../tests/arbitraries';
import { isFixedEnvelope } from '../domain/envelopes';
import type { Envelope } from '../domain/types';

const gen: IdGen = { newId: () => 'new-id', now: () => 0 };

const UNCLASSIFIED: Envelope = {
  id: 'unclassified',
  name: 'Non classé',
  startMonth: '2000-01',
  versions: [{ from: '2000-01', amount: 0 }],
  system: true,
};

describe('Property 38: statut fixe uniforme et jamais sur « Non classé »', () => {
  it('setFixed sets the status of a non-system envelope and leaves it otherwise unchanged', () => {
    fc.assert(
      fc.property(arbAppState, fc.nat(), fc.boolean(), (state, k, isFixed) => {
        const candidates = state.envelopes.filter((e) => e.id !== 'unclassified');
        fc.pre(candidates.length > 0);
        const target = candidates[k % candidates.length];

        const next = appReducer(state, { type: 'envelope/setFixed', id: target.id, isFixed }, gen);
        const after = next.envelopes.find((e) => e.id === target.id)!;

        expect(isFixedEnvelope(after)).toBe(isFixed);
        // La pochette reste inchangée par ailleurs.
        const { isFixed: _a, ...restBefore } = target;
        const { isFixed: _b, ...restAfter } = after;
        void _a;
        void _b;
        expect(restAfter).toEqual(restBefore);
        // Les autres pochettes et le reste de l'état sont intacts.
        expect(next.envelopes.filter((e) => e.id !== target.id)).toEqual(
          state.envelopes.filter((e) => e.id !== target.id),
        );
        expect(next.transactions).toEqual(state.transactions);
      }),
      { numRuns: 100 },
    );
  });

  it('never marks unclassified as fixed, even after setFixed true', () => {
    fc.assert(
      fc.property(arbAppState, fc.boolean(), fc.boolean(), (base, withUnclassified, isFixed) => {
        const state = {
          ...base,
          envelopes: [
            ...base.envelopes.filter((e) => e.id !== 'unclassified'),
            ...(withUnclassified ? [UNCLASSIFIED] : []),
          ],
        };
        const next = appReducer(state, { type: 'envelope/setFixed', id: 'unclassified', isFixed }, gen);
        const u = next.envelopes.find((e) => e.id === 'unclassified');
        if (u) {
          expect(isFixedEnvelope(u)).toBe(false);
          expect(u.isFixed).toBeUndefined();
        }
        expect(next).toEqual(state);
      }),
      { numRuns: 100 },
    );
  });
});
