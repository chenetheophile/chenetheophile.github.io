/* eslint-disable react-hooks/refs, react-hooks/set-state-in-effect, react-refresh/only-export-components */
/**
 * AppContext — central React state provider.
 *
 * Wraps useReducer + persistence + selectedMonth into a single context.
 * Memoised selector hooks are exported for use by child components.
 *
 * Requirements: 1.1, 1.5, 7.9, 16.1, 16.2, 16.3, 16.4
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AppState, IsoDate, YearMonth } from '../domain/types';
import { buildPeriodIndex, currentMonth, periodStart, periodEnd, type PeriodIndex } from '../domain/period';
import { today as defaultToday } from './clock';
import { loadState, saveState } from './persistence';
import { appReducer, type IdGen } from './reducer';
import type { Action } from './actions';

// Domain selectors (imported statically for ESM compatibility)
import { computeMonthSummary } from '../domain/summary';
import { isFixedEnvelope, monthEnvelopes } from '../domain/envelopes';
import { computeBalanceChain, balancesFor, type MonthBalances } from '../domain/chain';
import { monthTransactions } from '../domain/history';
import { breakdownSegments } from '../domain/breakdown';
import { dailyBudget } from '../domain/daily';

// ---------------------------------------------------------------------------
// IdGen (production)
// ---------------------------------------------------------------------------

/** Fallback UUID v4 for non-HTTPS contexts (local network, Android HTTP). */
function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // RFC 4122 v4 fallback using Math.random
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const productionIdGen: IdGen = {
  newId: () => generateId(),
  now: () => Date.now(),
};

// ---------------------------------------------------------------------------
// Context value type
// ---------------------------------------------------------------------------

export interface AppContextValue {
  state: AppState;
  dispatch: (action: Action) => void;
  selectedMonth: YearMonth;
  setSelectedMonth: (ym: YearMonth) => void;
  today: IsoDate;
  /** Error from a failed localStorage.setItem (quota, private mode, …) */
  saveError: string | null;
  /** Error from corrupted stored data at load time */
  storageError: string | null;
  /** Period index memoised on state.transactions. */
  periodIndex: PeriodIndex;
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const AppContext = createContext<AppContextValue | null>(null);

// ---------------------------------------------------------------------------
// AppProvider
// ---------------------------------------------------------------------------

interface AppProviderProps {
  children: ReactNode;
  /** Inject a custom clock function for tests (default: clock.today). */
  clockFn?: () => IsoDate;
}

export function AppProvider({ children, clockFn }: AppProviderProps): React.JSX.Element {
  const clockRef = useRef(clockFn ?? defaultToday);
  const todayValue: IsoDate = clockRef.current();

  // Load initial state once — synchronous, before first render
  const [initResult] = useState(() => loadState());

  const [state, dispatchRaw] = useReducer(
    (s: AppState, action: Action) => appReducer(s, action, productionIdGen),
    initResult.state,
  );

  // selectedMonth initialised to the current month (requirement 1.1)
  const [selectedMonth, setSelectedMonth] = useState<YearMonth>(() =>
    currentMonth(todayValue, buildPeriodIndex(initResult.state.transactions)),
  );

  const periodIndex = useMemo(() => buildPeriodIndex(state.transactions), [state.transactions]);

  const [saveError, setSaveError] = useState<string | null>(null);
  const storageError = initResult.error;

  // Persist state after every change (requirements 16.1, 16.4).
  // Skip the very first effect run (the state just came from loadState).
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const result = saveState(state);
    if (!result.ok) {
      setSaveError(result.error);
    } else {
      setSaveError(null);
    }
  }, [state]);

  const dispatch = useCallback((action: Action) => {
    dispatchRaw(action);
  }, []);

  const value: AppContextValue = useMemo(
    () => ({
      state,
      dispatch,
      selectedMonth,
      setSelectedMonth,
      today: todayValue,
      saveError,
      storageError,
      periodIndex,
    }),
    [state, dispatch, selectedMonth, todayValue, saveError, storageError, periodIndex],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// ---------------------------------------------------------------------------
// useAppContext
// ---------------------------------------------------------------------------

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (ctx === null) {
    throw new Error('useAppContext must be used inside an AppProvider.');
  }
  return ctx;
}

// ---------------------------------------------------------------------------
// Memoised selector hooks
// ---------------------------------------------------------------------------

/** Returns the MonthSummary for the selected month. */
export function useSummary() {
  const { state, selectedMonth } = useAppContext();
  return useMemo(
    () => computeMonthSummary(state, selectedMonth),
    [state, selectedMonth],
  );
}

/** Returns the list of envelope metrics for the selected month. */
export function useEnvelopes() {
  const { state, selectedMonth } = useAppContext();
  return useMemo(
    () => monthEnvelopes(state, selectedMonth),
    [state, selectedMonth],
  );
}

/** Returns the transactions for the selected month in settings order. */
export function useMonthTransactions() {
  const { state, selectedMonth } = useAppContext();
  return useMemo(
    () => monthTransactions(state.transactions, selectedMonth, state.settings.historyOrder),
    [state, selectedMonth],
  );
}

/** Returns breakdown segments for the pie chart of the selected month. */
export function useBreakdown() {
  const { state, selectedMonth } = useAppContext();
  return useMemo(() => {
    const summary = computeMonthSummary(state, selectedMonth);
    const envelopes = monthEnvelopes(state, selectedMonth);
    return breakdownSegments(
      summary,
      envelopes.map(({ envelope, metrics }) => ({
        name: envelope.name,
        spent: metrics.spent,
        isFixed: isFixedEnvelope(envelope),
      })),
    );
  }, [state, selectedMonth]);
}

/** Returns the daily budget for today (period end of the current month). */
export function useDailyBudget() {
  const { state, selectedMonth, today, periodIndex } = useAppContext();
  return useMemo(() => {
    const summary = computeMonthSummary(state, selectedMonth);
    const end = periodEnd(currentMonth(today, periodIndex), periodIndex);
    return dailyBudget(summary.freeRemaining, today, end);
  }, [state, selectedMonth, today, periodIndex]);
}

export interface PeriodBounds {
  /** First day of the selected month's period. */
  start: IsoDate;
  /** Last day of the selected month's period (may be < start when empty). */
  end: IsoDate;
  /** True when start > end (e.g. salary dated on the 1st). */
  isEmpty: boolean;
  /** Mois_Courant: the month whose period contains today. */
  currentMonth: YearMonth;
}

/** Returns period bounds of the selected month and the current month. */
export function usePeriodBounds(): PeriodBounds {
  const { selectedMonth, today, periodIndex } = useAppContext();
  return useMemo(() => {
    const start = periodStart(selectedMonth, periodIndex);
    const end = periodEnd(selectedMonth, periodIndex);
    return {
      start,
      end,
      isEmpty: start > end,
      currentMonth: currentMonth(today, periodIndex),
    };
  }, [selectedMonth, today, periodIndex]);
}
/** Returns the balance chain from initialMonth to the selected month (memoised). */
export function useBalanceChain(): Map<YearMonth, MonthBalances> {
  const { state, selectedMonth } = useAppContext();
  return useMemo(() => computeBalanceChain(state, selectedMonth), [state, selectedMonth]);
}

/** Returns the balances of the selected month, or null when not available. */
export function useSelectedMonthBalances(): MonthBalances | null {
  const { selectedMonth } = useAppContext();
  const chain = useBalanceChain();
  return balancesFor(chain, selectedMonth);
}
