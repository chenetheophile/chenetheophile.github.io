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

export interface Envelope {
  id: string; // 'unclassified' is reserved
  name: string;
  startMonth: YearMonth;
  endMonth?: YearMonth; // last month of existence; absent until envelope is removed
  versions: AmountVersion[];
  system?: true;
  isFixed?: true; // marks a Pochette_Fixe; absent means not fixed
}

export interface Transaction {
  id: string;
  type: 'expense' | 'income';
  date: IsoDate;
  amount: Cents; // > 0
  label: string;
  envelopeId?: string; // required when type === 'expense'
  createdAt: number; // entry order (timestamp)
  isSalary?: true; // only meaningful on income; marks a Salaire
}

export interface YearGoals {
  overdraftTargets: Record<number, Cents>; // key 1..12
  savingsMonthly?: Cents;
  savingsAnnual?: Cents;
  savingsReal: Record<number, Cents>; // key 1..12
}

export interface Settings {
  alertPct: number; // Seuil_Alerte, default 80
  overPct: number; // Seuil_Dépassement, default 100
  colors: { ok: string; warn: string; over: string }; // '#RRGGBB'
  historyOrder: 'asc' | 'desc'; // default 'asc'
  initialBalance?: Cents;
  initialMonth?: YearMonth;
}

export interface AppState {
  schemaVersion: 2;
  settings: Settings;
  envelopes: Envelope[];
  transactions: Transaction[];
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
    schemaVersion: 2,
    settings: { ...DEFAULT_SETTINGS, colors: { ...DEFAULT_SETTINGS.colors } },
    envelopes: [],
    transactions: [],
    years: {},
  };
}
