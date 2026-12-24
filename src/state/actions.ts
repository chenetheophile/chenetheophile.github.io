import type { AppState, Cents, RecurringItem, Settings, Transaction, YearMonth } from '../domain/types';

export type Action =
  | { type: 'recurring/add'; item: Omit<RecurringItem, 'id'>; amount: Cents }
  | { type: 'recurring/update'; id: string; patch: Partial<Pick<RecurringItem, 'label' | 'day' | 'endDate' | 'isSalary'>> }
  | { type: 'recurring/setAmount'; id: string; from: YearMonth; amount: Cents }
  | { type: 'recurring/remove'; id: string }
  | { type: 'recurring/toggleChecked'; id: string; ym: YearMonth }
  | { type: 'envelope/add'; name: string; startMonth: YearMonth; budget: Cents }
  | { type: 'envelope/rename'; id: string; name: string }
  | { type: 'envelope/setBudget'; id: string; from: YearMonth; budget: Cents }
  | { type: 'envelope/remove'; id: string }
  | { type: 'tx/add'; tx: Omit<Transaction, 'id' | 'createdAt'> }
  | { type: 'tx/update'; id: string; tx: Omit<Transaction, 'id' | 'createdAt'> }
  | { type: 'tx/remove'; id: string }
  | { type: 'month/setOpening'; ym: YearMonth; value: Cents | undefined }
  | { type: 'year/setOverdraft'; year: number; month: number; field: 'target' | 'real'; value: Cents | undefined }
  | { type: 'year/setSavingsGoal'; year: number; field: 'monthly' | 'annual'; value: Cents | undefined }
  | { type: 'year/setSavingsReal'; year: number; month: number; value: Cents | undefined }
  | { type: 'settings/update'; patch: Partial<Settings> }
  | { type: 'settings/reset' }
  | { type: 'state/replace'; state: AppState };
