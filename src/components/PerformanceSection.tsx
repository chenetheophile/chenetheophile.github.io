/**
 * PerformanceSection — Indicateurs de performance du mois sélectionné.
 *
 * Affiche :
 *  1. Budget prévu vs dépenses réelles (plannedTotal, spentTotal, plannedVsSpent)
 *  2. Écart par pochette (perEnvelope)
 *  3. Évolution vs mois précédent (evolution.diff + evolution.pct)
 *  4. Écart de découvert (overdraftGap)
 *  5. Écart d'épargne (savingsGap)
 *
 * Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7
 */

import { useMemo } from 'react';
import { useAppContext } from '../state/AppContext';
import { performanceIndicators } from '../domain/performance';
import { formatEuro } from '../domain/money';
import { Card } from './ui/Card';

// ---------------------------------------------------------------------------
// Helper: render a gap row with arrow + colour
// ---------------------------------------------------------------------------

interface GapRowProps {
  label: string;
  amount: number;
  /** Override the automatic positive/negative direction (default: positive = good). */
  positiveIsGood?: boolean;
}

function GapRow({ label, amount, positiveIsGood = true }: GapRowProps) {
  const favorable = positiveIsGood ? amount > 0 : amount < 0;
  const neutral = amount === 0;

  const color = neutral
    ? 'var(--text-secondary)'
    : favorable
      ? 'var(--color-positive)'
      : 'var(--color-negative)';

  const arrow = neutral ? '—' : favorable ? '▲' : '▼';

  return (
    <div className="perf-row">
      <span className="perf-row__label">{label}</span>
      <span className="perf-row__value" style={{ color }}>
        {arrow}&nbsp;{formatEuro(Math.abs(amount))}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helper: section header inside the card
// ---------------------------------------------------------------------------

function SectionHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="perf-heading">{children}</h3>;
}

// ---------------------------------------------------------------------------
// PerformanceSection
// ---------------------------------------------------------------------------

export function PerformanceSection() {
  const { state, selectedMonth } = useAppContext();

  const indicators = useMemo(
    () => performanceIndicators(state, selectedMonth),
    [state, selectedMonth],
  );

  const {
    plannedTotal,
    spentTotal,
    plannedVsSpent,
    perEnvelope,
    evolution,
    overdraftGap,
    savingsGap,
  } = indicators;

  // Format evolution.pct for display
  const evolutionPctLabel =
    evolution.pct === null ? 'n/a' : `${evolution.pct > 0 ? '+' : ''}${evolution.pct}\u202f%`;

  return (
    <section className="performance-section" aria-label="Performance">
      <Card>
        <h2 className="perf-title">Performance</h2>

        {/* ---- 1. Budget prévu vs dépenses réelles ---- */}
        <SectionHeading>Budget prévu vs réel</SectionHeading>
        <div className="perf-summary">
          <div className="perf-summary__row">
            <span className="perf-row__label">Budget prévu</span>
            <span className="perf-row__value">{formatEuro(plannedTotal)}</span>
          </div>
          <div className="perf-summary__row">
            <span className="perf-row__label">Dépenses réelles</span>
            <span className="perf-row__value">{formatEuro(spentTotal)}</span>
          </div>
          <div className="perf-summary__divider" />
          <GapRow label="Écart" amount={plannedVsSpent} />
        </div>

        {/* ---- 2. Par pochette ---- */}
        {perEnvelope.length > 0 && (
          <>
            <SectionHeading>Par pochette</SectionHeading>
            <div className="perf-envelope-list">
              {perEnvelope.map(({ name, gap }) => (
                <GapRow
                  key={name}
                  label={name}
                  amount={gap}
                  positiveIsGood={true}
                />
              ))}
            </div>
          </>
        )}

        {/* ---- 3. Évolution vs mois précédent ---- */}
        <SectionHeading>Évolution vs mois précédent</SectionHeading>
        <div className="perf-evolution">
          {/* diff: negative diff = spent less = favorable */}
          <GapRow
            label="Variation des dépenses"
            amount={evolution.diff}
            positiveIsGood={false}
          />
          <div className="perf-row">
            <span className="perf-row__label">Variation en %</span>
            <span
              className="perf-row__value"
              style={{
                color:
                  evolution.pct === null || evolution.pct === 0
                    ? 'var(--text-secondary)'
                    : evolution.pct < 0
                      ? 'var(--color-positive)'
                      : 'var(--color-negative)',
              }}
            >
              {evolutionPctLabel}
            </span>
          </div>
        </div>

        {/* ---- 4. Écart de découvert ---- */}
        {overdraftGap !== null && (
          <>
            <SectionHeading>Découvert</SectionHeading>
            <GapRow
              label="Réel vs objectif"
              amount={overdraftGap}
              positiveIsGood={true}
            />
          </>
        )}

        {/* ---- 5. Écart d'épargne ---- */}
        {savingsGap !== null && (
          <>
            <SectionHeading>Épargne</SectionHeading>
            <GapRow
              label="Réel vs objectif cumulé"
              amount={savingsGap}
              positiveIsGood={true}
            />
          </>
        )}
      </Card>
    </section>
  );
}
