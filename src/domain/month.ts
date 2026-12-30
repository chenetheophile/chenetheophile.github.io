import type { IsoDate, YearMonth } from './types';

/**
 * Returns the year (number) for a YearMonth string 'YYYY-MM'.
 */
export function yearOf(ym: YearMonth): number {
  return parseInt(ym.slice(0, 4), 10);
}

/**
 * Returns the 1-based month index (1..12) for a YearMonth string 'YYYY-MM'.
 */
export function monthIndex(ym: YearMonth): number {
  return parseInt(ym.slice(5, 7), 10);
}

/**
 * Formats a year and a 1-based month index back to a 'YYYY-MM' string.
 */
function toYearMonth(year: number, month: number): YearMonth {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * Adds `n` months (may be negative) to a YearMonth and returns the result.
 * Example: addMonths('2026-12', 1) → '2027-01'
 */
export function addMonths(ym: YearMonth, n: number): YearMonth {
  const year = yearOf(ym);
  const month = monthIndex(ym); // 1..12

  // Convert to 0-based total months, add n, convert back
  const totalMonths = year * 12 + (month - 1) + n;
  const newYear = Math.floor(totalMonths / 12);
  const newMonth = (totalMonths % 12) + 1; // back to 1-based

  return toYearMonth(newYear, newMonth);
}

/**
 * Extracts the 'YYYY-MM' month prefix from an ISO date string 'YYYY-MM-DD'.
 */
export function monthOf(d: IsoDate): YearMonth {
  return d.slice(0, 7);
}

/**
 * Returns the number of days in a given YearMonth.
 * Uses the Date constructor trick: day 0 of month+1 is the last day of month.
 */
export function daysInMonth(ym: YearMonth): number {
  const year = yearOf(ym);
  const month = monthIndex(ym); // 1..12
  // new Date(year, month, 0) → last day of `month` (month is 1-based here,
  // so passing `month` to a 0-based constructor gives month+1, and day 0 gives last day)
  return new Date(year, month, 0).getDate();
}

/**
 * Lexicographic comparison of two YearMonth strings.
 * Returns negative if a < b, 0 if equal, positive if a > b.
 * Works correctly because 'YYYY-MM' is lexicographically ordered.
 */
export function compareYm(a: YearMonth, b: YearMonth): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Returns the number of calendar days from `from` to `to` (to − from).
 * Result is positive when `to` is after `from`, negative otherwise.
 */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  // Parse as UTC midnight to avoid DST issues
  const msPerDay = 86_400_000;
  const fromMs = Date.UTC(
    parseInt(from.slice(0, 4), 10),
    parseInt(from.slice(5, 7), 10) - 1,
    parseInt(from.slice(8, 10), 10),
  );
  const toMs = Date.UTC(
    parseInt(to.slice(0, 4), 10),
    parseInt(to.slice(5, 7), 10) - 1,
    parseInt(to.slice(8, 10), 10),
  );
  return Math.round((toMs - fromMs) / msPerDay);
}

/**
 * Returns the ISO date of a recurring item in a given month.
 * The day is clamped to the last day of the month when it doesn't exist.
 * Example: effectiveDate(31, '2024-02') → '2024-02-29' (leap year)
 *
 * Requirements: 4.2
 */
export function effectiveDate(day: number, ym: YearMonth): IsoDate {
  const clampedDay = Math.min(day, daysInMonth(ym));
  const dd = String(clampedDay).padStart(2, '0');
  return `${ym}-${dd}`;
}

/**
 * Returns the number of months from a to b (b − a).
 * Positive when b is after a, negative when b is before a, zero when equal.
 * Example: monthsBetween('2024-01', '2024-04') → 3
 */
export function monthsBetween(a: YearMonth, b: YearMonth): number {
  const yearA = parseInt(a.slice(0, 4), 10);
  const monthA = parseInt(a.slice(5, 7), 10);
  const yearB = parseInt(b.slice(0, 4), 10);
  const monthB = parseInt(b.slice(5, 7), 10);
  return (yearB - yearA) * 12 + (monthB - monthA);
}

/**
 * Adds `n` days (may be negative) to an ISO date. UTC arithmetic, no DST drift.
 * Example: addDays('2026-12-25', 7) -> '2027-01-01'
 */
export function addDays(d: IsoDate, n: number): IsoDate {
  const ms = Date.UTC(
    parseInt(d.slice(0, 4), 10),
    parseInt(d.slice(5, 7), 10) - 1,
    parseInt(d.slice(8, 10), 10) + n,
  );
  return new Date(ms).toISOString().slice(0, 10);
}
