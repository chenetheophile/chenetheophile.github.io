/**
 * Clock abstraction for the application.
 *
 * `today()` returns the current local date as an 'YYYY-MM-DD' string.
 * In tests, inject a custom clock via the `clockFn` parameter of AppProvider
 * rather than calling this function directly.
 */

import type { IsoDate } from '../domain/types';

/**
 * Returns the current local date formatted as 'YYYY-MM-DD'.
 */
export function today(): IsoDate {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
