import type { AppState, Cents, Envelope, YearGoals, YearMonth } from '../domain/types';
import { DEFAULT_SETTINGS } from '../domain/types';
import { addMonths, monthIndex, yearOf } from '../domain/month';
import { setAmountFrom } from '../domain/versions';
import { attachedMonth, buildPeriodIndex } from '../domain/period';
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
    savingsReal: {},
  };
}

function getOrCreateYear(state: AppState, year: number): YearGoals {
  return state.years[String(year)] ?? emptyYearGoals();
}

function setMonthValue(
  record: Record<number, Cents>,
  month: number,
  value: Cents | undefined,
): Record<number, Cents> {
  const next = { ...record };
  if (value === undefined) {
    delete next[month];
  } else {
    next[month] = value;
  }
  return next;
}

// ---------------------------------------------------------------------------
// appReducer
// ---------------------------------------------------------------------------

/**
 * Pure reducer for AppState.
 * Validation is not performed here; forms handle that before dispatching.
 */
export function appReducer(state: AppState, action: Action, gen: IdGen): AppState {
  switch (action.type) {
    // -----------------------------------------------------------------------
    // Envelopes
    // -----------------------------------------------------------------------

    case 'envelope/add': {
      const id = gen.newId();
      const { name, startMonth, budget } = action;
      const newEnvelope: Envelope = {
        id,
        name,
        startMonth,
        versions: [{ from: startMonth, amount: budget }],
      };
      if (action.isFixed === true) newEnvelope.isFixed = true;
      return { ...state, envelopes: [...state.envelopes, newEnvelope] };
    }

    case 'envelope/setFixed': {
      if (action.id === 'unclassified') return state;
      return {
        ...state,
        envelopes: state.envelopes.map((e) => {
          if (e.id !== action.id) return e;
          if (action.isFixed) return { ...e, isFixed: true as const };
          const { isFixed: _removed, ...rest } = e;
          void _removed;
          return rest;
        }),
      };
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
      const { id, from } = action;
      const target = state.envelopes.find((e) => e.id === id);
      if (!target) return state;

      let envelopes: Envelope[];
      if (target.startMonth >= from) {
        envelopes = state.envelopes.filter((e) => e.id !== id);
      } else {
        const candidate: YearMonth = addMonths(from, -1);
        const endMonth =
          target.endMonth !== undefined && target.endMonth < candidate
            ? target.endMonth
            : candidate;
        envelopes = state.envelopes.map((e) => (e.id === id ? { ...e, endMonth } : e));
      }

      let reassigned = false;
      const idx = buildPeriodIndex(state.transactions);
      const transactions = state.transactions.map((tx) => {
        if (tx.type === 'expense' && tx.envelopeId === id && attachedMonth(tx, idx) >= from) {
          reassigned = true;
          return { ...tx, envelopeId: 'unclassified' };
        }
        return tx;
      });

      if (reassigned && !envelopes.some((e) => e.id === 'unclassified')) {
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
    // Goals
    // -----------------------------------------------------------------------

    case 'goals/setOverdraftTarget': {
      const { ym, value } = action;
      const year = yearOf(ym);
      const goals = getOrCreateYear(state, year);
      const updated: YearGoals = {
        ...goals,
        overdraftTargets: setMonthValue(goals.overdraftTargets, monthIndex(ym), value),
      };
      return { ...state, years: { ...state.years, [String(year)]: updated } };
    }

    case 'goals/setSavingsGoal': {
      const { year, field, value } = action;
      const goals = getOrCreateYear(state, year);
      const updated: YearGoals =
        field === 'monthly'
          ? { ...goals, savingsMonthly: value }
          : { ...goals, savingsAnnual: value };
      return { ...state, years: { ...state.years, [String(year)]: updated } };
    }

    case 'goals/setSavingsReal': {
      const { ym, value } = action;
      const year = yearOf(ym);
      const goals = getOrCreateYear(state, year);
      const updated: YearGoals = {
        ...goals,
        savingsReal: setMonthValue(goals.savingsReal, monthIndex(ym), value),
      };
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
      const { initialBalance, initialMonth } = state.settings;
      const settings = { ...DEFAULT_SETTINGS, colors: { ...DEFAULT_SETTINGS.colors } };
      if (initialBalance !== undefined) settings.initialBalance = initialBalance;
      if (initialMonth !== undefined) settings.initialMonth = initialMonth;
      return { ...state, settings };
    }

    // -----------------------------------------------------------------------
    // Full state replacement (import)
    // -----------------------------------------------------------------------

    case 'state/replace': {
      return action.state;
    }

    default: {
      void (action as never);
      return state;
    }
  }
}
