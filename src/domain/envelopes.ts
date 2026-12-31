import type { AppState, Cents, Envelope, YearMonth } from './types';
import { amountFor } from './versions';
import { attachedMonth, buildPeriodIndex } from './period';

// ---------------------------------------------------------------------------
// isEnvelopeActive
// ---------------------------------------------------------------------------

/**
 * Returns true if the envelope is active at `ym`:
 *   startMonth <= ym  AND  (no endMonth OR ym <= endMonth)
 *
 * Requirements: 2.3
 */
export function isEnvelopeActive(e: Envelope, ym: YearMonth): boolean {
  if (e.startMonth > ym) return false;
  if (e.endMonth !== undefined && ym > e.endMonth) return false;
  return true;
}

// ---------------------------------------------------------------------------
// isFixedEnvelope / partitionEnvelopes
// ---------------------------------------------------------------------------

/**
 * True when the envelope is flagged as a fixed expense. The system
 * 'unclassified' envelope is never fixed. Independent of the month.
 *
 * Requirements: 19.4
 */
export function isFixedEnvelope(e: Envelope): boolean {
  return e.isFixed === true && e.id !== 'unclassified';
}

/**
 * Splits items into fixed envelopes and the others, preserving the original
 * order in each list.
 *
 * Requirements: 19.15
 */
export function partitionEnvelopes<T extends { envelope: Envelope }>(
  items: T[],
): { fixed: T[]; others: T[] } {
  const fixed: T[] = [];
  const others: T[] = [];
  for (const item of items) {
    (isFixedEnvelope(item.envelope) ? fixed : others).push(item);
  }
  return { fixed, others };
}

// ---------------------------------------------------------------------------
// EnvelopeStatus
// ---------------------------------------------------------------------------

export type EnvelopeStatus = 'ok' | 'warn' | 'over';

// ---------------------------------------------------------------------------
// EnvelopeMetrics
// ---------------------------------------------------------------------------

export interface EnvelopeMetrics {
  budget: Cents;
  spent: Cents;
  remaining: Cents;
  gap: Cents;
  ratePct: number;
  barPct: number;
  status: EnvelopeStatus;
}

// ---------------------------------------------------------------------------
// envelopeMetrics
// ---------------------------------------------------------------------------

/**
 * Computes metrics for a single envelope given its budget, amount spent and
 * the current threshold settings.
 *
 * Rules (design §6.x):
 *   gap       = budget − spent
 *   remaining = max(0, gap)
 *   ratePct   = spent / budget × 100   when budget > 0
 *             = 0                       when budget = 0 and spent = 0
 *             = +Infinity               when budget = 0 and spent > 0
 *   barPct    = min(100, ratePct)       (0 when ratePct is Infinity)
 *
 * Status uses integer comparisons to avoid floating-point artefacts at
 * threshold boundaries:
 *   budget = 0 & spent = 0  → ok
 *   spent × 100 < budget × alertPct  → ok
 *   spent × 100 > budget × overPct   → over
 *   otherwise                         → warn
 *
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7
 */
export function envelopeMetrics(
  budget: Cents,
  spent: Cents,
  t: { alertPct: number; overPct: number },
): EnvelopeMetrics {
  const gap = budget - spent;
  const remaining = Math.max(0, gap);

  // ratePct
  let ratePct: number;
  if (budget > 0) {
    ratePct = (spent / budget) * 100;
  } else {
    ratePct = spent === 0 ? 0 : Infinity;
  }

  // barPct is clamped to [0, 100]; Infinity → 100 but we guard with isFinite
  const barPct = isFinite(ratePct) ? Math.min(100, ratePct) : 100;

  // Status via integer comparisons
  let status: EnvelopeStatus;
  if (budget === 0 && spent === 0) {
    status = 'ok';
  } else if (spent * 100 < budget * t.alertPct) {
    status = 'ok';
  } else if (spent * 100 > budget * t.overPct) {
    status = 'over';
  } else {
    status = 'warn';
  }

  return { budget, spent, remaining, gap, ratePct, barPct, status };
}

// ---------------------------------------------------------------------------
// envelopeRateLabel
// ---------------------------------------------------------------------------

/**
 * Returns the display string for the consumption rate of an envelope:
 *   - 'Hors budget'  when budget = 0 and spent > 0
 *   - '0 %'          when budget = 0 and spent = 0
 *   - '73 %', '135 %', etc. otherwise (Math.round, no cap at 100 %)
 *
 * Requirements: 3.3, 3.5, 3.6
 */
export function envelopeRateLabel(m: EnvelopeMetrics): string {
  if (m.budget === 0) {
    return m.spent > 0 ? 'Hors budget' : '0 %';
  }
  return `${Math.round((m.spent * 100) / m.budget)} %`;
}

// ---------------------------------------------------------------------------
// monthEnvelopes
// ---------------------------------------------------------------------------

/**
 * Returns metrics for every envelope active in `ym`, sorted by name.
 *
 * Active = startMonth <= ym (envelopes have no endDate in the data model).
 * Budget = amountFor(envelope.versions, ym), defaulting to 0 when no version
 * applies (e.g. the envelope started before any version — unlikely but safe).
 * Spent  = sum of expense transactions whose date falls in `ym` and whose
 *          envelopeId matches the envelope's id.
 *
 * The special "unclassified" envelope (id = 'unclassified', system = true) is
 * included only when it has at least one expense in `ym`.
 *
 * Requirements: 5.3, 5.7, 6.1–6.7
 */
export function monthEnvelopes(
  state: AppState,
  ym: YearMonth,
): Array<{ envelope: Envelope; metrics: EnvelopeMetrics }> {
  // Compute spent amounts per envelopeId for this month in a single pass
  const idx = buildPeriodIndex(state.transactions);
  const spentById = new Map<string, Cents>();
  for (const tx of state.transactions) {
    if (tx.type === 'expense' && tx.envelopeId !== undefined && attachedMonth(tx, idx) === ym) {
      spentById.set(tx.envelopeId, (spentById.get(tx.envelopeId) ?? 0) + tx.amount);
    }
  }

  const result: Array<{ envelope: Envelope; metrics: EnvelopeMetrics }> = [];

  for (const envelope of state.envelopes) {
    // Skip envelopes not active in this month (respects both startMonth and endMonth)
    if (!isEnvelopeActive(envelope, ym)) continue;

    // For the unclassified envelope, skip when it has no expenses in this month
    if (envelope.id === 'unclassified' && !spentById.has('unclassified')) continue;

    const budget = amountFor(envelope.versions, ym) ?? 0;
    const spent = spentById.get(envelope.id) ?? 0;

    result.push({
      envelope,
      metrics: envelopeMetrics(budget, spent, state.settings),
    });
  }

  return result;
}

// ---------------------------------------------------------------------------
// selectableEnvelopes
// ---------------------------------------------------------------------------

/**
 * Returns all envelopes active at `ym`, excluding the system 'unclassified'
 * envelope. Used by TransactionForm to populate the envelope picker.
 *
 * Requirements: 4.4
 */
export function selectableEnvelopes(state: AppState, ym: YearMonth): Envelope[] {
  return state.envelopes.filter(
    (e) => e.id !== 'unclassified' && isEnvelopeActive(e, ym),
  );
}
