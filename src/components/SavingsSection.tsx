/* eslint-disable react-hooks/preserve-manual-memoization */
/**
 * SavingsSection — suivi de l'épargne.
 *
 * Objectifs de l'année, « Votre objectif : », PeriodTabs, TrackingChart,
 * épargne du mois sélectionné modifiable, progression annuelle.
 *
 * Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.7, 12.8, 12.9
 */

import { lazy, Suspense, useState, useCallback } from 'react';
import { useAppContext } from '../state/AppContext';
import { yearOf } from '../domain/month';
import { parseAmount } from '../domain/money';
import { chartWindow } from '../domain/window';
import {
  monthlySavingsTarget,
  savingsPoints,
  savingsProgress,
} from '../domain/savings';
import { Card } from './ui/Card';
import { ProgressBar } from './ui/ProgressBar';
import { formatEuro } from './ui/Money';
import { PeriodTabs, type PeriodValue } from './PeriodTabs';
const TrackingChart = lazy(() => import('./TrackingChart').then((m) => ({ default: m.TrackingChart })))
// ---------------------------------------------------------------------------
// GoalField — input for monthly or annual savings goal
// ---------------------------------------------------------------------------

interface GoalFieldProps {
  label: string;
  currentValue: number | undefined;
  onCommit: (value: number | undefined) => void;
  allowNegative?: boolean;
}

function GoalField({ label, currentValue, onCommit, allowNegative = false }: GoalFieldProps) {
  const [raw, setRaw] = useState<string>(
    currentValue !== undefined ? String(currentValue / 100).replace('.', ',') : '',
  );
  const [error, setError] = useState<string | null>(null);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setRaw(e.target.value);
    setError(null);
  }, []);

  const handleBlur = useCallback(() => {
    const trimmed = raw.trim();
    // Allow clearing the field (removes the goal)
    if (trimmed === '') {
      onCommit(undefined);
      setError(null);
      return;
    }
    const result = parseAmount(trimmed, { allowZero: true, allowNegative });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    onCommit(result.value);
  }, [raw, onCommit, allowNegative]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        (e.target as HTMLInputElement).blur();
      }
    },
    [],
  );

  return (
    <div className="field">
      <label className="field__label">{label}</label>
      <input
        className={`field__input${error ? ' field__input--error' : ''}`}
        inputMode="decimal"
        value={raw}
        placeholder="0,00"
        onChange={handleChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        aria-label={label}
      />
      {error && <span className="field__error">{error}</span>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SavingsSection
// ---------------------------------------------------------------------------

export function SavingsSection() {
  const { state, dispatch, selectedMonth } = useAppContext();
  const [period, setPeriod] = useState<PeriodValue>(6);

  const year = yearOf(selectedMonth);
  const goals = state.years[String(year)];
  const monthTarget = monthlySavingsTarget(goals);
  const progress = savingsProgress(goals);
  const points = savingsPoints(state, chartWindow(selectedMonth, period));
  const monthIdx = Number(selectedMonth.slice(5, 7));
  const monthName = new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, monthIdx - 1, 1)),
  );

  const handleMonthlyGoal = useCallback(
    (value: number | undefined) => {
      dispatch({ type: 'goals/setSavingsGoal', year, field: 'monthly', value });
    },
    [dispatch, year],
  );

  const handleAnnualGoal = useCallback(
    (value: number | undefined) => {
      dispatch({ type: 'goals/setSavingsGoal', year, field: 'annual', value });
    },
    [dispatch, year],
  );

  const handleReal = useCallback(
    (value: number | undefined) => {
      dispatch({ type: 'goals/setSavingsReal', ym: selectedMonth, value });
    },
    [dispatch, selectedMonth],
  );

  return (
    <Card style={{ padding: 0 }}>
      <div style={{ padding: '16px 16px 0' }}>
        <h2 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>
          Épargne {year}
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <GoalField
            key={`monthly-${year}-${goals?.savingsMonthly ?? ''}`}
            label="Objectif mensuel"
            currentValue={goals?.savingsMonthly}
            onCommit={handleMonthlyGoal}
          />
          <GoalField
            key={`annual-${year}-${goals?.savingsAnnual ?? ''}`}
            label="Objectif annuel"
            currentValue={goals?.savingsAnnual}
            onCommit={handleAnnualGoal}
          />
        </div>
      </div>

      <div style={{ padding: '12px 16px 0' }}>
        <p style={{ margin: '0 0 8px', fontSize: 14, color: 'var(--text-secondary)' }}>
          Votre objectif&nbsp;: <strong>{monthTarget === undefined ? '—' : formatEuro(monthTarget)}</strong>
        </p>
        <PeriodTabs value={period} onChange={setPeriod} />
        <Suspense fallback={null}><TrackingChart points={points} selected={selectedMonth} zeroLine formatValue={formatEuro} /></Suspense>
      </div>

      <div style={{ padding: '8px 16px 0' }}>
        <GoalField
          key={`real-${selectedMonth}-${goals?.savingsReal[monthIdx] ?? ''}`}
          label={`Épargne de ${monthName}`}
          currentValue={goals?.savingsReal[monthIdx]}
          onCommit={handleReal}
          allowNegative
        />
      </div>

      <div style={{ padding: '12px 16px 16px' }}>
        {progress === null ? (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)', fontStyle: 'italic', textAlign: 'center' }}>
            Définissez un objectif d'épargne
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <ProgressBar pct={progress.barPct} status="ok" height={10} />
              </div>
              <span style={{ fontSize: 14, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)', flexShrink: 0, minWidth: 42, textAlign: 'right' }}>
                {progress.pct}&nbsp;%
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  Épargne cumulée
                </span>
                <span style={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: progress.total >= 0 ? 'var(--color-positive)' : 'var(--color-negative)' }}>
                  {formatEuro(progress.total)}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, textAlign: 'right' }}>
                <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  Montant restant
                </span>
                <span style={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: progress.remaining > 0 ? 'var(--color-negative)' : 'var(--color-positive)' }}>
                  {formatEuro(progress.remaining)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}