import { DEFAULT_SETTINGS } from './types';
import type { Cents, Settings, YearMonth } from './types';

// Re-export so consumers can import from a single module.
export { DEFAULT_SETTINGS };
export type { Settings };

/**
 * The subset of Settings fields that are reset by settings/reset.
 * Does NOT include initialBalance or initialMonth (requirement 15.9).
 */
export const DEFAULT_DISPLAY_SETTINGS = {
  alertPct: DEFAULT_SETTINGS.alertPct,
  overPct: DEFAULT_SETTINGS.overPct,
  colors: { ...DEFAULT_SETTINGS.colors },
  historyOrder: DEFAULT_SETTINGS.historyOrder,
} as const;

/**
 * Validates the alert and over-budget threshold percentages.
 *
 * Rules (Requirements 18.3):
 *   - Both must be integers.
 *   - 1 ≤ alertPct < overPct ≤ 200.
 *
 * Returns null when valid, an error message otherwise.
 */
export function validateThresholds(alertPct: number, overPct: number): string | null {
  if (!Number.isInteger(alertPct) || !Number.isInteger(overPct)) {
    return 'Les seuils doivent être des nombres entiers.';
  }
  if (alertPct < 1 || alertPct > 200) {
    return 'Le seuil d\'alerte doit être compris entre 1 et 200.';
  }
  if (overPct < 1 || overPct > 200) {
    return 'Le seuil de dépassement doit être compris entre 1 et 200.';
  }
  if (alertPct >= overPct) {
    return 'Le seuil d\'alerte doit être strictement inférieur au seuil de dépassement.';
  }
  return null;
}

/**
 * Validates the pair (initialBalance, initialMonth).
 * Both must be set together or both absent.
 * If initialBalance is set but initialMonth is absent (or vice versa),
 * returns an error message.
 * Returns null when valid.
 *
 * Requirements: 15.7
 */
export function validateInitialPair(
  balance: Cents | undefined,
  month: YearMonth | undefined,
): string | null {
  const hasBalance = balance !== undefined;
  const hasMonth = month !== undefined;
  if (hasBalance !== hasMonth) {
    return 'Renseignez le solde et le mois ensemble.';
  }
  return null;
}
