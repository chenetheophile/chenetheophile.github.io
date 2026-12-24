// Core scalar types
export type Cents = number; // integer, stored as cents (e.g. 1 € = 100)
export type YearMonth = string; // 'YYYY-MM'
export type IsoDate = string; // 'YYYY-MM-DD'

// ---------------------------------------------------------------------------
// Domain models
// ---------------------------------------------------------------------------

export interface AmountVersion {
  from: YearMonth;
  amount: Cents;
}

export interface RecurringItem {
  id: string;
  kind: 'charge' | 'income';
  label: string;
  day: number; // 1..31
  startMonth: YearMonth;
  endDate?: IsoDate;
  isSalary: boolean; // always false for a charge
  versions: AmountVersion[]; // at least one entry, from >= startMonth
}

export interface Envelope {
  id: string; // 'unclassified' is reserved
  name: string;
  startMonth: YearMonth;
  versions: AmountVersion[];
  system?: true;
}

export interface Transaction {
  id: string;
  type: 'expense' | 'income';
  date: IsoDate;
  amount: Cents; // > 0
  label: string;
  envelopeId?: string; // required when type === 'expense'
  createdAt: number; // entry order (timestamp)
}

export interface MonthData {
  openingBalance?: Cents;
  checked: string[]; // ids of RecurringItems checked for this month
}

export interface YearGoals {
  overdraftTargets: Record<number, Cents>; // key 1..12
  realBalances: Record<number, Cents>;
  savingsMonthly?: Cents;
  savingsAnnual?: Cents;
  savingsReal: Record<number, Cents>;
}

export interface Settings {
  alertPct: number; // Seuil_Alerte, default 80
  overPct: number; // Seuil_Dépassement, default 100
  colors: { ok: string; warn: string; over: string }; // '#RRGGBB'
  historyOrder: 'asc' | 'desc'; // default 'asc'
}

export interface AppState {
  schemaVersion: 1;
  settings: Settings;
  recurring: RecurringItem[];
  envelopes: Envelope[];
  transactions: Transaction[];
  months: Record<YearMonth, MonthData>;
  years: Record<string, YearGoals>; // key 'YYYY'
}

// ---------------------------------------------------------------------------
// Default values
// ---------------------------------------------------------------------------

export const DEFAULT_SETTINGS: Settings = {
  alertPct: 80,
  overPct: 100,
  colors: {
    ok: '#E88AA6',
    warn: '#F2A65A',
    over: '#E5484D',
  },
  historyOrder: 'asc',
};

export function emptyState(): AppState {
  return {
    schemaVersion: 1,
    settings: { ...DEFAULT_SETTINGS, colors: { ...DEFAULT_SETTINGS.colors } },
    recurring: [],
    envelopes: [],
    transactions: [],
    months: {},
    years: {},
  };
}
