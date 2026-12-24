import type { AmountVersion, AppState, Cents, IsoDate, RecurringItem, YearMonth } from './types';
import { daysInMonth, monthOf } from './month';

// ---------------------------------------------------------------------------
// isActive
// ---------------------------------------------------------------------------

/**
 * Returns true when a recurring item is active in the given month.
 * Active means: startMonth <= ym AND (no endDate OR ym <= monthOf(endDate)).
 *
 * Requirements: 4.1, 5.3
 */
export function isActive(
  item: { startMonth: YearMonth; endDate?: IsoDate },
  ym: YearMonth,
): boolean {
  if (item.startMonth > ym) return false;
  if (item.endDate !== undefined && ym > monthOf(item.endDate)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// effectiveDate
// ---------------------------------------------------------------------------

/**
 * Returns the ISO date of a recurring item in a given month.
 * The day is clamped to the last day of the month when it doesn't exist.
 *
 * Example: effectiveDate(31, '2024-02') → '2024-02-29' (leap year)
 *
 * Requirements: 4.2
 */
export function effectiveDate(day: number, ym: YearMonth): IsoDate {
  const clampedDay = Math.min(day, daysInMonth(ym));
  const dd = String(clampedDay).padStart(2, '0');
  return `${ym}-${dd}`;
}

// ---------------------------------------------------------------------------
// amountFor
// ---------------------------------------------------------------------------

/**
 * Returns the amount of the version with the largest `from` such that from <= ym.
 * Returns undefined when no version applies.
 *
 * Requirements: 2.3, 3.5, 5.5
 */
export function amountFor(versions: AmountVersion[], ym: YearMonth): Cents | undefined {
  // Versions are assumed to be sorted by `from` ascending; find the last one
  // whose `from` is <= ym.
  let result: Cents | undefined;
  for (const v of versions) {
    if (v.from <= ym) {
      result = v.amount;
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// setAmountFrom
// ---------------------------------------------------------------------------

/**
 * Sets or replaces the amount starting from `ym`.
 * - If a version with `from === ym` already exists, its amount is replaced.
 * - Otherwise a new version is inserted.
 * - Versions after `ym` are preserved unchanged.
 * - The returned list is sorted by `from` ascending.
 *
 * Requirements: 2.3, 3.5, 5.5
 */
export function setAmountFrom(
  versions: AmountVersion[],
  ym: YearMonth,
  amount: Cents,
): AmountVersion[] {
  const existing = versions.findIndex((v) => v.from === ym);
  let updated: AmountVersion[];

  if (existing >= 0) {
    // Replace the existing version for this month
    updated = versions.map((v, i) => (i === existing ? { from: ym, amount } : v));
  } else {
    // Insert a new version
    updated = [...versions, { from: ym, amount }];
  }

  // Sort by `from` ascending
  return updated.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

// ---------------------------------------------------------------------------
// ActiveRecurring
// ---------------------------------------------------------------------------

export interface ActiveRecurring {
  item: RecurringItem;
  amount: Cents;
  effectiveDate: IsoDate;
  checked: boolean;
}

// ---------------------------------------------------------------------------
// activeRecurring
// ---------------------------------------------------------------------------

/**
 * Returns all active recurring items of the given kind for a month,
 * sorted by effective date ascending.
 *
 * checked = the item's id is in months[ym].checked (or false when months[ym]
 * doesn't exist).
 *
 * Requirements: 2.6, 3.7, 4.5
 */
export function activeRecurring(
  state: AppState,
  ym: YearMonth,
  kind: 'charge' | 'income',
): ActiveRecurring[] {
  const checkedSet = new Set<string>(state.months[ym]?.checked ?? []);

  const results: ActiveRecurring[] = [];

  for (const item of state.recurring) {
    if (item.kind !== kind) continue;
    if (!isActive(item, ym)) continue;

    const amount = amountFor(item.versions, ym);
    if (amount === undefined) continue;

    results.push({
      item,
      amount,
      effectiveDate: effectiveDate(item.day, ym),
      checked: checkedSet.has(item.id),
    });
  }

  // Sort by effective date ascending (lexicographic on 'YYYY-MM-DD' works correctly)
  results.sort((a, b) => (a.effectiveDate < b.effectiveDate ? -1 : a.effectiveDate > b.effectiveDate ? 1 : 0));

  return results;
}
