import type { AppState, Envelope, YearGoals } from '../domain/types';
import { DEFAULT_SETTINGS } from '../domain/types';
import { setAmountFrom } from '../domain/recurring';
import type { Action } from './actions';

// ---------------------------------------------------------------------------
// IdGen interface
// ---------------------------------------------------------------------------

/**
 * Injectable generator for identifiers and timestamps.
 * In production: { newId: crypto.randomUUID, now: Date.now }
 * In tests: deterministic stubs.
 */
export interface IdGen {
  newId(): string;
  now(): number;
}

// ---------------------------------------------------------------------------
// Unclassified envelope constant
// ---------------------------------------------------------------------------

const UNCLASSIFIED_ENVELOPE: Envelope = {
  id: 'unclassified',
  name: 'Non classé',
  startMonth: '2000-01',
  versions: [{ from: '2000-01', amount: 0 }],
  system: true,
};

// ---------------------------------------------------------------------------
// Year helpers
// ---------------------------------------------------------------------------

function emptyYearGoals(): YearGoals {
  return {
    overdraftTargets: {},
    realBalances: {},
    savingsReal: {},
  };
}

function getOrCreateYear(state: AppState, year: number): YearGoals {
  return state.years[String(year)] ?? emptyYearGoals();
}

// ---------------------------------------------------------------------------
// appReducer
// ---------------------------------------------------------------------------

/**
 * Pure reducer for AppState.
 * Validation is not performed here — forms handle that before dispatching.
 *
 * Requirements: 2.1, 2.3, 2.4, 2.5, 3.1, 3.4, 3.5, 3.6, 4.3, 4.4,
 *               5.1, 5.4, 5.5, 5.6, 7.4, 8.4, 8.5, 8.6, 10.1,
 *               13.1, 14.1, 14.4, 18.2, 18.4, 18.5, 18.6
 */
