/**
 * OverdraftSection — Section de suivi du découvert bancaire.
 *
 * Affiche :
 *  - Un graphique linéaire (objectif en pointillé, réel en trait plein)
 *  - Un tableau de 12 mois avec les colonnes Objectif et Réel (éditables)
 *  - L'écart le plus récent (réel − objectif)
 *  - La date prévisionnelle de sortie du découvert
 *
 * Requirements: 1.6, 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8
 */

import { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  ReferenceLine,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Card } from './ui/Card';
import { Money } from './ui/Money';
import { overdraftSeries, latestGap, exitProjection } from '../domain/overdraft';
import { parseAmount, formatInput } from '../domain/money';
import { useAppContext } from '../state/AppContext';
import type { Cents, YearGoals } from '../domain/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const MONTH_LABELS = [
  'Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin',
  'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.',
];

function formatMonthYear(ym: string): string {
  const year = parseInt(ym.slice(0, 4), 10);
  const month = parseInt(ym.slice(5, 7), 10);
  return `${MONTH_LABELS[month - 1]} ${year}`;
}

function centsToEuroDisplay(c: Cents | null): string {
  if (c === null) return '—';
  const sign = c < 0 ? '−\u202F' : '';
  const abs = Math.abs(c);
  const euros = Math.floor(abs / 100);
  const cents = abs % 100;
  return `${sign}${euros},${String(cents).padStart(2, '0')} €`;
}

// ---------------------------------------------------------------------------
// Editable cell for target / real
// ---------------------------------------------------------------------------

interface EditableCellProps {
  value: Cents | undefined;
  onCommit: (value: Cents | undefined) => void;
}

