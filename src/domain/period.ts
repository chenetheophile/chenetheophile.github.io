import type { IsoDate, Transaction, YearMonth } from './types';
import { addDays, addMonths, daysInMonth, monthOf } from './month';

export interface PeriodIndex {
  /** Calendar month -> Date_Salaire of the retained salary of that month. */
  salaryDates: Map<YearMonth, IsoDate>;
  /** Ids of the retained salaries (Salaire_Retenu). */
  retainedIds: Set<string>;
}

function precedes(a: Transaction, b: Transaction): boolean {
  if (a.date !== b.date) return a.date < b.date;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt;
  return a.id < b.id;
}

/** Requirements: 17.5 to 17.10, 17.12 */
export function buildPeriodIndex(txs: Transaction[]): PeriodIndex {
  const retained = new Map<YearMonth, Transaction>();
  for (const tx of txs) {
    if (tx.type !== 'income' || tx.isSalary !== true) continue;
    const ym = monthOf(tx.date);
    const cur = retained.get(ym);
    if (!cur || precedes(tx, cur)) retained.set(ym, tx);
  }
  const salaryDates = new Map<YearMonth, IsoDate>();
  const retainedIds = new Set<string>();
  for (const [ym, tx] of retained) {
    salaryDates.set(ym, tx.date);
    retainedIds.add(tx.id);
  }
  return { salaryDates, retainedIds };
}

/** Date_Salaire(ym-1), or the first day of ym. */
export function periodStart(ym: YearMonth, idx: PeriodIndex): IsoDate {
  return idx.salaryDates.get(addMonths(ym, -1)) ?? `${ym}-01`;
}

/** Day before Date_Salaire(ym), or the last day of ym. */
export function periodEnd(ym: YearMonth, idx: PeriodIndex): IsoDate {
  const s = idx.salaryDates.get(ym);
  if (s !== undefined) return addDays(s, -1);
  return `${ym}-${String(daysInMonth(ym)).padStart(2, '0')}`;
}

/** Month whose period contains `date`. */
export function periodOf(date: IsoDate, idx: PeriodIndex): YearMonth {
  const c = monthOf(date);
  const s = idx.salaryDates.get(c);
  return s !== undefined && date >= s ? addMonths(c, 1) : c;
}

/** Mois_De_Rattachement of a transaction. */
export function attachedMonth(tx: Transaction, idx: PeriodIndex): YearMonth {
  return idx.retainedIds.has(tx.id) ? monthOf(tx.date) : periodOf(tx.date, idx);
}

/** Mois_Courant = periodOf(today). */
export function currentMonth(today: IsoDate, idx: PeriodIndex): YearMonth {
  return periodOf(today, idx);
}
