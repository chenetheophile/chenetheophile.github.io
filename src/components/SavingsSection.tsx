/**
 * SavingsSection — suivi de l'épargne annuelle.
 *
 * - Champs objectif mensuel et objectif annuel
 * - LineChart des courbes cumulées objectif et réelle
 * - Tableau des 12 mois avec saisie de l'épargne réelle
 * - Montant restant, barre de progression et pourcentage
 * - Invitation si aucun objectif défini
 *
 * Requirements: 1.6, 14.1, 14.4, 14.6, 14.7, 14.8, 14.9
 */

import { useState, useCallback } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { useAppContext } from '../state/AppContext';
import { yearOf } from '../domain/month';
import { parseAmount, formatEuro } from '../domain/money';
import {
  effectiveAnnualTarget,
  savingsTargets,
  savingsRealCumulative,
  savingsProgress,
} from '../domain/savings';
import { Card } from './ui/Card';
import { ProgressBar } from './ui/ProgressBar';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const MONTH_LABELS = [
  'Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun',
  'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc',
];

/** Format an amount in euros for the chart tooltip (centimes → €). */
function tooltipFormatter(value: unknown) {
  return formatEuro(value as number);
}

// ---------------------------------------------------------------------------
// GoalField — input for monthly or annual savings goal
// ---------------------------------------------------------------------------

interface GoalFieldProps {
  label: string;
  currentValue: number | undefined;
  onCommit: (value: number | undefined) => void;
}

function GoalField({ label, currentValue, onCommit }: GoalFieldProps) {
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
    const result = parseAmount(trimmed, { allowZero: true });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    onCommit(result.value);
  }, [raw, onCommit]);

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
// MonthRow — single editable row in the 12-month table
// ---------------------------------------------------------------------------

interface MonthRowProps {
  monthIndex: number; // 1..12
  value: number | undefined; // current savingsReal value in centimes
  onCommit: (month: number, value: number | undefined) => void;
}

function MonthRow({ monthIndex: m, value, onCommit }: MonthRowProps) {
  const [raw, setRaw] = useState<string>(
    value !== undefined ? String(value / 100).replace('.', ',') : '',
  );
  const [error, setError] = useState<string | null>(null);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setRaw(e.target.value);
    setError(null);
  }, []);

  const handleBlur = useCallback(() => {
    const trimmed = raw.trim();
    if (trimmed === '') {
      onCommit(m, undefined);
      setError(null);
      return;
    }
    // Allow negative values (withdrawals) and zero
    const result = parseAmount(trimmed, { allowNegative: true, allowZero: true });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    onCommit(m, result.value);
  }, [raw, m, onCommit]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        (e.target as HTMLInputElement).blur();
      }
    },
    [],
  );

  return (
    <tr>
      <td
        style={{
          padding: '6px 8px',
          fontSize: 14,
          color: 'var(--text-secondary)',
          fontWeight: 500,
          whiteSpace: 'nowrap',
        }}
      >
        {MONTH_LABELS[m - 1]}
      </td>
      <td style={{ padding: '6px 4px', width: '100%' }}>
        <input
          className={`field__input${error ? ' field__input--error' : ''}`}
          style={{ height: 36, fontSize: 14, padding: '0 8px' }}
          inputMode="decimal"
          value={raw}
          placeholder="—"
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          aria-label={`Épargne réelle ${MONTH_LABELS[m - 1]}`}
        />
        {error && (
          <span className="field__error" style={{ display: 'block', marginTop: 2 }}>
            {error}
          </span>
        )}
      </td>
    </tr>
  );
}

// ---------------------------------------------------------------------------
// SavingsSection
// ---------------------------------------------------------------------------