export function appReducer(state: AppState, action: Action, gen: IdGen): AppState {
  switch (action.type) {

    // -----------------------------------------------------------------------
    // Recurring items
    // -----------------------------------------------------------------------

    case 'recurring/add': {
      const id = gen.newId();
      const { item, amount } = action;
      // Build the initial version list: one entry at startMonth with the given amount
      const newItem = {
        ...item,
        id,
        versions: [{ from: item.startMonth, amount }],
      };
      return { ...state, recurring: [...state.recurring, newItem] };
    }

    case 'recurring/update': {
      return {
        ...state,
        recurring: state.recurring.map((r) =>
          r.id === action.id ? { ...r, ...action.patch } : r,
        ),
      };
    }

    case 'recurring/setAmount': {
      return {
        ...state,
        recurring: state.recurring.map((r) =>
          r.id === action.id
            ? { ...r, versions: setAmountFrom(r.versions, action.from, action.amount) }
            : r,
        ),
      };
    }

    case 'recurring/remove': {
      return {
        ...state,
        recurring: state.recurring.filter((r) => r.id !== action.id),
      };
    }

    case 'recurring/toggleChecked': {
      const { id, ym } = action;
      const existing = state.months[ym];
      const checked = existing?.checked ?? [];
      const isChecked = checked.includes(id);
      const newChecked = isChecked
        ? checked.filter((c) => c !== id)
        : [...checked, id];
      return {
        ...state,
        months: {
          ...state.months,
          [ym]: {
            ...existing,
            checked: newChecked,
          },
        },
      };
    }

    // -----------------------------------------------------------------------
    // Envelopes
    // -----------------------------------------------------------------------

    case 'envelope/add': {
      const id = gen.newId();
      const { name, startMonth, budget } = action;
      const newEnvelope: import('../domain/types').Envelope = {
        id,
        name,
        startMonth,
        versions: [{ from: startMonth, amount: budget }],
      };
      return { ...state, envelopes: [...state.envelopes, newEnvelope] };
    }

    case 'envelope/rename': {
      return {
        ...state,
        envelopes: state.envelopes.map((e) =>
          e.id === action.id ? { ...e, name: action.name } : e,
        ),
      };
    }

    case 'envelope/setBudget': {
      return {
        ...state,
        envelopes: state.envelopes.map((e) =>
          e.id === action.id
            ? { ...e, versions: setAmountFrom(e.versions, action.from, action.budget) }
            : e,
        ),
      };
    }

    case 'envelope/remove': {
      const { id } = action;
      // Check whether any expense transactions reference this envelope
      const hasExpenses = state.transactions.some(
        (tx) => tx.type === 'expense' && tx.envelopeId === id,
      );

      // Remap all expense transactions that referenced this envelope to 'unclassified'
      const transactions = state.transactions.map((tx) =>
        tx.type === 'expense' && tx.envelopeId === id
          ? { ...tx, envelopeId: 'unclassified' }
          : tx,
      );

      // Add the unclassified envelope if needed and not already present
      let envelopes = state.envelopes.filter((e) => e.id !== id);
      if (hasExpenses && !envelopes.some((e) => e.id === 'unclassified')) {
        envelopes = [...envelopes, UNCLASSIFIED_ENVELOPE];
      }

      return { ...state, envelopes, transactions };
    }

    // -----------------------------------------------------------------------
    // Transactions
    // -----------------------------------------------------------------------

    case 'tx/add': {
      const id = gen.newId();
      const createdAt = gen.now();
      const tx = { ...action.tx, id, createdAt };
      return { ...state, transactions: [...state.transactions, tx] };
    }

    case 'tx/update': {
      return {
        ...state,
        transactions: state.transactions.map((tx) =>
          tx.id === action.id
            ? { ...action.tx, id: tx.id, createdAt: tx.createdAt }
            : tx,
        ),
      };
    }

    case 'tx/remove': {
      return {
        ...state,
        transactions: state.transactions.filter((tx) => tx.id !== action.id),
      };
    }

    // -----------------------------------------------------------------------
    // Month data
    // -----------------------------------------------------------------------

    case 'month/setOpening': {
      const { ym, value } = action;
      const existing = state.months[ym];
      if (value === undefined) {
        // Remove the openingBalance field, keep the rest
        const { openingBalance: _removed, ...rest } = existing ?? { checked: [] };
        return {
          ...state,
          months: {
            ...state.months,
            [ym]: { ...rest },
          },
        };
      }
      return {
        ...state,
        months: {
          ...state.months,
          [ym]: {
            ...existing,
            checked: existing?.checked ?? [],
            openingBalance: value,
          },
        },
      };
    }

    // -----------------------------------------------------------------------
    // Year goals
    // -----------------------------------------------------------------------

    case 'year/setOverdraft': {
      const { year, month, field, value } = action;
      const goals = getOrCreateYear(state, year);
      let updated: YearGoals;
      if (field === 'target') {
        const overdraftTargets = { ...goals.overdraftTargets };
        if (value === undefined) {
          delete overdraftTargets[month];
        } else {
          overdraftTargets[month] = value;
        }
        updated = { ...goals, overdraftTargets };
      } else {
        const realBalances = { ...goals.realBalances };
        if (value === undefined) {
          delete realBalances[month];
        } else {
          realBalances[month] = value;
        }
        updated = { ...goals, realBalances };
      }
      return { ...state, years: { ...state.years, [String(year)]: updated } };
    }

    case 'year/setSavingsGoal': {
      const { year, field, value } = action;
      const goals = getOrCreateYear(state, year);
      const updated: YearGoals =
        field === 'monthly'
          ? { ...goals, savingsMonthly: value }
          : { ...goals, savingsAnnual: value };
      return { ...state, years: { ...state.years, [String(year)]: updated } };
    }

    case 'year/setSavingsReal': {
      const { year, month, value } = action;
      const goals = getOrCreateYear(state, year);
      const savingsReal = { ...goals.savingsReal };
      if (value === undefined) {
        delete savingsReal[month];
      } else {
        savingsReal[month] = value;
      }
      const updated: YearGoals = { ...goals, savingsReal };
      return { ...state, years: { ...state.years, [String(year)]: updated } };
    }

    // -----------------------------------------------------------------------
    // Settings
    // -----------------------------------------------------------------------

    case 'settings/update': {
      return {
        ...state,
        settings: { ...state.settings, ...action.patch },
      };
    }

    case 'settings/reset': {
      return {
        ...state,
        settings: { ...DEFAULT_SETTINGS, colors: { ...DEFAULT_SETTINGS.colors } },
      };
    }

    // -----------------------------------------------------------------------
    // Full state replacement (import)
    // -----------------------------------------------------------------------

    case 'state/replace': {
      return action.state;
    }

    default: {
      // Exhaustiveness check — the cast suppresses the unused-variable lint
      void (action as never);
      return state;
    }
  }
}
