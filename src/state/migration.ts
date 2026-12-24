/**
 * Migration v1 -> v2.
 * - recurring charges become envelopes
 * - recurring incomes become income transactions up to `today`
 * - initial balance/month come from the oldest opening balance
 */

import { addMonths, compareYm, effectiveDate, monthOf } from '../domain/month';
import type { AppState, Envelope, IsoDate, Transaction, YearGoals } from '../domain/types';
import type { AppStateV1 } from '../domain/typesV1';
import { amountFor } from '../domain/versions';

function uniqueName(label: string, used: Set<string>): string {
  const key = (n: string) => n.trim().toLowerCase();
  if (!used.has(key(label))) return label;
  let candidate = `${label} (charge)`;
  let n = 2;
  while (used.has(key(candidate))) {
    candidate = `${label} (charge ${n})`;
    n++;
  }
  return candidate;
}

export function migrateV1(v1: AppStateV1, today: IsoDate): AppState {
  // Envelopes: existing ones first, then converted charges.
  const envelopes: Envelope[] = v1.envelopes.map((e) => ({
    ...e,
    versions: e.versions.map((v) => ({ ...v })),
  }));
  const usedNames = new Set(envelopes.map((e) => e.name.trim().toLowerCase()));
  const usedIds = new Set(envelopes.map((e) => e.id));

  for (const item of v1.recurring) {
    if (item.kind !== 'charge') continue;
    const name = uniqueName(item.label, usedNames);
    usedNames.add(name.trim().toLowerCase());
    let id = item.id;
    while (usedIds.has(id)) id = `${id}-charge`;
    usedIds.add(id);
    const env: Envelope = {
      id,
      name,
      startMonth: item.startMonth,
      versions: item.versions.map((v) => ({ ...v })),
    };
    if (item.endDate) env.endMonth = monthOf(item.endDate);
    envelopes.push(env);
  }

  // Incomes: one transaction per elapsed active month.
  const transactions: Transaction[] = v1.transactions.map((t) => ({ ...t }));
  let createdAt = transactions.reduce((m, t) => Math.max(m, t.createdAt), 0);
  const usedTxIds = new Set(transactions.map((t) => t.id));
  const todayMonth = monthOf(today);

  for (const item of v1.recurring) {
    if (item.kind !== 'income') continue;
    const last =
      item.endDate && compareYm(monthOf(item.endDate), todayMonth) < 0
        ? monthOf(item.endDate)
        : todayMonth;
    for (let ym = item.startMonth; compareYm(ym, last) <= 0; ym = addMonths(ym, 1)) {
      const date = effectiveDate(item.day, ym);
      if (date > today) continue;
      const amount = amountFor(item.versions, ym);
      if (amount === undefined) continue;
      let id = `${item.id}-${ym}`;
      while (usedTxIds.has(id)) id = `${id}-x`;
      usedTxIds.add(id);
      createdAt += 1;
      transactions.push({ id, type: 'income', date, amount, label: item.label, createdAt });
    }
  }

  // Initial balance from the oldest opening balance.
  const settings = { ...v1.settings, colors: { ...v1.settings.colors } };
  const months = Object.keys(v1.months)
    .filter((ym) => v1.months[ym].openingBalance !== undefined)
    .sort(compareYm);
  if (months.length > 0) {
    settings.initialMonth = months[0];
    settings.initialBalance = v1.months[months[0]].openingBalance;
  }

  // Years: drop realBalances.
  const years: Record<string, YearGoals> = {};
  for (const [y, g] of Object.entries(v1.years)) {
    const goals: YearGoals = {
      overdraftTargets: { ...g.overdraftTargets },
      savingsReal: { ...g.savingsReal },
    };
    if (g.savingsMonthly !== undefined) goals.savingsMonthly = g.savingsMonthly;
    if (g.savingsAnnual !== undefined) goals.savingsAnnual = g.savingsAnnual;
    years[y] = goals;
  }

  return { schemaVersion: 2, settings, envelopes, transactions, years };
}
