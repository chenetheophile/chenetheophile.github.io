import type { AmountVersion, Cents, YearMonth } from './types';

/**
 * Returns the amount of the version with the largest `from` such that from <= ym.
 * Returns undefined when no version applies.
 *
 * Requirements: 2.3, 3.5, 5.5
 */
export function amountFor(versions: AmountVersion[], ym: YearMonth): Cents | undefined {
  let result: Cents | undefined;
  for (const v of versions) {
    if (v.from <= ym) {
      result = v.amount;
    }
  }
  return result;
}

/**
 * Sets or replaces the amount starting from `ym`.
 * - If a version with `from === ym` already exists, its amount is replaced.
 * - Otherwise a new version is inserted.
 * - Versions after `ym` are preserved unchanged.
 * - The returned list is sorted by `from` ascending.
 *
 * Requirements: 2.3, 3.5, 5.5
 */
export function setAmountFrom(
  versions: AmountVersion[],
  ym: YearMonth,
  amount: Cents,
): AmountVersion[] {
  const existing = versions.findIndex((v) => v.from === ym);
  let updated: AmountVersion[];

  if (existing >= 0) {
    updated = versions.map((v, i) => (i === existing ? { from: ym, amount } : v));
  } else {
    updated = [...versions, { from: ym, amount }];
  }

  return updated.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}
