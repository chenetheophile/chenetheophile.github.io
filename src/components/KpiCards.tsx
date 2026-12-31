/**
 * KpiCards — grille de cartes des indicateurs clés du mois.
 *
 * Affiche : Revenus du mois précédent, Revenus reçus ce mois, Total des
 * budgets de pochettes, Dépenses, Marge restante (revenus précédents −
 * dépenses − charges fixes encore à payer), Solde bancaire, Solde
 * prévisionnel (issus de la chaîne de soldes) et Plafond par jour (= Marge restante ÷ jours restants). Chaque carte porte une ligne d'aide qui dit
 * ce que le chiffre représente.
 *
 * Requirements: 6.1–6.7, 7.5, 7.6, 7.7, 8.1–8.4, 19.14
 */

import { Card } from './ui/Card';
import { Money, formatEuro } from './ui/Money';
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
          <span className="kpi-hint text-secondary">base du budget de ce mois</span>
        </Card>

        <Card className="kpi-card">
          <span className="kpi-label">Revenus reçus ce mois</span>
          <Money value={summary.income} kpi />
          <span className="kpi-hint text-secondary">financeront le mois suivant</span>
        </Card>

        <Card className="kpi-card">
          <span className="kpi-label">Total des budgets de pochettes</span>
          <Money value={summary.envelopeBudget} kpi />
          <span className="kpi-hint text-secondary">somme des budgets alloués</span>
        </Card>

        <Card className="kpi-card">
          <span className="kpi-label">Dépenses</span>
          <Money value={summary.expenses} kpi />
          <span className="kpi-hint text-secondary">du mois, toutes pochettes</span>
        </Card>

        <Card className="kpi-card">
          <span className="kpi-label">Budgets de pochettes restants</span>
          <Money value={summary.envelopeBudget - summary.expenses} kpi />
          <span className="kpi-hint text-secondary">total des budgets − dépenses du mois</span>
        </Card>

        <Card className="kpi-card">
          <span className="kpi-label">Marge restante</span>
          <Money value={summary.freeRemaining} kpi />
          <span className="kpi-hint text-secondary">
            {summary.hasFixed
              ? 'revenus précédents − dépenses − charges fixes encore à payer'
              : 'revenus précédents − dépenses'}
          </span>
        </Card>

        <Card className="kpi-card" aria-label="Solde bancaire">
          <span className="kpi-label">Solde bancaire</span>
          {balances ? (
            <>
              <Money value={balances.actual} kpi />
              <span className="kpi-hint text-secondary">d'après les transactions saisies</span>
            </>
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
            <>
              <Money value={balances.forecast} kpi />
              <span className="kpi-hint text-secondary">solde bancaire − ce qu'il reste dans chaque pochette</span>
            </>
          ) : (
            <span className="kpi-value" aria-label="Non disponible">—</span>
          )}
        </Card>

        <Card className="kpi-card kpi-card--wide">
          <span className="kpi-label">Plafond par jour</span>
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
                {formatEuro(summary.freeRemaining)} (marge restante) ÷ {daily.days} jour{daily.days > 1 ? 's' : ''} jusqu'à la fin de la période
              </div>
              {summary.hasFixed && (
                <div className="kpi-daily__meta text-secondary">
                  charges fixes déjà déduites
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}
