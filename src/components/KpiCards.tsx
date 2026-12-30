/**
 * KpiCards — grille de cartes des indicateurs clés du mois.
 *
 * Affiche : Revenus du mois précédent, Revenus reçus ce mois, Budget des
 * pochettes, Dépenses, Budget restant, Solde bancaire, Solde prévisionnel
 * (issus de la chaîne de soldes) et Budget / jour.
 *
 * Requirements: 6.1–6.7, 7.5, 7.6, 7.7, 8.1–8.4
 */

import { Card } from './ui/Card';
import { Money } from './ui/Money';
import {
  useAppContext,
  useDailyBudget,
  usePeriodBounds,
  useSelectedMonthBalances,
  useSummary,
} from '../state/AppContext';

interface KpiCardsProps {
  /** Ouvre la feuille des Paramètres (pour définir le solde initial). */
  onOpenSettings?: () => void;
}

export function KpiCards({ onOpenSettings }: KpiCardsProps = {}) {
  const { state, selectedMonth } = useAppContext();
  const bounds = usePeriodBounds();
  const summary = useSummary();
  const balances = useSelectedMonthBalances();
  const daily = useDailyBudget();

  const isCurrentMonth = selectedMonth === bounds.currentMonth;
  const settingsMissing =
    state.settings.initialBalance === undefined ||
    state.settings.initialMonth === undefined;

  return (
    <section className="kpi-cards" aria-label="Indicateurs du mois">
      <div className="kpi-grid">
        <Card className="kpi-card">
          <span className="kpi-label">Revenus du mois précédent</span>
          <Money value={summary.previousIncome} kpi />
        </Card>

        <Card className="kpi-card">
          <span className="kpi-label">Revenus reçus ce mois</span>
          <Money value={summary.income} kpi />
        </Card>

        <Card className="kpi-card">
          <span className="kpi-label">Budget des pochettes</span>
          <Money value={summary.envelopeBudget} kpi />
        </Card>

        <Card className="kpi-card">
          <span className="kpi-label">Dépenses</span>
          <Money value={summary.expenses} kpi />
        </Card>

        <Card className="kpi-card">
          <span className="kpi-label">Budget restant</span>
          <Money value={summary.remaining} kpi />
        </Card>

        <Card className="kpi-card" aria-label="Solde bancaire">
          <span className="kpi-label">Solde bancaire</span>
          {balances ? (
            <Money value={balances.actual} kpi />
          ) : (
            <>
              <span className="kpi-value" aria-label="Non disponible">—</span>
              {settingsMissing && onOpenSettings && (
                <button
                  type="button"
                  className="kpi-opening-btn"
                  onClick={onOpenSettings}
                >
                  Définir le solde initial
                </button>
              )}
            </>
          )}
        </Card>

        <Card className="kpi-card">
          <span className="kpi-label">Solde prévisionnel fin de mois</span>
          {balances ? (
            <Money value={balances.forecast} kpi />
          ) : (
            <span className="kpi-value" aria-label="Non disponible">—</span>
          )}
        </Card>

        <Card className="kpi-card kpi-card--wide">
          <span className="kpi-label">Budget / jour</span>
          {!isCurrentMonth ? (
            <span className="kpi-value" aria-label="Non applicable">—</span>
          ) : daily.exhausted ? (
            <div className="kpi-daily">
              <Money value={0} kpi className="kpi-daily__amount money--negative" />
              <span className="kpi-daily__exhausted text-negative">
                Budget épuisé
              </span>
            </div>
          ) : (
            <div className="kpi-daily">
              <Money value={daily.perDay} kpi className="kpi-daily__amount" />
              <div className="kpi-daily__meta text-secondary">
                {daily.days} jour{daily.days > 1 ? 's' : ''} jusqu'à la fin de la période
              </div>
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}
