/**
 * BudgetOverview — carte « Vue du budget ».
 *
 * Trois barres en cascade (charges fixes, budget libre, marge restante),
 * proportionnelles aux revenus du mois précédent (barre pleine = 100 % des
 * revenus ; la carte « Revenus du mois précédent » les affiche déjà, donc
 * pas de barre dédiée). Masquée sans pochette fixe active.
 *
 * Requirements: 19.9–19.13, 19.17
 */
import { Card } from './ui/Card';
import { formatEuro } from './ui/Money';
import { useSummary } from '../state/AppContext';
import { overviewBars } from '../domain/overview';
import type { OverviewBar } from '../domain/overview';

const LABELS: Record<OverviewBar['key'], string> = {
  income: 'Revenus du mois précédent',
  fixed: 'Charges fixes prévues',
  free: 'Budget libre',
  freeRemaining: 'Marge restante',
};

const HINTS: Record<OverviewBar['key'], string> = {
  income: '',
  fixed: 'total des budgets des pochettes fixes',
  free: 'revenus du mois précédent − charges fixes prévues',
  freeRemaining: 'revenus précédents − dépenses − charges fixes encore à payer',
};

const FILLS: Record<OverviewBar['key'], string> = {
  income: 'var(--bar-income-selected)',
  fixed: 'var(--color-fixed)',
  free: 'var(--accent-soft)',
  freeRemaining: 'var(--accent)',
};

export function BudgetOverview() {
  const summary = useSummary();
  if (!summary.hasFixed) return null;

  const bars = overviewBars(summary).filter((bar) => bar.key !== 'income');
  const overBudget = summary.freeBudget < 0;
  // Part des charges fixes déjà payée : budget − ce qu'il reste à payer.
  const fixedPaid = summary.fixedBudget - summary.fixedUpcoming;
  const paidRatio = summary.fixedBudget > 0 ? Math.min(1, Math.max(0, fixedPaid / summary.fixedBudget)) : 0;

  return (
    <section aria-label="Vue du budget">
      <Card className="budget-overview">
        <h2 className="budget-overview__title">Vue du budget</h2>
        <p className="budget-overview__scale text-secondary">
          Barre pleine = revenus du mois précédent ({formatEuro(summary.previousIncome)})
        </p>
        {bars.map((bar) => {
          const negative =
            (bar.key === 'free' || bar.key === 'freeRemaining') && bar.amount < 0;
          const text = bar.key === 'fixed' ? `− ${formatEuro(bar.amount)}` : formatEuro(bar.amount);
          return (
            <div className="budget-overview__row" key={bar.key}>
              <div className="budget-overview__head">
                <span className="budget-overview__label">
                  {LABELS[bar.key]}
                  <span className="budget-overview__hint text-secondary">
                    {bar.key === 'fixed'
                      ? `déjà payé : ${formatEuro(fixedPaid)} · reste à payer : ${formatEuro(summary.fixedUpcoming)}`
                      : HINTS[bar.key]}
                  </span>
                </span>
                <span
                  className={`budget-overview__amount${negative ? ' money--negative' : ''}`}
                  data-testid={`overview-amount-${bar.key}`}
                >
                  {text}
                </span>
              </div>
              <div className="budget-overview__track">
                <div
                  role="img"
                  aria-label={`${LABELS[bar.key]} : ${text}`}
                  className="budget-overview__bar"
                  data-testid={`overview-bar-${bar.key}`}
                  style={{
                    left: `${bar.offsetPct}%`,
                    width: `${bar.widthPct}%`,
                    background: FILLS[bar.key],
                  }}
                />
                {bar.key === 'fixed' && (
                  <div
                    className="budget-overview__paid"
                    data-testid="overview-bar-fixed-paid"
                    style={{ left: `${bar.offsetPct}%`, width: `${bar.widthPct * paidRatio}%` }}
                  />
                )}
              </div>
            </div>
          );
        })}
        {overBudget && (
          <p className="budget-overview__alert text-negative" role="alert">
            Les charges fixes dépassent les revenus
          </p>
        )}
      </Card>
    </section>
  );
}
