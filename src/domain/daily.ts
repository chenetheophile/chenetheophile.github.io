import type { AppState, Cents, IsoDate } from './types';
import { addMonths, daysBetween, monthOf } from './month';
import { isActive, effectiveDate } from './recurring';

// ---------------------------------------------------------------------------
// nextSalary
// ---------------------------------------------------------------------------

/**
 * Returns the nearest effective date of an active salary income that is
 * strictly after `today`, or null when no such date exists.
 *
 * The search covers the current month of `today` and the following month,
 * so a salary that falls later in the month is always found.
 *
 * Requirements: 11.1, 11.2
 */
export function nextSalary(state: AppState, today: IsoDate): IsoDate | null {
  const currentMonth = monthOf(today);
  const nextMonth = addMonths(currentMonth, 1);

  let nearest: IsoDate | null = null;

  for (const item of state.recurring) {
    if (item.kind !== 'income') continue;
    if (!item.isSalary) continue;

    // Check both the current month and the next month
    for (const ym of [currentMonth, nextMonth]) {
      if (!isActive(item, ym)) continue;

      const date = effectiveDate(item.day, ym);

      // Must be strictly after today
      if (date <= today) continue;

      if (nearest === null || date < nearest) {
        nearest = date;
      }
    }
  }

  return nearest;
}

// ---------------------------------------------------------------------------
// dailyBudget
// ---------------------------------------------------------------------------

/**
 * Computes the daily budget from `today` until the next salary (or end of
 * the current month when no salary is known).
 *
 * - `until`: salary date when given, otherwise the day after the last day of
 *   the current month of `today` (so `days` is always at least 1).
 * - `days`: daysBetween(today, until), always >= 1.
 * - `perDay`: floor(max(0, remaining) / days) — rounded down to the cent.
 * - `exhausted`: true when remaining <= 0.
 *
 * Requirements: 11.2, 11.3, 11.4
 */
export function dailyBudget(
  remaining: Cents,
  today: IsoDate,
  salary: IsoDate | null,
): { perDay: Cents; days: number; until: IsoDate; exhausted: boolean } {
  let until: IsoDate;

  if (salary !== null) {
    until = salary;
  } else {
    // "lendemain du dernier jour du mois courant" = premier jour du mois suivant.
    // daysBetween(today, firstOfNextMonth) >= 1 when today is within the month.
    const currentMonth = monthOf(today);
    const nextMonth = addMonths(currentMonth, 1);
    until = `${nextMonth}-01`;
  }

  const days = Math.max(1, daysBetween(today, until));
  const exhausted = remaining <= 0;
  const perDay = Math.floor(Math.max(0, remaining) / days);

  return { perDay, days, until, exhausted };
}
