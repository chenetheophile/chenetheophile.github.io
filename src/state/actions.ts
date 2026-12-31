import type { AppState, Cents, Settings, Transaction, YearMonth } from '../domain/types';

export type Action =
  | { type: 'envelope/add'; name: string; startMonth: YearMonth; budget: Cents; isFixed?: boolean }
  | { type: 'envelope/setFixed'; id: string; isFixed: boolean }
  | { type: 'envelope/rename'; id: string; name: string }
  | { type: 'envelope/setBudget'; id: string; from: YearMonth; budget: Cents }
  | { type: 'envelope/remove'; id: string; from: YearMonth }
  | { type: 'tx/add'; tx: Omit<Transaction, 'id' | 'createdAt'> }
  | { type: 'tx/update'; id: string; tx: Omit<Transaction, 'id' | 'createdAt'> }
  | { type: 'tx/remove'; id: string }
  | { type: 'goals/setOverdraftTarget'; ym: YearMonth; value: Cents | undefined }
  | { type: 'goals/setSavingsGoal'; year: number; field: 'monthly' | 'annual'; value: Cents | undefined }
  | { type: 'goals/setSavingsReal'; ym: YearMonth; value: Cents | undefined }
  | { type: 'settings/update'; patch: Partial<Settings> }
  | { type: 'settings/reset' } // keeps initialBalance and initialMonth
  | { type: 'state/replace'; state: AppState };
