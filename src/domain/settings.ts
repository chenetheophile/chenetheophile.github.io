import { DEFAULT_SETTINGS } from './types';
import type { Settings } from './types';

// Re-export so consumers can import from a single module.
export { DEFAULT_SETTINGS };
export type { Settings };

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
