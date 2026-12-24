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
 *   1. { key: 'charges',   label: 'Charges fixes', amount: summary.fixedCharges }
 *   2. One per envelope:   { key: envelope.name,   label: envelope.name, amount: envelope.spent }
 *   3. { key: 'available', label: 'Disponible',    amount: max(0, summary.remaining) }
 *
 * Rules:
 *   - Segments with amount === 0 are removed (requirement 12.2).
 *   - share = amount / Σ amount for each retained segment.
 *   - If the total is 0, return [] (requirement 12.5).
 *
 * Requirements: 12.1, 12.2, 12.3, 12.5
 */
export function breakdownSegments(
  summary: MonthSummary,
  envelopes: Array<{ name: string; spent: Cents }>,
): Segment[] {
  // Build raw candidates
  const candidates: Segment[] = [];

  if (summary.fixedCharges !== 0) {
    candidates.push({
      key: 'charges',
      label: 'Charges fixes',
      amount: summary.fixedCharges,
      share: 0,
    });
  }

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