export function SavingsSection() {
  const { state, dispatch, selectedMonth } = useAppContext();

  const year = yearOf(selectedMonth);
  const yearKey = String(year);
  const goals = state.years[yearKey];

  // Derived savings data
  const annual = goals ? effectiveAnnualTarget(goals) : undefined;
  const targets = goals ? savingsTargets(goals) : null;
  const realCumulative = goals ? savingsRealCumulative(goals) : Array(12).fill(null) as Array<number | null>;
  const progress = goals ? savingsProgress(goals) : null;

  // -------------------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------------------

  const handleMonthlyGoal = useCallback(
    (value: number | undefined) => {
      dispatch({ type: 'year/setSavingsGoal', year, field: 'monthly', value });
    },
    [dispatch, year],
  );

  const handleAnnualGoal = useCallback(
    (value: number | undefined) => {
      dispatch({ type: 'year/setSavingsGoal', year, field: 'annual', value });
    },
    [dispatch, year],
  );

  const handleRealMonth = useCallback(
    (month: number, value: number | undefined) => {
      dispatch({ type: 'year/setSavingsReal', year, month, value });
    },
    [dispatch, year],
  );

  // -------------------------------------------------------------------------
  // Chart data — 12 points, one per month
  // -------------------------------------------------------------------------

  const chartData = MONTH_LABELS.map((label, idx) => {
    const point: { month: string; objectif?: number; réel?: number | null } = { month: label };
    if (targets !== null) {
      point.objectif = targets[idx];
    }
    // realCumulative[idx] is null after last entered month; omit null so
    // connectNulls={false} stops the line there
    if (realCumulative[idx] !== null) {
      point.réel = realCumulative[idx] as number;
    }
    return point;
  });

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <Card style={{ padding: 0 }}>
      {/* Header */}
      <div style={{ padding: '16px 16px 0' }}>
        <h2
          style={{
            margin: '0 0 14px',
            fontSize: 16,
            fontWeight: 600,
            color: 'var(--text-primary)',
          }}
        >
          Épargne {year}
        </h2>

        {/* Goal inputs — side by side */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <GoalField
            key={`monthly-${year}`}
            label="Objectif mensuel"
            currentValue={goals?.savingsMonthly}
            onCommit={handleMonthlyGoal}
          />
          <GoalField
            key={`annual-${year}`}
            label="Objectif annuel"
            currentValue={goals?.savingsAnnual}
            onCommit={handleAnnualGoal}
          />
        </div>
      </div>

      {/* Chart — only when there is an objective or real data */}
      {(annual !== undefined || (goals && Object.keys(goals.savingsReal).length > 0)) ? (
        <div style={{ padding: '0 4px' }}>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart
              data={chartData}
              margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
            >
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => `${Math.round(v / 100)} €`}
                width={48}
              />
              <Tooltip
                formatter={tooltipFormatter}
                labelStyle={{ fontSize: 13, fontWeight: 600 }}
                contentStyle={{ fontSize: 13 }}
              />
              <Legend
                wrapperStyle={{ fontSize: 12, paddingTop: 4 }}
              />
              {/* Target line */}
              {annual !== undefined && (
                <Line
                  type="monotone"
                  dataKey="objectif"
                  name="Objectif cumulé"
                  stroke="#6BAED6"
                  strokeWidth={2}
                  dot={false}
                  strokeDasharray="5 3"
                  connectNulls={false}
                  isAnimationActive={false}
                />
              )}
              {/* Real cumulative line */}
              <Line
                type="monotone"
                dataKey="réel"
                name="Épargne réelle"
                stroke="var(--color-positive)"
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : null}

      {/* 12-month table */}
      <div style={{ padding: '8px 16px 0' }}>
        <p
          style={{
            margin: '0 0 6px',
            fontSize: 13,
            fontWeight: 500,
            color: 'var(--text-secondary)',
            textTransform: 'uppercase',
            letterSpacing: '0.4px',
          }}
        >
          Épargne mensuelle réelle
        </p>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <MonthRow
                key={`${year}-${m}`}
                monthIndex={m}
                value={goals?.savingsReal[m]}
                onCommit={handleRealMonth}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* Progress / empty state */}
      <div style={{ padding: '12px 16px 16px' }}>
        {progress === null ? (
          /* No objective defined */
          <p
            style={{
              margin: 0,
              fontSize: 14,
              color: 'var(--text-secondary)',
              fontStyle: 'italic',
              textAlign: 'center',
            }}
          >
            Définissez un objectif d'épargne
          </p>
        ) : (
          /* Progress metrics */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Progress bar + percentage */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <ProgressBar
                  pct={progress.barPct}
                  status={progress.barPct >= 100 ? 'ok' : progress.barPct >= 50 ? 'warn' : 'ok'}
                  height={10}
                />
              </div>
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  color: 'var(--text-primary)',
                  flexShrink: 0,
                  minWidth: 42,
                  textAlign: 'right',
                }}
              >
                {progress.pct}&nbsp;%
              </span>
            </div>

            {/* Summary row: cumulative saved + remaining */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span
                  style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.4px' }}
                >
                  Épargne cumulée
                </span>
                <span
                  style={{
                    fontSize: 18,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: progress.cumulative >= 0 ? 'var(--color-positive)' : 'var(--color-negative)',
                  }}
                >
                  {formatEuro(progress.cumulative)}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, textAlign: 'right' }}>
                <span
                  style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.4px' }}
                >
                  Montant restant
                </span>
                <span
                  style={{
                    fontSize: 18,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: progress.remaining > 0 ? 'var(--color-negative)' : 'var(--color-positive)',
                  }}
                >
                  {formatEuro(progress.remaining)}
                </span>
              </div>
            </div>

            {/* Annual target reminder */}
            {annual !== undefined && (
              <p
                style={{
                  margin: 0,
                  fontSize: 13,
                  color: 'var(--text-secondary)',
                  textAlign: 'center',
                }}
              >
                Objectif annuel&nbsp;: <strong>{formatEuro(annual)}</strong>
              </p>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
