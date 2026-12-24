/**
 * RecurringList – liste des charges fixes et revenus récurrents.
 *
 * Deux onglets : Charges et Revenus.
 * Chaque ligne affiche : case à cocher (Prélevée / Perçue), intitulé,
 * date effective, montant, boutons modifier ✏ et supprimer 🗑.
 * Triés par date effective croissante (fourni par useActiveRecurring).
 *
 * Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.3, 4.4, 4.5
 */

import { useState } from 'react'
import { Card } from './ui/Card'
import { ConfirmDialog } from './ui/ConfirmDialog'
import { Money } from './ui/Money'
import { RecurringForm } from './RecurringForm'
import { useAppContext, useActiveRecurring } from '../state/AppContext'
import type { RecurringItem } from '../domain/types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Formate une date ISO 'YYYY-MM-DD' en 'JJ/MM' pour l'affichage. */
function formatDayMonth(isoDate: string): string {
  const [, m, d] = isoDate.split('-')
  return `${d}/${m}`
}

// ---------------------------------------------------------------------------
// RecurringRow
// ---------------------------------------------------------------------------

interface RecurringRowProps {
  id: string
  label: string
  effectiveDate: string
  amount: number
  checked: boolean
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
  kind: 'charge' | 'income'
}

function RecurringRow({
  label,
  effectiveDate,
  amount,
  checked,
  onToggle,
  onEdit,
  onDelete,
  kind,
}: RecurringRowProps) {
  const checkboxLabel = kind === 'charge' ? 'Prélevée' : 'Perçue'

  return (
    <li className="recurring-row">
      {/* Case à cocher */}
      <label className="recurring-row__check-label" title={checkboxLabel}>
        <input
          type="checkbox"
          className="recurring-row__checkbox"
          checked={checked}
          onChange={onToggle}
          aria-label={`${checkboxLabel} : ${label}`}
        />
      </label>

      {/* Corps de la ligne */}
      <div className="recurring-row__body">
        <span className={`recurring-row__label${checked ? ' recurring-row__label--checked' : ''}`}>
          {label}
        </span>
        <span className="recurring-row__meta">
          {formatDayMonth(effectiveDate)}
        </span>
      </div>

      {/* Montant */}
      <Money value={amount} className="recurring-row__amount" />

      {/* Actions */}
      <div className="recurring-row__actions">
        <button
          type="button"
          className="icon-btn"
          aria-label={`Modifier ${label}`}
          onClick={onEdit}
        >
          ✏
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--danger"
          aria-label={`Supprimer ${label}`}
          onClick={onDelete}
        >
          🗑
        </button>
      </div>
    </li>
  )
}

// ---------------------------------------------------------------------------
// RecurringPanel (un onglet)
// ---------------------------------------------------------------------------

interface RecurringPanelProps {
  kind: 'charge' | 'income'
}

function RecurringPanel({ kind }: RecurringPanelProps) {
  const { dispatch, selectedMonth } = useAppContext()
  const items = useActiveRecurring(kind)

  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [editingItem, setEditingItem] = useState<RecurringItem | undefined>(undefined)
  const [formOpen, setFormOpen] = useState(false)

  function handleToggle(id: string) {
    dispatch({ type: 'recurring/toggleChecked', id, ym: selectedMonth })
  }

  function handleEdit(item: RecurringItem) {
    setEditingItem(item)
    setFormOpen(true)
  }

  function handleDeleteConfirm() {
    if (deletingId) {
      dispatch({ type: 'recurring/remove', id: deletingId })
      setDeletingId(null)
    }
  }

  const emptyLabel =
    kind === 'charge'
      ? 'Aucune charge fixe ce mois-ci.'
      : 'Aucun revenu récurrent ce mois-ci.'

  return (
    <>
      {items.length === 0 ? (
        <p className="recurring-list__empty text-secondary">{emptyLabel}</p>
      ) : (
        <ul className="recurring-list__items">
          {items.map(({ item, amount, effectiveDate, checked }) => (
            <RecurringRow
              key={item.id}
              id={item.id}
              label={item.label}
              effectiveDate={effectiveDate}
              amount={amount}
              checked={checked}
              kind={kind}
              onToggle={() => handleToggle(item.id)}
              onEdit={() => handleEdit(item)}
              onDelete={() => setDeletingId(item.id)}
            />
          ))}
        </ul>
      )}

      {/* Bouton Ajouter */}
      <button
        type="button"
        className="btn btn--add"
        onClick={() => {
          setEditingItem(undefined)
          setFormOpen(true)
        }}
      >
        + Ajouter
      </button>

      {/* Formulaire de création / modification */}
      <RecurringForm
        open={formOpen}
        kind={kind}
        selectedMonth={selectedMonth}
        editing={editingItem}
        onClose={() => {
          setFormOpen(false)
          setEditingItem(undefined)
        }}
      />

      {/* Dialogue de confirmation de suppression */}
      {deletingId !== null && (
        <ConfirmDialog
          title={kind === 'charge' ? 'Supprimer la charge ?' : 'Supprimer le revenu ?'}
          message={
            kind === 'charge'
              ? 'Cette charge fixe sera retirée de tous les mois.'
              : 'Ce revenu récurrent sera retiré de tous les mois.'
          }
          confirmLabel="Supprimer"
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeletingId(null)}
        />
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// RecurringList
// ---------------------------------------------------------------------------

type TabKind = 'charge' | 'income'

export function RecurringList() {
  const [activeTab, setActiveTab] = useState<TabKind>('charge')

  return (
    <Card className="recurring-list">
      {/* Titre de section */}
      <div className="recurring-list__header">
        <h2 className="recurring-list__title">Charges &amp; Revenus</h2>
      </div>

      {/* Onglets */}
      <div className="recurring-list__tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'charge'}
          className={`recurring-tab${activeTab === 'charge' ? ' recurring-tab--active' : ''}`}
          onClick={() => setActiveTab('charge')}
        >
          Charges
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'income'}
          className={`recurring-tab${activeTab === 'income' ? ' recurring-tab--active' : ''}`}
          onClick={() => setActiveTab('income')}
        >
          Revenus
        </button>
      </div>

      {/* Contenu de l'onglet actif */}
      <div role="tabpanel">
        <RecurringPanel kind={activeTab} />
      </div>
    </Card>
  )
}
