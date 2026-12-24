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
import type { AppState, Cents, IsoDate, YearMonth } from '../domain/types';
import { monthOf } from '../domain/month';
import { today as defaultToday } from './clock';
import { loadState, saveState } from './persistence';
import { appReducer, type IdGen } from './reducer';
import type { Action } from './actions';

// Domain selectors (imported statically for ESM compatibility)
import { computeMonthSummary } from '../domain/summary';
import { monthEnvelopes } from '../domain/envelopes';
import { computeBalances } from '../domain/balance';
import { monthTransactions } from '../domain/history';
import { breakdownSegments } from '../domain/breakdown';
import { nextSalary, dailyBudget } from '../domain/daily';
import { overdraftSeries, latestGap, exitProjection } from '../domain/overdraft';
import {
  effectiveAnnualTarget,
  savingsTargets,
  savingsRealCumulative,
  savingsProgress,
} from '../domain/savings';
import { activeRecurring } from '../domain/recurring';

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
    monthOf(todayValue),
  );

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
    }),
    [state, dispatch, selectedMonth, todayValue, saveError, storageError],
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

/** Returns opening, actual and forecast balances for the selected month. */
export function useBalances() {
  const { state, selectedMonth } = useAppContext();
  return useMemo(
    () => computeBalances(state, selectedMonth),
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
      })),
    );
  }, [state, selectedMonth]);
}

/** Returns the daily budget for today. */
export function useDailyBudget() {
  const { state, selectedMonth, today } = useAppContext();
  return useMemo(() => {
    const summary = computeMonthSummary(state, selectedMonth);
    const salary = nextSalary(state, today);
    return dailyBudget(summary.remaining, today, salary);
  }, [state, selectedMonth, today]);
}

/** Returns overdraft series, latest gap and exit projection for a given year. */
export function useOverdraft(year: number) {
  const { state } = useAppContext();
  return useMemo(() => {
    const goals = state.years[String(year)];
    if (!goals) {
      return {
        series: [] as ReturnType<typeof overdraftSeries>,
        latestGap: null as ReturnType<typeof latestGap>,
        projection: { kind: 'notEstimable' as const } as ReturnType<typeof exitProjection>,
      };
    }
    return {
      series: overdraftSeries(goals),
      latestGap: latestGap(goals),
      projection: exitProjection(year, goals),
    };
  }, [state, year]);
}

/** Returns savings targets, cumulative real series and progress for a given year. */
export function useSavings(year: number) {
  const { state } = useAppContext();
  return useMemo(() => {
    const goals = state.years[String(year)];
    if (!goals) {
      return {
        annualTarget: undefined as Cents | undefined,
        targets: null as ReturnType<typeof savingsTargets>,
        realCumulative: Array(12).fill(null) as Array<Cents | null>,
        progress: null as ReturnType<typeof savingsProgress>,
      };
    }
    return {
      annualTarget: effectiveAnnualTarget(goals),
      targets: savingsTargets(goals),
      realCumulative: savingsRealCumulative(goals),
      progress: savingsProgress(goals),
    };
  }, [state, year]);
}

/** Returns active recurring items (charges or incomes) for the selected month. */
export function useActiveRecurring(kind: 'charge' | 'income') {
  const { state, selectedMonth } = useAppContext();
  return useMemo(
    () => activeRecurring(state, selectedMonth, kind),
    [state, selectedMonth, kind],
  );
}
