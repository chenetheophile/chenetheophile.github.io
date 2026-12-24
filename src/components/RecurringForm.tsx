/**
 * RecurringForm – feuille modale de création / modification d'un élément récurrent.
 *
 * Mode création : dispatch 'recurring/add'
 * Mode modification :
 *   - 'recurring/update' pour l'intitulé, le jour, la date de fin et l'indicateur salaire
 *   - 'recurring/setAmount' si le montant a changé (appliqué à partir du mois sélectionné)
 *
 * Requirements: 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 3.5
 */

import { useEffect, useState } from 'react'
import { Sheet } from './ui/Sheet'
import { useAppContext } from '../state/AppContext'
import { validateLabel, validateEndDate } from '../domain/validation'
import { parseAmount, formatInput } from '../domain/money'
import type { RecurringItem, YearMonth } from '../domain/types'

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface RecurringFormProps {
  /** Visible ou non */
  open: boolean
  /** 'charge' ou 'income' — utilisé en mode création uniquement */
  kind: 'charge' | 'income'
  /** Mois sélectionné (mois de début en création, `from` du setAmount en modification) */
  selectedMonth: YearMonth
  /** Élément existant pour le mode modification ; undefined en mode création */
  editing?: RecurringItem
  /** Ferme la feuille */
  onClose: () => void
}

// ---------------------------------------------------------------------------
// Composant
// ---------------------------------------------------------------------------

