/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Transaction } from '../domain/types'
import { selectableEnvelopes } from '../domain/envelopes'
import { monthOf } from '../domain/month'
import { periodOf } from '../domain/period'
import { parseAmount, formatInput } from '../domain/money'
import { validateLabel } from '../domain/validation'
import { today } from '../state/clock'
import { useAppContext } from '../state/AppContext'
import { Sheet } from './ui/Sheet'

interface TransactionFormProps {
  /** Contrôle l'ouverture/fermeture de la feuille */
  open: boolean
  /** Appelé quand la feuille doit se fermer */
  onClose: () => void
  /**
   * Si fourni, le formulaire s'ouvre en mode modification
   * et pré-remplit les champs avec les valeurs de la transaction.
   * Requirements: 8.3, 8.4
   */
  transaction?: Transaction
}

/**
 * Formulaire de saisie / modification d'une transaction.
 * S'ouvre dans une Sheet (bottom sheet).
 *
 * Requirements: 7.1 à 7.8, 8.3, 8.4
 */
export function TransactionForm({ open, onClose, transaction }: TransactionFormProps) {
  const { state, dispatch, today: todayValue, periodIndex } = useAppContext()

  // ---- État du formulaire ---------------------------------------------------

  const isEdit = transaction !== undefined

  const [type, setType] = useState<'expense' | 'income'>(
    () => transaction?.type ?? 'expense',
  )
  const [date, setDate] = useState<string>(
    () => transaction?.date ?? todayValue,
  )
  const [amountInput, setAmountInput] = useState<string>(
    () => (transaction ? formatInput(transaction.amount) : ''),
  )
  const [label, setLabel] = useState<string>(
    () => transaction?.label ?? '',
  )
  const [envelopeId, setEnvelopeId] = useState<string | undefined>(
    () => transaction?.envelopeId,
  )
  const [isSalary, setIsSalary] = useState<boolean>(
    () => transaction?.isSalary === true,
  )

  // Pochettes sélectionnables au mois de la date saisie (recalculées si la date change)
  const selectable = useMemo(
    () => (/^\d{4}-\d{2}-\d{2}$/.test(date) ? selectableEnvelopes(state, periodOf(date, periodIndex)) : []),
    [state, date, periodIndex],
  )

  // Avertissement non bloquant : un autre salaire existe dans le même mois civil
  const secondSalary =
    type === 'income' &&
    isSalary &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    state.transactions.some(
      (t) =>
        t.id !== transaction?.id &&
        t.type === 'income' &&
        t.isSalary === true &&
        monthOf(t.date) === monthOf(date),
    )

  // ---- Erreurs de validation ------------------------------------------------

  const [amountError, setAmountError] = useState<string | null>(null)
  const [labelError, setLabelError] = useState<string | null>(null)
  const [envelopeError, setEnvelopeError] = useState<string | null>(null)

  // ---- Réinitialise le formulaire à chaque ouverture -----------------------

  const reset = useCallback(() => {
    setType(transaction?.type ?? 'expense')
    setDate(transaction?.date ?? today())
    setAmountInput(transaction ? formatInput(transaction.amount) : '')
    setLabel(transaction?.label ?? '')
    setEnvelopeId(transaction?.envelopeId)
    setIsSalary(transaction?.isSalary === true)
    setAmountError(null)
    setLabelError(null)
    setEnvelopeError(null)
  }, [transaction])

  useEffect(() => {
    if (open) reset()
  }, [open, reset])

  // ---- Validation à la volée -----------------------------------------------

  function handleAmountChange(value: string) {
    setAmountInput(value)
    if (value.trim() === '') {
      setAmountError(null)
      return
    }
    const result = parseAmount(value)
    setAmountError(result.ok ? null : result.error)
  }

  function handleLabelChange(value: string) {
    setLabel(value)
    setLabelError(validateLabel(value))
  }

  function handleTypeChange(newType: 'expense' | 'income') {
    setType(newType)
    if (newType === 'expense') setIsSalary(false)
    if (newType === 'income') {
      setEnvelopeId(undefined)
      setEnvelopeError(null)
    }
  }

  function handleEnvelopeSelect(id: string) {
    setEnvelopeId(id)
    setEnvelopeError(null)
  }

  // ---- Soumission -----------------------------------------------------------

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    // Validate all fields
    const amountResult = parseAmount(amountInput)
    const labelErr = validateLabel(label)

    let valid = true

    if (!amountResult.ok) {
      setAmountError(amountResult.error)
      valid = false
    }
    if (labelErr !== null) {
      setLabelError(labelErr)
      valid = false
    }
    if (type === 'expense') {
      if (envelopeId === undefined) {
        setEnvelopeError('Veuillez choisir une pochette.')
        valid = false
      } else if (!selectable.some((env) => env.id === envelopeId)) {
        setEnvelopeError("Cette pochette n'existe pas à cette date")
        valid = false
      }
    }

    if (!valid) return

    // Dispatch action
    const txPayload = {
      type,
      date,
      amount: (amountResult as { ok: true; value: number }).value,
      label: label.trim(),
      envelopeId: type === 'expense' ? envelopeId : undefined,
      ...(type === 'income' && isSalary ? { isSalary: true as const } : {}),
    }

    if (isEdit) {
      dispatch({ type: 'tx/update', id: transaction!.id, tx: txPayload })
    } else {
      dispatch({ type: 'tx/add', tx: txPayload })
    }

    onClose()
  }

  // ---- Rendu ---------------------------------------------------------------

  const title = isEdit ? 'Modifier la transaction' : 'Nouvelle transaction'

  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>

        {/* Type */}
        <div className="field">
          <label className="field__label">Type</label>
          <div className="tx-type-selector">
            <button
              type="button"
              className={`tx-type-btn${type === 'expense' ? ' tx-type-btn--active' : ''}`}
              onClick={() => handleTypeChange('expense')}
            >
              Dépense
            </button>
            <button
              type="button"
              className={`tx-type-btn${type === 'income' ? ' tx-type-btn--active' : ''}`}
              onClick={() => handleTypeChange('income')}
            >
              Revenu
            </button>
          </div>
        </div>

        {/* Date */}
        <div className="field">
          <label htmlFor="tx-date" className="field__label">
            Date
          </label>
          <input
            id="tx-date"
            type="date"
            className="field__input"
            value={date}
            onChange={(e) => {
              setDate(e.target.value)
              setEnvelopeError(null)
            }}
            required
          />
        </div>

        {/* Montant */}
        <div className="field">
          <label htmlFor="tx-amount" className="field__label">
            Montant
          </label>
          <input
            id="tx-amount"
            type="text"
            inputMode="decimal"
            className={`field__input${amountError ? ' field__input--error' : ''}`}
            value={amountInput}
            onChange={(e) => handleAmountChange(e.target.value)}
            placeholder="0,00"
            autoComplete="off"
          />
          {amountError && (
            <span className="field__error" role="alert">
              {amountError}
            </span>
          )}
        </div>

        {/* Intitulé */}
        <div className="field">
          <label htmlFor="tx-label" className="field__label">
            Intitulé
          </label>
          <input
            id="tx-label"
            type="text"
            className={`field__input${labelError ? ' field__input--error' : ''}`}
            value={label}
            onChange={(e) => handleLabelChange(e.target.value)}
            placeholder="Description"
            maxLength={80}
          />
          {labelError && (
            <span className="field__error" role="alert">
              {labelError}
            </span>
          )}
        </div>

        {/* Salaire — Revenu uniquement (exigences 17.1 à 17.4) */}
        {type === 'income' && (
          <div className="field">
            <label className="field__checkbox" htmlFor="tx-salary">
              <input
                id="tx-salary"
                type="checkbox"
                checked={isSalary}
                onChange={(e) => setIsSalary(e.target.checked)}
              />{' '}
              Salaire
            </label>
            {secondSalary && (
              <span className="field__warning" role="status">
                Un autre salaire existe déjà ce mois civil : un seul salaire par mois civil est retenu (le plus ancien).
              </span>
            )}
          </div>
        )}

        {/* Pochettes — masquées pour les revenus (exigence 7.8) */}
        {type === 'expense' && (
          <div className="field">
            <label className="field__label">Pochette</label>
            <div className="envelope-chips" role="group" aria-label="Choisir une pochette">
              {selectable.length === 0 ? (
                <span className="text-secondary" style={{ fontSize: 14 }}>
                  Aucune pochette disponible
                </span>
              ) : (
                selectable.map((envelope) => (
                  <button
                    key={envelope.id}
                    type="button"
                    className={`envelope-chip${envelopeId === envelope.id ? ' envelope-chip--selected' : ''}`}
                    onClick={() => handleEnvelopeSelect(envelope.id)}
                  >
                    {envelope.name}
                  </button>
                ))
              )}
            </div>
            {envelopeError && (
              <span className="field__error" role="alert">
                {envelopeError}
              </span>
            )}
          </div>
        )}

        {/* Bouton d'enregistrement */}
        <button
          type="submit"
          className="btn-primary"
          style={{ width: '100%', marginTop: 8 }}
        >
          {isEdit ? 'Enregistrer les modifications' : 'Ajouter'}
        </button>
      </form>
    </Sheet>
  )
}
