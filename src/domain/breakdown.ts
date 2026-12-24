import type { Cents } from './types';
import type { MonthSummary } from './summary';

// ---------------------------------------------------------------------------
// Segment
// ---------------------------------------------------------------------------

export interface Segment {
  key: string;
  label: string;
  amount: Cents;
  share: number; // 0..1
}

// ---------------------------------------------------------------------------
// breakdownSegments
// ---------------------------------------------------------------------------

/**
 * Builds the list of breakdown segments for a pie/donut chart.
 *
 * Segments built (before filtering):
 *   1. One per envelope:   { key: envelope.name,   label: envelope.name, amount: envelope.spent }
 *   2. { key: 'available', label: 'Disponible',    amount: max(0, summary.remaining) }
 *
 * Rules:
 *   - Segments with amount === 0 are removed (requirement 9.2).
 *   - share = amount / Σ amount for each retained segment (requirement 9.3).
 *   - If the total is 0, return [] (requirement 9.5 — the UI shows the "no data" message).
 *
 * Requirements: 9.1, 9.2, 9.3, 9.5
 */
export function breakdownSegments(
  summary: MonthSummary,
  envelopes: Array<{ name: string; spent: Cents }>,
): Segment[] {
  const candidates: Segment[] = [];

  for (const env of envelopes) {
    if (env.spent !== 0) {
      candidates.push({
        key: env.name,
        label: env.name,
        amount: env.spent,
        share: 0,
      });
    }
  }

  const available = Math.max(0, summary.remaining);
  if (available !== 0) {
    candidates.push({
      key: 'available',
      label: 'Disponible',
      amount: available,
      share: 0,
    });
  }

  const total = candidates.reduce((sum, s) => sum + s.amount, 0);

  if (total === 0) return [];

  return candidates.map((s) => ({ ...s, share: s.amount / total }));
}