export function RecurringForm({
  open,
  kind,
  selectedMonth,
  editing,
  onClose,
}: RecurringFormProps) {
  const { dispatch } = useAppContext()
  const isEditing = editing !== undefined

  // ---- État des champs -------------------------------------------------

  const [label, setLabel] = useState('')
  const [amountStr, setAmountStr] = useState('')
  const [day, setDay] = useState('1')
  const [endDate, setEndDate] = useState('')
  const [isSalary, setIsSalary] = useState(false)

  // ---- Pré-remplissage en mode modification ----------------------------

  useEffect(() => {
    if (!open) return
    if (editing) {
      setLabel(editing.label)
      // Cherche le montant courant pour le mois sélectionné
      let amount: number | undefined
      for (const v of editing.versions) {
        if (v.from <= selectedMonth) amount = v.amount
      }
      setAmountStr(amount !== undefined ? formatInput(amount) : '')
      setDay(String(editing.day))
      setEndDate(editing.endDate ?? '')
      setIsSalary(editing.isSalary)
    } else {
      setLabel('')
      setAmountStr('')
      setDay('1')
      setEndDate('')
      setIsSalary(false)
    }
  }, [open, editing, selectedMonth])

  // ---- Validation -------------------------------------------------------

  const labelError = label !== '' ? validateLabel(label) : null
  const amountResult = amountStr !== '' ? parseAmount(amountStr) : null
  const amountError = amountResult !== null && !amountResult.ok ? amountResult.error : null

  const dayNum = parseInt(day, 10)
  const dayError =
    day !== '' && (isNaN(dayNum) || dayNum < 1 || dayNum > 31)
      ? 'Le jour doit être compris entre 1 et 31.'
      : null

  const startMonthForValidation = isEditing ? editing!.startMonth : selectedMonth
  const endDateError = endDate !== '' ? validateEndDate(startMonthForValidation, endDate) : null

  const isValid =
    label.trim().length > 0 &&
    labelError === null &&
    amountStr.trim().length > 0 &&
    amountError === null &&
    day.trim().length > 0 &&
    dayError === null &&
    endDateError === null

  // ---- Soumission -------------------------------------------------------

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!isValid) return

    const parsedAmount = parseAmount(amountStr)
    if (!parsedAmount.ok) return
    const amount = parsedAmount.value

    if (isEditing) {
      // Met à jour label, jour, date de fin, isSalary
      const patch: Partial<Pick<RecurringItem, 'label' | 'day' | 'endDate' | 'isSalary'>> = {}
      if (label.trim() !== editing!.label) patch.label = label.trim()
      if (dayNum !== editing!.day) patch.day = dayNum
      // endDate: vide → undefined (supprime), sinon valeur saisie
      const newEndDate = endDate.trim() !== '' ? endDate.trim() : undefined
      if (newEndDate !== editing!.endDate) patch.endDate = newEndDate
      if (editing!.kind === 'income' && isSalary !== editing!.isSalary) patch.isSalary = isSalary

      if (Object.keys(patch).length > 0) {
        dispatch({ type: 'recurring/update', id: editing!.id, patch })
      }

      // Met à jour le montant à partir du mois sélectionné si changé
      let currentAmount: number | undefined
      for (const v of editing!.versions) {
        if (v.from <= selectedMonth) currentAmount = v.amount
      }
      if (currentAmount !== amount) {
        dispatch({ type: 'recurring/setAmount', id: editing!.id, from: selectedMonth, amount })
      }
    } else {
      // Création
      dispatch({
        type: 'recurring/add',
        item: {
          kind,
          label: label.trim(),
          day: dayNum,
          startMonth: selectedMonth,
          endDate: endDate.trim() !== '' ? endDate.trim() : undefined,
          isSalary: kind === 'income' ? isSalary : false,
          versions: [{ from: selectedMonth, amount }],
        },
        amount,
      })
    }

    onClose()
  }

  // ---- Titre de la feuille ----------------------------------------------

  const sheetTitle = isEditing
    ? kind === 'charge'
      ? 'Modifier la charge'
      : 'Modifier le revenu'
    : kind === 'charge'
    ? 'Nouvelle charge fixe'
    : 'Nouveau revenu récurrent'

  // ---- Rendu ------------------------------------------------------------

  return (
    <Sheet open={open} title={sheetTitle} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        {/* Intitulé */}
        <div className="field">
          <label className="field__label" htmlFor="recurring-label">
            Intitulé
          </label>
          <input
            id="recurring-label"
            className={`field__input${labelError ? ' field__input--error' : ''}`}
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={80}
            autoComplete="off"
            placeholder={kind === 'charge' ? 'Ex : Loyer' : 'Ex : Salaire'}
          />
          {labelError && <span className="field__error">{labelError}</span>}
        </div>

        {/* Montant */}
        <div className="field">
          <label className="field__label" htmlFor="recurring-amount">
            Montant (€)
          </label>
          <input
            id="recurring-amount"
            className={`field__input${amountError ? ' field__input--error' : ''}`}
            type="text"
            inputMode="decimal"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            placeholder="0,00"
            autoComplete="off"
          />
          {amountError && <span className="field__error">{amountError}</span>}
          {isEditing && (
            <span className="field__hint">
              Le nouveau montant s'applique à partir de{' '}
              {new Intl.DateTimeFormat('fr-FR', { year: 'numeric', month: 'long' }).format(
                new Date(`${selectedMonth}-01`),
              )}
              .
            </span>
          )}
        </div>

        {/* Jour de prélèvement / versement */}
        <div className="field">
          <label className="field__label" htmlFor="recurring-day">
            {kind === 'charge' ? 'Jour de prélèvement (1–31)' : 'Jour de versement (1–31)'}
          </label>
          <input
            id="recurring-day"
            className={`field__input${dayError ? ' field__input--error' : ''}`}
            type="number"
            min={1}
            max={31}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
          {dayError && <span className="field__error">{dayError}</span>}
        </div>

        {/* Date de fin (optionnelle) */}
        <div className="field">
          <label className="field__label" htmlFor="recurring-enddate">
            Date de fin (optionnelle)
          </label>
          <input
            id="recurring-enddate"
            className={`field__input${endDateError ? ' field__input--error' : ''}`}
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
          {endDateError && <span className="field__error">{endDateError}</span>}
        </div>

        {/* Case salaire – revenus uniquement */}
        {kind === 'income' && (
          <div className="field field--checkbox">
            <label className="field__checkbox-label" htmlFor="recurring-salary">
              <input
                id="recurring-salary"
                type="checkbox"
                checked={isSalary}
                onChange={(e) => setIsSalary(e.target.checked)}
                className="field__checkbox"
              />
              <span>Marquer comme salaire (calcul du prochain versement)</span>
            </label>
          </div>
        )}

        {/* Actions */}
        <div className="form-actions">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn--primary" disabled={!isValid}>
            {isEditing ? 'Enregistrer' : 'Ajouter'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
