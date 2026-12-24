import type { Cents, IsoDate } from './types';
import { daysInMonth, monthOf } from './month';

// ---------------------------------------------------------------------------
// dailyBudget
// ---------------------------------------------------------------------------

/**
 * Computes the daily budget from `today` (inclusive) to the last day of the
 * current month (inclusive).
 *
 * - `days`: daysInMonth(monthOf(today)) − day(today) + 1, always >= 1.
 * - `perDay`: floor(max(0, remaining) / days) — rounded down to the cent.
 * - `exhausted`: true when remaining <= 0.
 *
 * Requirements: 8.1, 8.2, 8.3
 */
export function dailyBudget(
  remaining: Cents,
  today: IsoDate,
): { perDay: Cents; days: number; exhausted: boolean } {
  const day = parseInt(today.slice(8, 10), 10);
  const days = Math.max(1, daysInMonth(monthOf(today)) - day + 1);
  const exhausted = remaining <= 0;
  const perDay = Math.floor(Math.max(0, remaining) / days);

  return { perDay, days, exhausted };
}
