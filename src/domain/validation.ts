import type { Envelope, IsoDate, YearMonth } from './types';

/**
 * Validates a label (Intitulé_Valide): 1–60 characters after trimming.
 * Returns null if valid, an error message otherwise.
 *
 * Requirements: 2.2, 3.2, 7.6
 */
export function validateLabel(s: string): string | null {
  const trimmed = s.trim();
  if (trimmed.length === 0) {
    return "L'intitulé ne peut pas être vide.";
  }
  if (trimmed.length > 60) {
    return "L'intitulé ne peut pas dépasser 60 caractères.";
  }
  return null;
}

/**
 * Validates an end date against a start month.
 * Returns null if valid, an error message if `end` is before the first day of `start`.
 *
 * Requirements: 3.3
 */
export function validateEndDate(start: YearMonth, end?: IsoDate): string | null {
  if (end === undefined || end === '') {
    return null;
  }
  // The first day of `start` is `start + '-01'`
  const firstDayOfStart: IsoDate = `${start}-01`;
  if (end < firstDayOfStart) {
    return 'La date de fin ne peut pas être antérieure au début du mois de début.';
  }
  return null;
}

/**
 * Validates that a new envelope name is not already used by another envelope.
 * Comparison is case-insensitive and trims whitespace.
 * Pass `selfId` when editing an existing envelope to exclude it from the check.
 * Returns null if valid, an error message if the name is a duplicate.
 *
 * Requirements: 5.2
 */
export function validateEnvelopeName(
  name: string,
  others: Envelope[],
  selfId?: string,
): string | null {
  const candidate = name.trim().toLowerCase();
  const conflict = others.some(
    (e) => e.id !== selfId && e.name.trim().toLowerCase() === candidate,
  );
  if (conflict) {
    return 'Cette pochette existe déjà.';
  }
  return null;
}
