/**
 * PeriodSelector — barre de navigation mensuelle sticky.
 *
 * Affiche le mois sélectionné en toutes lettres et l'année (ex : « décembre 2026 »),
 * avec des flèches ← → pour naviguer et un bouton ⚙ pour ouvrir les paramètres.
 *
 * Requirements: 1.1, 1.2, 1.3, 1.4, 18.1
 */

import { useRef } from 'react'
import { useAppContext, usePeriodBounds } from '../state/AppContext'
import { addMonths } from '../domain/month'
import type { YearMonth } from '../domain/types'

interface PeriodSelectorProps {
  /** Appelé quand l'utilisateur clique sur le bouton ⚙ */
  onOpenSettings: () => void
}

/**
 * Formate un YearMonth ('YYYY-MM') en libellé long français.
 * Ex : '2026-12' → 'décembre 2026'
 */
function formatYearMonth(ym: YearMonth): string {
  // On ajoute '-01' pour obtenir une date valide sans ambiguïté de fuseau
  const [year, month] = ym.split('-').map(Number)
  // Date.UTC pour éviter tout décalage DST
  const date = new Date(Date.UTC(year, month - 1, 1))
  return new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

/** Formate une IsoDate en « 25 déc. ». */
function formatShortDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)))
}

/**
 * Convertit un YearMonth en valeur pour <input type="month"> : 'YYYY-MM'.
 * Le format est identique, donc pas de transformation nécessaire.
 */
function toInputValue(ym: YearMonth): string {
  return ym
}

export function PeriodSelector({ onOpenSettings }: PeriodSelectorProps) {
  const { selectedMonth, setSelectedMonth } = useAppContext()
  const inputRef = useRef<HTMLInputElement>(null)
  const bounds = usePeriodBounds()

  function handlePrev() {
    setSelectedMonth(addMonths(selectedMonth, -1))
  }

  function handleNext() {
    setSelectedMonth(addMonths(selectedMonth, 1))
  }

  /** Ouvre le picker natif quand l'utilisateur clique sur le libellé */
  function handleLabelClick() {
    inputRef.current?.showPicker?.()
    inputRef.current?.focus()
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value // 'YYYY-MM' ou '' si l'utilisateur efface
    if (/^\d{4}-\d{2}$/.test(value)) {
      setSelectedMonth(value as YearMonth)
    }
  }

  const label = formatYearMonth(selectedMonth)

  return (
    <header className="period-selector">
      {/* Flèche précédent */}
      <button
        type="button"
        className="period-selector__arrow"
        aria-label="Mois précédent"
        onClick={handlePrev}
      >
        ←
      </button>

      {/* Libellé cliquable + input masqué */}
      <div className="period-selector__center">
        <button
          type="button"
          className="period-selector__label"
          aria-label={`Mois sélectionné : ${label}. Cliquez pour choisir un mois`}
          onClick={handleLabelClick}
        >
          {label}
        </button>

        <span className="period-selector__range text-secondary">
          {bounds.isEmpty
            ? 'période vide'
            : `du ${formatShortDate(bounds.start)} au ${formatShortDate(bounds.end)}`}
        </span>

        {/* Input masqué visuellement, activé par le clic sur le libellé */}
        <input
          ref={inputRef}
          type="month"
          className="period-selector__month-input"
          value={toInputValue(selectedMonth)}
          onChange={handleInputChange}
          aria-label="Choisir un mois"
          tabIndex={-1}
        />
      </div>

      {/* Groupe droite : flèche suivant + bouton réglages */}
      <div className="period-selector__right">
        <button
          type="button"
          className="period-selector__arrow"
          aria-label="Mois suivant"
          onClick={handleNext}
        >
          →
        </button>

        <button
          type="button"
          className="period-selector__settings"
          aria-label="Paramètres"
          onClick={onOpenSettings}
        >
          ⚙
        </button>
      </div>
    </header>
  )
}
