import type { Cents, IsoDate } from './types';
import { daysBetween } from './month';

// ---------------------------------------------------------------------------
// dailyBudget
// ---------------------------------------------------------------------------

/**
 * Computes the daily budget from `today` (inclusive) to `periodEndDate` (inclusive).
 *
 * - `days`: max(1, daysBetween(today, periodEndDate) + 1).
 * - `perDay`: floor(max(0, remaining) / days).
 * - `exhausted`: true when remaining <= 0.
 *
 * Requirements: 8.1, 8.2, 8.3
 */
export function dailyBudget(
  remaining: Cents,
  today: IsoDate,
  periodEndDate: IsoDate,
): { perDay: Cents; days: number; exhausted: boolean } {
  const days = Math.max(1, daysBetween(today, periodEndDate) + 1);
  const exhausted = remaining <= 0;
  const perDay = Math.floor(Math.max(0, remaining) / days);

  return { perDay, days, exhausted };
}
