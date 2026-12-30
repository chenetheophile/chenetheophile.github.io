import { describe, it, expect } from 'vitest';
import type { Transaction } from './types';
import { addDays } from './month';
import {
  buildPeriodIndex,
  periodStart,
  periodEnd,
  periodOf,
  attachedMonth,
  currentMonth,
} from './period';

let n = 0;
function salary(date: string, id?: string, createdAt = ++n): Transaction {
  return {
    id: id ?? `s${createdAt}`,
    type: 'income',
    date,
    amount: 100000,
    label: 'Salaire',
    createdAt,
    isSalary: true,
  };
}

describe('addDays', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-25', 7)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
  });
});

describe('periods', () => {
  it('no salary: periods equal calendar months', () => {
    const idx = buildPeriodIndex([]);
    expect(periodStart('2027-01', idx)).toBe('2027-01-01');
    expect(periodEnd('2027-01', idx)).toBe('2027-01-31');
    expect(periodOf('2027-01-15', idx)).toBe('2027-01');
  });

  it('25 Dec salary opens January period, attached to December', () => {
    const tx = salary('2026-12-25');
    const idx = buildPeriodIndex([tx]);
    expect(periodStart('2027-01', idx)).toBe('2026-12-25');
    expect(periodEnd('2027-01', idx)).toBe('2027-01-31');
    expect(periodEnd('2026-12', idx)).toBe('2026-12-24');
    expect(periodOf('2026-12-25', idx)).toBe('2027-01');
    expect(attachedMonth(tx, idx)).toBe('2026-12');
    expect(currentMonth('2026-12-26', idx)).toBe('2027-01');
  });

  it('25 Jan salary closes January on the 24th and moves 25-31 Jan to February', () => {
    const idx = buildPeriodIndex([salary('2027-01-25')]);
    expect(periodEnd('2027-01', idx)).toBe('2027-01-24');
    expect(periodStart('2027-02', idx)).toBe('2027-01-25');
    expect(periodOf('2027-01-31', idx)).toBe('2027-02');
    expect(periodOf('2027-01-24', idx)).toBe('2027-01');
  });

  it('2 Jan salary: February starts on 2 Jan, January ends on 1 Jan', () => {
    const idx = buildPeriodIndex([salary('2027-01-02')]);
    expect(periodStart('2027-02', idx)).toBe('2027-01-02');
    expect(periodEnd('2027-01', idx)).toBe('2027-01-01');
  });

  it('1st-of-month salary: previous period ends on last day of previous month', () => {
    const idx = buildPeriodIndex([salary('2027-02-01')]);
    expect(periodEnd('2027-02', idx)).toBe('2027-01-31');
    expect(periodStart('2027-03', idx)).toBe('2027-02-01');
  });

  it('two salaries in a month: the oldest is retained', () => {
    const a = salary('2027-01-25', 'a', 2);
    const b = salary('2027-01-10', 'b', 1);
    const c = salary('2027-01-10', 'c', 5);
    const idx = buildPeriodIndex([a, c, b]);
    expect(idx.salaryDates.get('2027-01')).toBe('2027-01-10');
    expect([...idx.retainedIds]).toEqual(['b']);
    expect(attachedMonth(a, idx)).toBe('2027-02');
  });
});
