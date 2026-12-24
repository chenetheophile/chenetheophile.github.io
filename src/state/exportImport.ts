/**
 * Export and import functions for AppState.
 *
 * File format (Fichier_Export):
 * {
 *   "format": "budget-dashboard",
 *   "version": 1,
 *   "exportedAt": "<ISO string>",
 *   "state": { <AppState> }
 * }
 */

import { type AppState } from '../domain/types';
import type { IsoDate } from '../domain/types';
import { appStateSchema } from './schema';

// ---------------------------------------------------------------------------
// buildExport
// ---------------------------------------------------------------------------

/**
 * Serialises `state` into the Fichier_Export JSON string.
 * Requirements: 19.2
 */
export function buildExport(state: AppState, now: Date): string {
  const payload = {
    format: 'budget-dashboard',
    version: 1,
    exportedAt: now.toISOString(),
    state,
  };
  return JSON.stringify(payload);
}

// ---------------------------------------------------------------------------
// exportFileName
// ---------------------------------------------------------------------------

/**
 * Returns the suggested download filename for a given date.
 * Example: exportFileName('2026-12-23') → 'budget-2026-12-23.json'
 * Requirements: 19.1
 */
export function exportFileName(today: IsoDate): string {
  return `budget-${today}.json`;
}

// ---------------------------------------------------------------------------
// parseImport
// ---------------------------------------------------------------------------

/**
 * Parses and validates a Fichier_Export string.
 *
 * Steps:
 *  1. Parse JSON (returns error if not valid JSON)
 *  2. Verify `format === 'budget-dashboard'`
 *  3. Verify `version === 1`
 *  4. Validate `state` with the AppState zod schema
 *
 * Requirements: 19.3, 19.4
 */
export function parseImport(
  text: string,
): { ok: true; state: AppState } | { ok: false; error: string } {
  // Step 1 – parse JSON
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Fichier non reconnu : JSON invalide.' };
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, error: 'Fichier non reconnu : format inattendu.' };
  }

  const obj = parsed as Record<string, unknown>;

  // Step 2 – verify format
  if (obj['format'] !== 'budget-dashboard') {
    return {
      ok: false,
      error: 'Fichier non reconnu : champ "format" incorrect ou absent.',
    };
  }

  // Step 3 – verify version
  if (obj['version'] !== 1) {
    return {
      ok: false,
      error: 'Fichier non reconnu : version non prise en charge.',
    };
  }

  // Step 4 – validate state with zod schema
  const result = appStateSchema.safeParse(obj['state']);
  if (!result.success) {
    const details = result.error.issues
      .slice(0, 3) // keep the message concise
      .map((i) => i.message)
      .join('; ');
    return {
      ok: false,
      error: `Fichier non reconnu : données invalides. (${details})`,
    };
  }

  return { ok: true, state: result.data as AppState };
}

// ---------------------------------------------------------------------------
// downloadExport
// ---------------------------------------------------------------------------

/**
 * Triggers a browser download of the current state as a JSON file.
 *
 * Creates a temporary Blob URL, clicks it programmatically, then revokes the
 * URL to free memory.
 *
 * Requirements: 19.1
 */
export function downloadExport(state: AppState, now: Date): void {
  const json = buildExport(state, now);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const today = now.toISOString().slice(0, 10) as IsoDate;
  const filename = exportFileName(today);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;

  // Must be in the DOM for Firefox compatibility
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  URL.revokeObjectURL(url);
}