function EditableCell({ value, onCommit }: EditableCellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  function startEdit() {
    setDraft(value !== undefined ? formatInput(value) : '');
    setError(null);
    setEditing(true);
  }

  function commit() {
    const trimmed = draft.trim();
    if (trimmed === '') {
      onCommit(undefined);
      setEditing(false);
      setError(null);
      return;
    }
    const result = parseAmount(trimmed, { allowNegative: true, allowZero: true });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onCommit(result.value);
    setEditing(false);
    setError(null);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') {
      setEditing(false);
      setError(null);
    }
  }

  if (editing) {
    return (
      <div className="overdraft-cell-edit">
        <input
          className={`field__input overdraft-cell__input${error ? ' field__input--error' : ''}`}
          type="text"
          inputMode="decimal"
          value={draft}
          onChange={e => { setDraft(e.target.value); setError(null); }}
          onBlur={commit}
          onKeyDown={handleKeyDown}
          autoFocus
          aria-label="Modifier le montant"
        />
        {error && <span className="field__error">{error}</span>}
      </div>
    );
  }

  return (
    <button
      type="button"
      className="overdraft-cell__btn"
      onClick={startEdit}
      aria-label={value !== undefined ? `Modifier ${centsToEuroDisplay(value)}` : 'Saisir un montant'}
    >
      {value !== undefined
        ? <span className={value < 0 ? 'money--negative' : ''}>{centsToEuroDisplay(value)}</span>
        : <span className="overdraft-cell__empty">—</span>}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Custom tooltip for the chart
// ---------------------------------------------------------------------------

interface TooltipPayload {
  name: string;
  value: Cents | null;
  color: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="overdraft-tooltip">
      <p className="overdraft-tooltip__label">{label}</p>
      {payload.map((p) => (
        p.value !== null && (
          <p key={p.name} className="overdraft-tooltip__item" style={{ color: p.color }}>
            {p.name} : {centsToEuroDisplay(p.value)}
          </p>
        )
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Projection display
// ---------------------------------------------------------------------------

interface ProjectionProps {
  year: number;
  goals: YearGoals;
}

function ProjectionDisplay({ year, goals }: ProjectionProps) {
  const projection = exitProjection(year, goals);

  if (projection.kind === 'noOverdraft') {
    return (
      <span className="text-positive overdraft-projection__value">
        Pas de découvert
      </span>
    );
  }
  if (projection.kind === 'notEstimable') {
    return (
      <span className="text-secondary overdraft-projection__value">
        Non estimable
      </span>
    );
  }
  // kind === 'date'
  return (
    <span className="overdraft-projection__value">
      {formatMonthYear(projection.ym)}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

interface OverdraftSectionProps {
  year: number;
}

export function OverdraftSection({ year }: OverdraftSectionProps) {
  const { state, dispatch } = useAppContext();
  const goals: YearGoals = state.years[String(year)] ?? {
    overdraftTargets: {},
    realBalances: {},
    savingsReal: {},
  };

  const series = overdraftSeries(goals);
  const gap = latestGap(goals);

  // Build chart data — convert Cents to euros for readability in the chart
  const chartData = series.map((point) => ({
    name: MONTH_LABELS[point.month - 1],
    Objectif: point.target !== null ? point.target / 100 : null,
    Réel: point.real !== null ? point.real / 100 : null,
  }));

  function handleSetValue(month: number, field: 'target' | 'real', value: Cents | undefined) {
    dispatch({ type: 'year/setOverdraft', year, month, field, value });
  }

  // Check whether any data exists for the chart
  const hasChartData = series.some(p => p.target !== null || p.real !== null);

  return (
    <section className="overdraft-section" aria-labelledby="overdraft-title">
      <Card>
        <div className="overdraft-header">
          <h2 id="overdraft-title" className="overdraft-title">Découvert</h2>
          <div className="overdraft-meta">
            {gap !== null && (
              <div className="overdraft-gap">
                <span className="overdraft-meta__label">Écart (mois {MONTH_LABELS[gap.month - 1]})</span>
                <Money value={gap.gap} className="overdraft-meta__value" />
              </div>
            )}
            <div className="overdraft-projection">
              <span className="overdraft-meta__label">Sortie prévisionnelle</span>
              <ProjectionDisplay year={year} goals={goals} />
            </div>
          </div>
        </div>

        {/* Chart */}
        {hasChartData ? (
          <div className="overdraft-chart" aria-hidden="true">
            <ResponsiveContainer width="100%" height={200}>
              <LineChart
                data={chartData}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => `${v} €`}
                  width={56}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  iconType="line"
                  wrapperStyle={{ fontSize: 12 }}
                />
                <ReferenceLine
                  y={0}
                  stroke="var(--color-negative)"
                  strokeDasharray="4 2"
                  strokeOpacity={0.5}
                />
                {/* Objectif en pointillé */}
                <Line
                  type="monotone"
                  dataKey="Objectif"
                  stroke="var(--text-secondary)"
                  strokeWidth={2}
                  strokeDasharray="6 3"
                  dot={false}
                  connectNulls={false}
                />
                {/* Réel en trait plein */}
                <Line
                  type="monotone"
                  dataKey="Réel"
                  stroke="var(--color-negative)"
                  strokeWidth={2}
                  dot={{ r: 3, fill: 'var(--color-negative)' }}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="overdraft-chart__empty text-secondary">
            Saisissez des valeurs ci-dessous pour afficher le graphique.
          </p>
        )}

        {/* Table */}
        <div className="overdraft-table-wrapper">
          <table className="overdraft-table" aria-label={`Découvert ${year}`}>
            <thead>
              <tr>
                <th className="overdraft-table__th overdraft-table__th--month" scope="col">Mois</th>
                <th className="overdraft-table__th" scope="col">Objectif</th>
                <th className="overdraft-table__th" scope="col">Réel</th>
              </tr>
            </thead>
            <tbody>
              {series.map((point) => (
                <tr key={point.month} className="overdraft-table__row">
                  <th
                    className="overdraft-table__month"
                    scope="row"
                  >
                    {MONTH_LABELS[point.month - 1]}
                  </th>
                  <td className="overdraft-table__cell">
                    <EditableCell
                      value={goals.overdraftTargets[point.month]}
                      onCommit={(value) => handleSetValue(point.month, 'target', value)}
                    />
                  </td>
                  <td className="overdraft-table__cell">
                    <EditableCell
                      value={goals.realBalances[point.month]}
                      onCommit={(value) => handleSetValue(point.month, 'real', value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </section>
  );
}
