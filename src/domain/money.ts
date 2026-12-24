import type { Cents } from './types';

export type ParseResult =
  | { ok: true; value: Cents }
  | { ok: false; error: string };

/**
 * Parses a user-entered amount string into centimes (integer).
 *
 * Accepts comma or period as decimal separator.
 * Rejects:
 *  - empty / non-numeric input
 *  - more than 2 decimal places
 *  - value > 1 000 000 €
 *  - zero (unless allowZero is true)
 *  - negative (unless allowNegative is true)
 */
export function parseAmount(
  input: string,
  opts?: { allowNegative?: boolean; allowZero?: boolean },
): ParseResult {
  const { allowNegative = false, allowZero = false } = opts ?? {};

  const trimmed = input.trim();
  if (trimmed === '') {
    return { ok: false, error: 'Veuillez saisir un montant.' };
  }

  // Normalise: replace all commas with period
  const normalised = trimmed.replaceAll(',', '.');

  // Must be a valid decimal number (optional leading minus, digits, optional .digits)
  if (!/^-?\d+(\.\d+)?$/.test(normalised)) {
    return { ok: false, error: 'Montant invalide.' };
  }

  // Check number of decimal places
  const dotIndex = normalised.indexOf('.');
  if (dotIndex !== -1 && normalised.length - dotIndex - 1 > 2) {
    return { ok: false, error: 'Au plus 2 décimales autorisées.' };
  }

  const euros = parseFloat(normalised);

  if (!allowNegative && euros < 0) {
    return { ok: false, error: 'Le montant doit être positif.' };
  }

  if (!allowZero && euros === 0) {
    return { ok: false, error: 'Le montant ne peut pas être nul.' };
  }

  // Max 1 000 000 €  (absolute value check so negative is consistent)
  if (Math.abs(euros) > 1_000_000) {
    return { ok: false, error: 'Le montant ne peut pas dépasser 1 000 000 €.' };
  }

  // Convert to centimes using integer arithmetic to avoid floating-point drift.
  // Multiply the string representation to stay exact.
  let cents: number;
  if (dotIndex === -1) {
    cents = Math.round(euros) * 100;
  } else {
    const intPart = normalised.startsWith('-')
      ? normalised.slice(1, dotIndex)
      : normalised.slice(0, dotIndex);
    const decPart = normalised.slice(dotIndex + 1).padEnd(2, '0').slice(0, 2);
    const absValue = parseInt(intPart, 10) * 100 + parseInt(decPart, 10);
    cents = normalised.startsWith('-') ? -absValue : absValue;
  }

  return { ok: true, value: cents };
}

/**
 * Converts centimes back to a user-editable string with a comma separator.
 * Example: 1250 → '12,50'  |  100 → '1,00'  |  -99 → '-0,99'
 */
export function formatInput(c: Cents): string {
  const negative = c < 0;
  const abs = Math.abs(c);
  const euros = Math.floor(abs / 100);
  const cents = abs % 100;
  const result = `${euros},${String(cents).padStart(2, '0')}`;
  return negative ? `-${result}` : result;
}

/**
 * Formats centimes as a French euro string.
 * Uses Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).
 * Example: 123456 → '1 234,56 €'  |  -100 → '-1,00 €'
 */
export function formatEuro(c: Cents): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
  }).format(c / 100);
}
