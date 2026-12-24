// V1 types preserved for migration purposes
import type { AmountVersion, Cents, IsoDate, Settings, Transaction, YearMonth } from './types';

export type { AmountVersion, Cents, IsoDate, Settings, Transaction, YearMonth };

export interface RecurringItem {
  id: string;
  kind: 'charge' | 'income';
  label: string;
  day: number; // 1..31
  startMonth: YearMonth;
  endDate?: IsoDate;
  isSalary: boolean;
  versions: AmountVersion[];
}

export interface MonthData {
  openingBalance?: Cents;
  checked: string[]; // ids of RecurringItems checked for this month
}

export interface YearGoalsV1 {
  overdraftTargets: Record<number, Cents>;
  realBalances: Record<number, Cents>;
  savingsMonthly?: Cents;
  savingsAnnual?: Cents;
  savingsReal: Record<number, Cents>;
}

export interface EnvelopeV1 {
  id: string;
  name: string;
  startMonth: YearMonth;
  versions: AmountVersion[];
  system?: true;
}

export interface AppStateV1 {
  schemaVersion: 1;
  settings: Settings; // Settings v1 has no initialBalance/initialMonth
  recurring: RecurringItem[];
  envelopes: EnvelopeV1[];
  transactions: Transaction[];
  months: Record<YearMonth, MonthData>;
  years: Record<string, YearGoalsV1>;
}
