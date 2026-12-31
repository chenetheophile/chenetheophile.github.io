// Feature: budget-dashboard, Property 44: Aller-retour du statut « Dépense fixe »
// **Validates: Requirements 19.20, 19.21**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { deserialize, serialize } from './persistence';
import { buildExport, parseImport } from './exportImport';
import { emptyState } from '../domain/types';
import type { AppState, Envelope } from '../domain/types';

const ymArb = fc
  .tuple(fc.integer({ min: 2000, max: 2099 }), fc.integer({ min: 1, max: 12 }))
  .map(([y, m]) => `${y}-${String(m).padStart(2, '0')}`);

const envelopeArb: fc.Arbitrary<Envelope> = fc.record(
  {
    id: fc.string({ minLength: 1, maxLength: 10 }).filter((s) => s !== 'unclassified'),
    name: fc.string({ maxLength: 20 }),
    startMonth: ymArb,
    versions: fc.array(
      fc.record({ from: ymArb, amount: fc.integer({ min: 1, max: 1_000_000_000 }) }),
      { maxLength: 3 },
    ),
    isFixed: fc.constant(true as const),
  },
  { requiredKeys: ['id', 'name', 'startMonth', 'versions'] },
);

// Envelopes with unique ids, a random subset of which carry isFixed: true.
const stateArb: fc.Arbitrary<AppState> = fc
  .array(envelopeArb, { maxLength: 6 })
  .map((envs) => {
    const seen = new Set<string>();
    const envelopes = envs.filter((e) => !seen.has(e.id) && seen.add(e.id));
    return { ...emptyState(), envelopes };
  });

const nowArb = fc.date({ min: new Date('2000-01-01'), max: new Date('2099-12-31'), noInvalidDate: true });

describe('Property 44: aller-retour du statut « Dépense fixe »', () => {
  it('persistence and export/import round-trips preserve isFixed on every envelope', () => {
    fc.assert(
      fc.property(stateArb, nowArb, (state, now) => {
        const loaded = deserialize(serialize(state));
        expect(loaded).toEqual(state);
        const imported = parseImport(buildExport(state, now));
        expect(imported.ok).toBe(true);
        if (imported.ok) {
          expect(imported.state).toEqual(state);
          imported.state.envelopes.forEach((e, i) => {
            expect(e.isFixed).toBe(state.envelopes[i].isFixed);
          });
        }
      }),
      { numRuns: 100 },
    );
  });

  it('a state stored without isFixed loads with no fixed envelope', () => {
    fc.assert(
      fc.property(stateArb, (state) => {
        const stripped = {
          ...state,
          envelopes: state.envelopes.map((e) => {
            const rest: Record<string, unknown> = { ...e };
            delete rest.isFixed;
            return rest;
          }),
        };
        const loaded = deserialize(JSON.stringify(stripped));
        expect(loaded.envelopes.every((e) => e.isFixed === undefined)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('rejects any isFixed value other than true, and isFixed: true on unclassified', () => {
    const badValue = fc.oneof(
      fc.constant(false),
      fc.constant(null),
      fc.integer(),
      fc.string(),
      fc.constant('true'),
      fc.constant(1),
    );
    fc.assert(
      fc.property(stateArb, badValue, (state, bad) => {
        const env = { id: 'e1', name: 'x', startMonth: '2025-01', versions: [], isFixed: bad };
        const raw = JSON.stringify({ ...state, envelopes: [env] });
        expect(() => deserialize(raw)).toThrow();
        const unclassified = {
          id: 'unclassified',
          name: 'Non classé',
          startMonth: '2025-01',
          versions: [],
          system: true,
          isFixed: true,
        };
        expect(() =>
          deserialize(JSON.stringify({ ...state, envelopes: [unclassified] })),
        ).toThrow();
      }),
      { numRuns: 100 },
    );
  });
});
