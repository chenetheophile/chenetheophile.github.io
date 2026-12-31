import type { Cents } from './types';
import type { MonthSummary } from './summary';

// ---------------------------------------------------------------------------
// overviewBars (19.9 – 19.11)
// ---------------------------------------------------------------------------

export interface OverviewBar {
  key: 'income' | 'fixed' | 'free' | 'freeRemaining';
  amount: Cents;
  offsetPct: number; // left position, % of previousIncome width
  widthPct: number;  // width, % of previousIncome width
}

function clamp(x: number, min: number, max: number): number {
  return Math.min(Math.max(x, min), max);
}

/**
 * Returns four cascade-aligned bars, in order: income, fixed, free,
 * freeRemaining. Values are percentages of `previousIncome`. All widths are 0
 * when `previousIncome` is 0 (or negative). Always `0 ≤ offset`, `0 ≤ width`
 * and `offset + width ≤ 100`.
 *
 * Requirements: 19.9, 19.10, 19.11
 */
export function overviewBars(summary: MonthSummary): OverviewBar[] {
  const R = summary.previousIncome;
  const scale = R > 0 ? 100 / R : 0;

  const incomeWidth = R > 0 ? 100 : 0;

  const fixedWidth = clamp(summary.fixedBudget * scale, 0, 100);

  const freeOffset = fixedWidth;
  const freeWidth = clamp(Math.max(0, summary.freeBudget) * scale, 0, 100 - freeOffset);
  const freeEnd = Math.min(100, freeOffset + freeWidth);

  const remWidth = clamp(Math.max(0, summary.freeRemaining) * scale, 0, freeWidth);
  const remOffset = Math.max(0, freeEnd - remWidth);

  return [
    { key: 'income', amount: R, offsetPct: 0, widthPct: incomeWidth },
    { key: 'fixed', amount: summary.fixedBudget, offsetPct: 0, widthPct: fixedWidth },
    { key: 'free', amount: summary.freeBudget, offsetPct: freeOffset, widthPct: freeWidth },
    { key: 'freeRemaining', amount: summary.freeRemaining, offsetPct: remOffset, widthPct: remWidth },
  ];
}
