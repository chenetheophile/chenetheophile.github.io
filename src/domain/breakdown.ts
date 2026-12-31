import type { Cents } from './types';
import type { MonthSummary } from './summary';

// ---------------------------------------------------------------------------
// Segment
// ---------------------------------------------------------------------------

export type SegmentKind = 'envelope' | 'fixed' | 'fixedUpcoming' | 'available';

export interface Segment {
  key: string;
  kind: SegmentKind;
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
 *   1. One per envelope: amount = envelope.spent, kind 'fixed' for a fixed
 *      envelope, 'envelope' otherwise.
 *   2. { kind: 'fixedUpcoming', amount: summary.fixedUpcoming }
 *   3. { kind: 'available',     amount: max(0, summary.freeRemaining) }
 *
 * Rules:
 *   - Segments with amount === 0 are removed (requirement 9.2).
 *   - share = amount / Σ amount for each retained segment (requirement 9.3).
 *   - If the total is 0, return [] (requirement 9.5).
 *
 * Requirements: 9.1, 9.2, 9.3, 9.5, 19.18
 */
export function breakdownSegments(
  summary: MonthSummary,
  envelopes: Array<{ name: string; spent: Cents; isFixed: boolean }>,
): Segment[] {
  const candidates: Segment[] = [];

  for (const env of envelopes) {
    candidates.push({
      key: env.name,
      kind: env.isFixed ? 'fixed' : 'envelope',
      label: env.name,
      amount: env.spent,
      share: 0,
    });
  }

  candidates.push({
    key: 'fixedUpcoming',
    kind: 'fixedUpcoming',
    label: 'Charges fixes encore à payer',
    amount: summary.fixedUpcoming,
    share: 0,
  });

  candidates.push({
    key: 'available',
    kind: 'available',
    label: 'Marge restante',
    amount: Math.max(0, summary.freeRemaining),
    share: 0,
  });

  const retained = candidates.filter((s) => s.amount !== 0);
  const total = retained.reduce((sum, s) => sum + s.amount, 0);
  if (total === 0) return [];

  return retained.map((s) => ({ ...s, share: s.amount / total }));
}