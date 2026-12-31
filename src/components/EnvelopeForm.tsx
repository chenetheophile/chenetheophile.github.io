/* eslint-disable react-hooks/set-state-in-effect */
/**
 * EnvelopeForm – Sheet modale pour créer ou modifier une pochette.
 *
 * Mode création : champs nom + budget (≥ 0), dispatch envelope/add.
 * Mode modification : pré-remplit nom et budget, dispatch envelope/rename
 *   et/ou envelope/setBudget depuis le mois sélectionné.
 *
 * Case « Dépense fixe » : décochée à la création, pré-remplie en modification,
 *   envelope/add avec isFixed ou envelope/setFixed si le statut change.
 *
 * Requirements: 5.1, 5.2, 5.4, 5.5, 19.1, 19.2, 19.3, 19.19
 */

import { useEffect, useState } from 'react'
import { Sheet } from './ui/Sheet'
import { useAppContext } from '../state/AppContext'
import { validateEnvelopeName } from '../domain/validation'
import { parseAmount, formatInput } from '../domain/money'
import { amountFor } from '../domain/versions'
import type { Envelope } from '../domain/types'

interface EnvelopeFormProps {
  open: boolean
  onClose: () => void
  /** When provided, the form is in edit mode for this envelope. */
  envelope?: Envelope
}

export function EnvelopeForm({ open, onClose, envelope }: EnvelopeFormProps) {
  const { state, dispatch, selectedMonth } = useAppContext()
  const isEdit = envelope !== undefined

  const [name, setName] = useState('')
  const [budgetInput, setBudgetInput] = useState('')
  const [isFixed, setIsFixed] = useState(false)
  const [nameError, setNameError] = useState<string | null>(null)
  const [budgetError, setBudgetError] = useState<string | null>(null)

  // Pre-fill when opening in edit mode; reset when opening in create mode
  useEffect(() => {
    if (!open) return
    if (isEdit && envelope) {
      setName(envelope.name)
      const budget = amountFor(envelope.versions, selectedMonth)
      setBudgetInput(budget !== undefined ? formatInput(budget) : '0,00')
      setIsFixed(envelope.isFixed === true)
    } else {
      setName('')
      setBudgetInput('')
      setIsFixed(false)
    }
    setNameError(null)
    setBudgetError(null)
    // We intentionally only re-run when the sheet opens or the target envelope changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, envelope?.id])

  function handleNameChange(value: string) {
    setName(value)
    setNameError(validateEnvelopeName(value, state.envelopes, selectedMonth, envelope?.id))
  }

  function handleBudgetChange(value: string) {
    setBudgetInput(value)
    const result = parseAmount(value, { allowZero: true })
    setBudgetError(result.ok ? null : result.error)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    const nErr = validateEnvelopeName(name, state.envelopes, selectedMonth, envelope?.id)
    setNameError(nErr)

    const bResult = parseAmount(budgetInput, { allowZero: true })
    setBudgetError(bResult.ok ? null : bResult.error)

    if (nErr || !bResult.ok) return

    const budget = bResult.value

    if (isEdit && envelope) {
      if (name.trim() !== envelope.name) {
        dispatch({ type: 'envelope/rename', id: envelope.id, name: name.trim() })
      }
      const currentBudget = amountFor(envelope.versions, selectedMonth) ?? 0
      if (budget !== currentBudget) {
        dispatch({ type: 'envelope/setBudget', id: envelope.id, from: selectedMonth, budget })
      }
      if (isFixed !== (envelope.isFixed === true)) {
        dispatch({ type: 'envelope/setFixed', id: envelope.id, isFixed })
      }
    } else {
      dispatch({ type: 'envelope/add', name: name.trim(), startMonth: selectedMonth, budget, isFixed })
    }

    onClose()
  }

  // The submit button is active when both fields are non-empty and have no errors
  const canSubmit =
    name.trim().length >= 1 &&
    name.trim().length <= 60 &&
    nameError === null &&
    budgetInput !== '' &&
    budgetError === null

  return (
    <Sheet
      open={open}
      title={isEdit ? 'Modifier la pochette' : 'Nouvelle pochette'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        {/* Nom */}
        <div className="field">
          <label className="field__label" htmlFor="envelope-name">
            Nom
          </label>
          <input
            id="envelope-name"
            type="text"
            className="field__input"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            maxLength={60}
            autoComplete="off"
            placeholder="Ex. : Courses, Loisirs…"
          />
          {nameError && <span className="field__error" role="alert">{nameError}</span>}
        </div>

        {/* Budget mensuel */}
        <div className="field">
          <label className="field__label" htmlFor="envelope-budget">
            Budget mensuel (€)
          </label>
          <input
            id="envelope-budget"
            type="text"
            inputMode="decimal"
            className="field__input"
            value={budgetInput}
            onChange={(e) => handleBudgetChange(e.target.value)}
            placeholder="0,00"
          />
          {budgetError && <span className="field__error" role="alert">{budgetError}</span>}
        </div>

        {/* Dépense fixe */}
        {envelope?.id !== 'unclassified' && (
          <div className="field">
            <label className="field__checkbox" htmlFor="envelope-fixed">
              <input
                id="envelope-fixed"
                type="checkbox"
                checked={isFixed}
                onChange={(e) => setIsFixed(e.target.checked)}
                aria-describedby="envelope-fixed-help"
              />
              Dépense fixe
            </label>
            <span
              id="envelope-fixed-help"
              style={{ fontSize: 12, color: 'var(--text-secondary)' }}
            >
              Loyer, abonnements, assurances… Son budget est déduit des revenus avant le calcul du « Budget libre » et du « Marge restante ».
            </span>
          </div>
        )}

        {/* Actions */}
        <div className="form-actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onClose}
          >
            Annuler
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={!canSubmit}
          >
            {isEdit ? 'Enregistrer' : 'Ajouter'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
