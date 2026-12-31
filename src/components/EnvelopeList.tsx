/**
 * EnvelopeList – liste des pochettes du mois sélectionné.
 *
 * - Utilise useEnvelopes() pour obtenir les pochettes du mois.
 * - Applique les variables CSS des couleurs de statut depuis settings.colors
 *   (--status-ok, --status-warn, --status-over).
 * - Bouton « + Ajouter une pochette » ouvre EnvelopeForm en mode création.
 * - Chaque carte propose modifier ✏ et supprimer 🗑 (sauf Pochette_Non_Classée).
 *
 * Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 6.1–6.7, 18.7
 */

import { useEffect, useRef, useState } from 'react'
import { useAppContext, useEnvelopes, useSummary } from '../state/AppContext'
import { partitionEnvelopes } from '../domain/envelopes'
import { Money } from './ui/Money'
import { EnvelopeCard } from './EnvelopeCard'
import { EnvelopeForm } from './EnvelopeForm'
import type { Envelope } from '../domain/types'

export function EnvelopeList() {
  const { state, dispatch, selectedMonth } = useAppContext()
  const envelopes = useEnvelopes()
  const summary = useSummary()

  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Envelope | undefined>(undefined)

  // Synchronise les variables CSS de couleur de statut avec les Paramètres (18.7)
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const { ok, warn, over } = state.settings.colors
    // We update on :root so the variables are globally visible
    document.documentElement.style.setProperty('--status-ok', ok)
    document.documentElement.style.setProperty('--status-warn', warn)
    document.documentElement.style.setProperty('--status-over', over)
  }, [state.settings.colors])

  function openCreate() {
    setEditTarget(undefined)
    setFormOpen(true)
  }

  function openEdit(envelope: Envelope) {
    setEditTarget(envelope)
    setFormOpen(true)
  }

  function handleClose() {
    setFormOpen(false)
    setEditTarget(undefined)
  }

  function handleDelete(id: string) {
    dispatch({ type: 'envelope/remove', id, from: selectedMonth })
  }

  const { fixed, others } = partitionEnvelopes(envelopes)

  function renderCard({ envelope, metrics }: (typeof envelopes)[number]) {
    return (
      <EnvelopeCard
        key={envelope.id}
        envelope={envelope}
        metrics={metrics}
        onEdit={openEdit}
        onDelete={handleDelete}
      />
    )
  }

  return (
    <section ref={rootRef} className="envelope-list" aria-label="Pochettes budgétaires">
      <div className="envelope-list__header">
        <h2 className="envelope-list__title">Pochettes</h2>
        <button
          type="button"
          className="btn btn--add"
          onClick={openCreate}
          aria-label="Ajouter une pochette"
        >
          + Ajouter une pochette
        </button>
      </div>

      {envelopes.length === 0 ? (
        <p className="envelope-list__empty text-secondary">
          Aucune pochette pour ce mois. Ajoutez-en une pour suivre vos dépenses.
        </p>
      ) : summary.hasFixed ? (
        <>
          <div className="envelope-list__group-header">
            <h3 className="envelope-list__group-title">Charges fixes</h3>
            <Money value={summary.fixedBudget} className="envelope-list__group-total" />
          </div>
          <div className="envelope-list__cards">{fixed.map(renderCard)}</div>
          <div className="envelope-list__group-header">
            <h3 className="envelope-list__group-title">Autres pochettes</h3>
          </div>
          <div className="envelope-list__cards">{others.map(renderCard)}</div>
        </>
      ) : (
        <div className="envelope-list__cards">{envelopes.map(renderCard)}</div>
      )}

      <EnvelopeForm
        open={formOpen}
        onClose={handleClose}
        envelope={editTarget}
      />
    </section>
  )
}
