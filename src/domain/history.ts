import type { Transaction, YearMonth } from './types';
import { monthOf } from './month';

/**
 * Returns the transactions belonging to month `ym`, sorted by `(date, createdAt)`.
 * - `order = 'asc'`  → both keys ascending  (oldest first)
 * - `order = 'desc'` → both keys descending (newest first)
 *
 * Requirements: 8.1, 8.5
 */
export function monthTransactions(
  txs: Transaction[],
  ym: YearMonth,
  order: 'asc' | 'desc',
): Transaction[] {
  const filtered = txs.filter((tx) => monthOf(tx.date) === ym);

  filtered.sort((a, b) => {
    // Primary key: date (lexicographic comparison works for YYYY-MM-DD)
    if (a.date !== b.date) {
      return a.date < b.date ? -1 : 1;
    }
    // Secondary key: createdAt
    return a.createdAt - b.createdAt;
  });

  return order === 'desc' ? filtered.reverse() : filtered;
}
