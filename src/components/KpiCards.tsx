/**
 * KpiCards — grille de cartes des indicateurs clés du mois.
 *
 * Affiche : Revenus, Charges fixes, Dépenses, Budget restant,
 * Solde bancaire (modifiable), Solde prévisionnel, Budget/jour.
 *
 * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 10.1, 10.3, 10.6,
 *               11.1, 11.2, 11.4, 11.5
 */

import { useCallback, useRef, useState } from 'react';
import { Card } from './ui/Card';
import { Money } from './ui/Money';
import {
  useAppContext,
  useBalances,
  useSummary,
} from '../state/AppContext';
import { resolveOpeningBalance } from '../domain/balance';
import { nextSalary, dailyBudget } from '../domain/daily';
import { monthOf } from '../domain/month';
import { parseAmount } from '../domain/money';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Formate une IsoDate 'YYYY-MM-DD' en chaîne localisée française (ex: « 25 jan. »). */
function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}

// ---------------------------------------------------------------------------
// KpiCards
// ---------------------------------------------------------------------------

export function KpiCards() {
  const { state, dispatch, selectedMonth, today } = useAppContext();
  const summary = useSummary();
  const balances = useBalances();

  // --- Solde d'ouverture : source pour afficher l'invitation ---
  const openingResolution = resolveOpeningBalance(state, selectedMonth);

  // --- Budget journalier (uniquement si mois courant) ---
  const isCurrentMonth = selectedMonth === monthOf(today);
  const salary = isCurrentMonth ? nextSalary(state, today) : null;
  const daily = isCurrentMonth
    ? dailyBudget(summary.remaining, today, salary)
    : null;

  // --- Édition inline du solde d'ouverture ---
  const [editing, setEditing] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const startEditing = useCallback(() => {
    // Pré-remplir avec la valeur actuelle si elle a été saisie
    const current =
      openingResolution.source === 'entered'
        ? String(openingResolution.value / 100).replace('.', ',')
        : '';
    setInputValue(current);
    setInputError(null);
    setEditing(true);
    // Focus après le prochain rendu
    setTimeout(() => inputRef.current?.focus(), 0);
  }, [openingResolution]);

  const commitEditing = useCallback(() => {
    if (inputValue.trim() === '') {
      // Effacer le solde d'ouverture
      dispatch({ type: 'month/setOpening', ym: selectedMonth, value: undefined });
      setEditing(false);
      return;
    }
    const result = parseAmount(inputValue, { allowNegative: true, allowZero: true });
    if (!result.ok) {
      setInputError(result.error);
      return;
    }
    dispatch({ type: 'month/setOpening', ym: selectedMonth, value: result.value });
    setEditing(false);
    setInputError(null);
  }, [inputValue, dispatch, selectedMonth]);

  const cancelEditing = useCallback(() => {
    setEditing(false);
    setInputError(null);
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') commitEditing();
      else if (e.key === 'Escape') cancelEditing();
    },
    [commitEditing, cancelEditing],
  );

  // ---------------------------------------------------------------------------
  // Rendu
  // ---------------------------------------------------------------------------

  return (
    <section className="kpi-cards" aria-label="Indicateurs du mois">
      {/* Grille 2 colonnes */}
      <div className="kpi-grid">

        {/* 1. Revenus */}
        <Card className="kpi-card">
          <span className="kpi-label">Revenus</span>
          <Money value={summary.income} kpi />
        </Card>

        {/* 2. Charges fixes */}
        <Card className="kpi-card">
          <span className="kpi-label">Charges fixes</span>
          <Money value={summary.fixedCharges} kpi />
        </Card>

        {/* 3. Dépenses variables */}
        <Card className="kpi-card">
          <span className="kpi-label">Dépenses</span>
          <Money value={summary.variableExpenses} kpi />
        </Card>

        {/* 4. Budget restant */}
        <Card className="kpi-card">
          <span className="kpi-label">Budget restant</span>
          <Money value={summary.remaining} kpi />
        </Card>

        {/* 5. Solde bancaire (modifiable) */}
        <Card className="kpi-card kpi-card--interactive" aria-label="Solde bancaire">
          <span className="kpi-label">Solde bancaire</span>
          {editing ? (
            <div className="kpi-opening-edit">
              <input
                ref={inputRef}
                type="text"
                inputMode="decimal"
                className="field__input kpi-opening-input"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={commitEditing}
                placeholder="0,00"
                aria-label="Solde d'ouverture"
              />
              {inputError && (
                <span className="field__error">{inputError}</span>
              )}
            </div>
          ) : (
            <button
              type="button"
              className="kpi-opening-btn"
              onClick={startEditing}
              aria-label="Modifier le solde d'ouverture"
            >
              {openingResolution.source === 'default' ? (
                <span className="kpi-opening-hint">
                  Saisissez votre solde d'ouverture
                </span>
              ) : (
                <Money value={balances.actual} kpi />
              )}
            </button>
          )}
        </Card>

        {/* 6. Solde prévisionnel */}
        <Card className="kpi-card">
          <span className="kpi-label">Solde prévisionnel fin de mois</span>
          <Money value={balances.forecast} kpi />
        </Card>

        {/* 7. Budget / jour — carte large */}
        <Card className="kpi-card kpi-card--wide">
          <span className="kpi-label">Budget / jour</span>
          {!isCurrentMonth ? (
            <span className="kpi-value" aria-label="Non applicable">—</span>
          ) : daily!.exhausted ? (
            <div className="kpi-daily">
              <Money value={0} kpi className="kpi-daily__amount" />
              <span className="kpi-daily__exhausted text-negative">
                Budget épuisé
              </span>
            </div>
          ) : (
            <div className="kpi-daily">
              <Money value={daily!.perDay} kpi className="kpi-daily__amount" />
              <div className="kpi-daily__meta text-secondary">
                {salary !== null ? (
                  <>
                    jusqu'au{' '}
                    <strong>{formatDate(daily!.until)}</strong>
                    {' · '}
                    {daily!.days} jour{daily!.days > 1 ? 's' : ''}
                  </>
                ) : (
                  <>
                    jusqu'à fin du mois
                    {' · '}
                    {daily!.days} jour{daily!.days > 1 ? 's' : ''}
                  </>
                )}
              </div>
            </div>
          )}
        </Card>

      </div>
    </section>
  );
}
