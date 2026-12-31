/**
 * History – historique des transactions du mois sélectionné.
 *
 * - Transactions triées selon l'Ordre_Historique des Paramètres
 *   (depuis useMonthTransactions, qui respecte settings.historyOrder).
 * - Affichage groupé par date.
 * - Pour chaque transaction : date formatée, intitulé, pochette (si dépense),
 *   montant avec signe et couleur distincts selon le type.
 * - Bouton ✏ → ouvre TransactionForm en mode modification.
 * - Bouton 🗑 → ConfirmDialog puis dispatch tx/remove.
 * - État vide si aucune transaction dans le mois.
 *
 * Requirements: 8.1, 8.2, 8.3, 8.6, 8.7, 18.7
 */

import { useState } from 'react'
import { useAppContext, useMonthTransactions } from '../state/AppContext'
import type { Transaction } from '../domain/types'
import { Card } from './ui/Card'
import { ConfirmDialog } from './ui/ConfirmDialog'
import { TransactionForm } from './TransactionForm'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Formate une IsoDate en libellé court : « 23 déc. », « 1 janv. », etc.
 */
function formatShortDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)))
}

/**
 * Regroupe les transactions par date (clé IsoDate).
 * L'ordre des groupes et des entrées à l'intérieur est déjà fixé par
 * monthTransactions (tri par date puis createdAt selon l'Ordre_Historique).
 * On se contente ici de déduire les groupes dans l'ordre d'apparition.
 */
function groupByDate(txs: Transaction[]): Array<{ date: string; transactions: Transaction[] }> {
  const groups: Array<{ date: string; transactions: Transaction[] }> = []
  for (const tx of txs) {
    const last = groups[groups.length - 1]
    if (last && last.date === tx.date) {
      last.transactions.push(tx)
    } else {
      groups.push({ date: tx.date, transactions: [tx] })
    }
  }
  return groups
}

// ---------------------------------------------------------------------------
// Sub-component: a single transaction row
// ---------------------------------------------------------------------------

interface TxRowProps {
  tx: Transaction
  envelopeName: string | undefined
  retained: boolean
  onEdit: (tx: Transaction) => void
  onDeleteRequest: (tx: Transaction) => void
}

function TxRow({ tx, envelopeName, retained, onEdit, onDeleteRequest }: TxRowProps) {
  const isIncome = tx.type === 'income'

  const amountClass = isIncome ? 'text-positive' : ''
  const amountPrefix = isIncome ? '+' : '−'

  const euros = Math.abs(tx.amount) / 100
  const formatted = new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(euros)
  const displayAmount = `${amountPrefix}\u202F${formatted}`

  return (
    <div className="history-row">
      <div className="history-row__info">
        <span className="history-row__label">{tx.label}</span>
        {tx.type === 'income' && tx.isSalary === true && (
          <span className="pill pill--salary">Salaire</span>
        )}
        {tx.type === 'income' && tx.isSalary === true && !retained && (
          <span className="pill pill--muted">non retenu</span>
        )}
        {envelopeName && (
          <span className="history-row__envelope text-secondary">{envelopeName}</span>
        )}
      </div>
      <span className={`history-row__amount${amountClass ? ` ${amountClass}` : ''}`}>
        {displayAmount}
      </span>
      <div className="history-row__actions">
        <button
          type="button"
          className="icon-btn"
          aria-label={`Modifier « ${tx.label} »`}
          onClick={() => onEdit(tx)}
        >
          ✏
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--danger"
          aria-label={`Supprimer « ${tx.label} »`}
          onClick={() => onDeleteRequest(tx)}
        >
          🗑
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function History() {
  const { state, dispatch, periodIndex } = useAppContext()
  const transactions = useMonthTransactions()

  const [editTarget, setEditTarget] = useState<Transaction | undefined>(undefined)
  const [deleteTarget, setDeleteTarget] = useState<Transaction | undefined>(undefined)

  // Build a lookup map from envelopeId → name
  const envelopeNames = new Map(state.envelopes.map((e) => [e.id, e.name]))

  // State vide (exigence 8.7)
  if (transactions.length === 0) {
    return (
      <section className="history" aria-label="Historique des transactions">
        <Card className="history__card">
          <h2 className="history__title">Historique</h2>
          <p className="history__empty text-secondary">
            Aucune transaction sur cette période. Ajoutez votre première dépense&nbsp;!
          </p>
        </Card>
      </section>
    )
  }

  const groups = groupByDate(transactions)

  function handleEdit(tx: Transaction) {
    setEditTarget(tx)
  }

  function handleDeleteRequest(tx: Transaction) {
    setDeleteTarget(tx)
  }

  function handleDeleteConfirm() {
    if (deleteTarget) {
      dispatch({ type: 'tx/remove', id: deleteTarget.id })
    }
    setDeleteTarget(undefined)
  }

  function handleDeleteCancel() {
    setDeleteTarget(undefined)
  }

  function handleEditClose() {
    setEditTarget(undefined)
  }

  return (
    <section className="history" aria-label="Historique des transactions">
      <Card className="history__card">
        <h2 className="history__title">Historique</h2>

        <div className="history__groups">
          {groups.map((group) => (
            <div key={group.date} className="history__group">
              {/* En-tête du groupe : date formatée (ex: « 23 déc. ») */}
              <div className="history__date-header">
                <span className="history__date-label">{formatShortDate(group.date)}</span>
              </div>

              {/* Lignes du groupe */}
              {group.transactions.map((tx) => (
                <TxRow
                  key={tx.id}
                  tx={tx}
                  envelopeName={
                    tx.envelopeId ? envelopeNames.get(tx.envelopeId) : undefined
                  }
                  retained={periodIndex.retainedIds.has(tx.id)}
                  onEdit={handleEdit}
                  onDeleteRequest={handleDeleteRequest}
                />
              ))}
            </div>
          ))}
        </div>
      </Card>

      {/* Formulaire de modification (exigence 8.3) */}
      <TransactionForm
        open={editTarget !== undefined}
        onClose={handleEditClose}
        transaction={editTarget}
      />

      {/* Dialogue de confirmation de suppression (exigence 8.6) */}
      {deleteTarget && (
        <ConfirmDialog
          title="Supprimer la transaction ?"
          message={`« ${deleteTarget.label} » sera supprimée définitivement.`}
          confirmLabel="Supprimer"
          onConfirm={handleDeleteConfirm}
          onCancel={handleDeleteCancel}
        />
      )}
    </section>
  )
}
