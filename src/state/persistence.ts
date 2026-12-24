/**
 * Persistence layer for AppState using localStorage.
 *
 * Keys
 * ----
 *   budget-dashboard:v1          – the live state
 *   budget-dashboard:backup:<ts> – raw snapshot saved when the live key is corrupt
 *   budget-dashboard:backup:v1:<ts> – raw v1 copy kept before migrating to v2
 */

import { type AppState, emptyState } from '../domain/types';
import type { AppStateV1 } from '../domain/typesV1';
import { today } from './clock';
import { migrateV1 } from './migration';
import { appStateSchema, appStateV1Schema } from './schema';

const STORAGE_KEY = 'budget-dashboard:v1';

// ---------------------------------------------------------------------------
// serialize / deserialize
// ---------------------------------------------------------------------------

/** Converts an AppState to its JSON string representation. */
export function serialize(state: AppState): string {
  return JSON.stringify(state);
}

/**
 * Parses a raw JSON string and validates it against the AppState schema.
 * Throws a descriptive Error if the string is not valid JSON or fails schema
 * validation.
 */
export function deserialize(raw: string): AppState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('JSON invalide : impossible d\'analyser la chaîne.');
  }

  const result = appStateSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(
      'Schéma invalide : ' + result.error.issues.map((i) => i.message).join('; '),
    );
  }

  // The inferred type satisfies AppState; zod strips unknown keys and fills
  // defaults, so the returned value is always a fully-typed AppState.
  return result.data as AppState;
}

/** Attempts a v1 -> v2 migration. Returns null if raw is not a valid v1 state. */
function tryMigrateV1(raw: string): { state: AppState; error: string | null } | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const v1 = appStateV1Schema.safeParse(parsed);
  if (!v1.success) return null;

  // Keep a raw copy of the v1 data before converting.
  try {
    localStorage.setItem(`budget-dashboard:backup:v1:${Date.now()}`, raw);
  } catch {
    // Best-effort backup
  }

  const state = migrateV1(v1.data as unknown as AppStateV1, today());
  // Save the converted state immediately.
  const saved = saveState(state);
  return { state, error: saved.ok ? null : saved.error };
}
// ---------------------------------------------------------------------------
// loadState
// ---------------------------------------------------------------------------

/**
 * Reads the state from localStorage.
 * - If the key is absent → returns emptyState().
 * - If the key is present but corrupted or schema-invalid → copies the raw
 *   string to a backup key, then returns emptyState().
 * Returns `{ state, error }` so callers can surface an ErrorBanner.
 */
export function loadState(): { state: AppState; error: string | null } {
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    // localStorage not available at all (some sandboxed environments)
    return { state: emptyState(), error: null };
  }

  if (raw === null) {
    return { state: emptyState(), error: null };
  }

  try {
    const state = deserialize(raw);
    return { state, error: null };
  } catch {
    // Not a valid v2 state: try the v1 schema and migrate.
    const migrated = tryMigrateV1(raw);
    if (migrated) return migrated;
    // Back up the raw data so the user can inspect it later
    const backupKey = `budget-dashboard:backup:${Date.now()}`;
    try {
      localStorage.setItem(backupKey, raw);
    } catch {
      // Best-effort backup; if storage is full we can't do much
    }

    return {
      state: emptyState(),
      error: 'Données illisibles, une copie a été conservée.',
    };
  }
}

// ---------------------------------------------------------------------------
// saveState
// ---------------------------------------------------------------------------

/**
 * Writes the state to localStorage.
 * Returns `{ ok: true }` on success, or `{ ok: false, error }` when the
 * write fails (quota exceeded, private browsing restrictions, …).
 */
export function saveState(state: AppState): { ok: true } | { ok: false; error: string } {
  try {
    localStorage.setItem(STORAGE_KEY, serialize(state));
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur inconnue lors de la sauvegarde.';
    return {
      ok: false,
      error: 'Dernière modification non sauvegardée. (' + message + ')',
    };
  }
}

