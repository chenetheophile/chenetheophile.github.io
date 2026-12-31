/**
 * OverdraftSection — suivi du découvert bancaire.
 *
 * Requirements: 11.1 à 11.9
 */

import { lazy, Suspense, useMemo, useState } from 'react';
import { Card } from './ui/Card';
import { Money, formatEuro } from './ui/Money';
import { PeriodTabs } from './PeriodTabs';
import type { PeriodValue } from './PeriodTabs';
const TrackingChart = lazy(() => import('./TrackingChart').then((m) => ({ default: m.TrackingChart })))
import { exitProjection, overdraftPoints } from '../domain/overdraft';
import { chartWindow } from '../domain/window';
import { parseAmount, formatInput } from '../domain/money';
import { balancesFor } from '../domain/chain';
import { useAppContext, useBalanceChain } from '../state/AppContext';
import type { Cents, YearMonth } from '../domain/types';

const MONTH_LABELS = [
  'Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin',
  'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.',
];

function formatMonthYear(ym: string): string {
  return `${MONTH_LABELS[parseInt(ym.slice(5, 7), 10) - 1]} ${ym.slice(0, 4)}`;
}

interface TargetFieldProps {
  value: Cents | null;
  onCommit: (value: Cents | undefined) => void;
}

function TargetField({ value, onCommit }: TargetFieldProps) {
  const [draft, setDraft] = useState(value !== null ? formatInput(value) : '');
  const [error, setError] = useState<string | null>(null);

  function commit() {
    const trimmed = draft.trim();
    if (trimmed === '') {
      setError(null);
      if (value !== null) onCommit(undefined);
      return;
    }
    const result = parseAmount(trimmed, { allowNegative: true, allowZero: true });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    if (result.value !== value) onCommit(result.value);
  }

  return (
    <div className="overdraft-target">
      <input
        className={`field__input overdraft-cell__input${error ? ' field__input--error' : ''}`}
        type="text"
        inputMode="decimal"
        placeholder="—"
        value={draft}
        onChange={(e) => { setDraft(e.target.value); setError(null); }}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') commit(); }}
        aria-label="Objectif de solde de fin de mois"
      />
      {error && <span className="field__error">{error}</span>}
    </div>
  );
}

export function OverdraftSection() {
  const { state, dispatch, selectedMonth } = useAppContext();
  const chain = useBalanceChain();
  const [period, setPeriod] = useState<PeriodValue>(6);

  const points = useMemo(
    () => overdraftPoints(state, chain, chartWindow(selectedMonth, period)),
    [state, chain, selectedMonth, period],
  );
  const projection = useMemo(() => exitProjection(chain, selectedMonth), [chain, selectedMonth]);

  const year = selectedMonth.slice(0, 4);
  const monthNum = Number(selectedMonth.slice(5, 7));
  const target = state.years[year]?.overdraftTargets[monthNum] ?? null;
  const forecast = balancesFor(chain, selectedMonth)?.forecast ?? null;
  const gap = forecast !== null && target !== null ? forecast - target : null;

  function setTarget(value: Cents | undefined) {
    dispatch({ type: 'goals/setOverdraftTarget', ym: selectedMonth as YearMonth, value });
  }

  return (
    <section className="overdraft-section" aria-labelledby="overdraft-title">
      <Card>
        <h2 id="overdraft-title" className="overdraft-title">Découvert</h2>
        <PeriodTabs value={period} onChange={setPeriod} />
        <Suspense fallback={null}><TrackingChart points={points} selected={selectedMonth} zeroLine formatValue={formatEuro} /></Suspense>

        <div className="overdraft-meta">
          <div className="overdraft-target-row">
            <span className="overdraft-meta__label">Objectif ({formatMonthYear(selectedMonth)})</span>
            <TargetField key={`${selectedMonth}:${target ?? ''}`} value={target} onCommit={setTarget} />
          </div>
          <div>
            <span className="overdraft-meta__label">Solde de fin de mois</span>
            {forecast !== null
              ? <Money value={forecast} className="overdraft-meta__value" />
              : <span className="overdraft-meta__value">—</span>}
          </div>
          <div className="overdraft-gap">
            <span className="overdraft-meta__label">Écart</span>
            {gap !== null
              ? <Money value={gap} className="overdraft-meta__value" />
              : <span className="overdraft-meta__value">—</span>}
          </div>
          <div className="overdraft-projection">
            <span className="overdraft-meta__label">Sortie prévisionnelle</span>
            {projection.kind === 'noOverdraft' && (
              <span className="text-positive overdraft-projection__value">Pas de découvert</span>
            )}
            {projection.kind === 'notEstimable' && (
              <span className="text-secondary overdraft-projection__value">Non estimable</span>
            )}
            {projection.kind === 'date' && (
              <span className="overdraft-projection__value">{formatMonthYear(projection.ym)}</span>
            )}
          </div>
        </div>
      </Card>
    </section>
  );
}
