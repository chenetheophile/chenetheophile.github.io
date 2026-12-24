import type { Cents, YearMonth } from './types';
import { addMonths } from './month';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PointStatus = 'met' | 'missed' | 'neutral';

export interface TrackingPoint {
  ym: YearMonth;
  target: Cents | null;
  real: Cents | null;
  status: PointStatus | null;
  previousIncome: Cents; // height of Barre_Revenus; 0 means no bar
}

// ---------------------------------------------------------------------------
// chartWindow
// ---------------------------------------------------------------------------

/**
 * Returns an array of `n` consecutive YearMonth values ending with `selected`.
 * The array is in strictly increasing order.
 *
 * Example: chartWindow('2025-04', 3) → ['2025-02', '2025-03', '2025-04']
 *
 * Requirements: 10.3
 */
export function chartWindow(selected: YearMonth, n: 1 | 3 | 6 | 12): YearMonth[] {
  const result: YearMonth[] = [];
  for (let i = n - 1; i >= 0; i--) {
    result.push(addMonths(selected, -i));
  }
  return result;
}

// ---------------------------------------------------------------------------
// pointStatus
// ---------------------------------------------------------------------------

/**
 * Determines the display status for a single tracking point.
 *
 * Rules (Requirements: 10.4, 10.7, 10.8, 10.9):
 * - Returns `null`      when `real` is null (no data recorded yet).
 * - Returns `'neutral'` when `real` is present but `target` is null (no goal set).
 * - Returns `'met'`     when both are present and `real >= target`.
 * - Returns `'missed'`  when both are present and `real < target`.
 */
export function pointStatus(real: Cents | null, target: Cents | null): PointStatus | null {
  if (real === null) return null;
  if (target === null) return 'neutral';
  return real >= target ? 'met' : 'missed';
}
