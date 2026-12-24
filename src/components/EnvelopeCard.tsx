/**
 * EnvelopeCard – carte d'une pochette budgétaire avec ses indicateurs.
 *
 * Affiche : nom, budget prévu, montant dépensé, restant, écart,
 * barre de progression colorée selon le statut, et les boutons
 * modifier/supprimer (sauf pour la Pochette_Non_Classée).
 *
 * Requirements: 5.6, 5.7, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 18.7
 */

import { useState } from 'react'
import { Card } from './ui/Card'
import { Money } from './ui/Money'
import { ProgressBar } from './ui/ProgressBar'
import { ConfirmDialog } from './ui/ConfirmDialog'
import type { Envelope } from '../domain/types'
import type { EnvelopeMetrics } from '../domain/envelopes'

interface EnvelopeCardProps {
  envelope: Envelope
  metrics: EnvelopeMetrics
  onEdit: (envelope: Envelope) => void
  onDelete: (id: string) => void
}

export function EnvelopeCard({ envelope, metrics, onEdit, onDelete }: EnvelopeCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const isSystem = envelope.system === true

  function handleDeleteConfirm() {
    setConfirmOpen(false)
    onDelete(envelope.id)
  }

  return (
    <>
      <Card className="envelope-card">
        {/* Header: name + action buttons */}
        <div className="envelope-card__header">
          <span className="envelope-card__name">{envelope.name}</span>
          {!isSystem && (
            <div className="envelope-card__actions">
              <button
                type="button"
                className="icon-btn"
                aria-label={`Modifier ${envelope.name}`}
                onClick={() => onEdit(envelope)}
              >
                ✏
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--danger"
                aria-label={`Supprimer ${envelope.name}`}
                onClick={() => setConfirmOpen(true)}
              >
                🗑
              </button>
            </div>
          )}
        </div>

        {/* Progress bar */}
        <ProgressBar
          pct={metrics.barPct}
          status={metrics.status}
          className="envelope-card__bar"
          height={8}
        />

        {/* Stats grid */}
        <div className="envelope-card__stats">
          <div className="envelope-card__stat">
            <span className="envelope-card__stat-label">Budget</span>
            <Money value={metrics.budget} className="envelope-card__stat-value" />
          </div>
          <div className="envelope-card__stat">
            <span className="envelope-card__stat-label">Dépensé</span>
            <Money value={metrics.spent} className="envelope-card__stat-value" />
          </div>
          <div className="envelope-card__stat">
            <span className="envelope-card__stat-label">Restant</span>
            <Money value={metrics.remaining} className="envelope-card__stat-value" />
          </div>
          <div className="envelope-card__stat">
            <span className="envelope-card__stat-label">Écart</span>
            <Money value={metrics.gap} className="envelope-card__stat-value" />
          </div>
        </div>
      </Card>

      {confirmOpen && (
        <ConfirmDialog
          title="Supprimer la pochette ?"
          message={`Les dépenses de « ${envelope.name} » seront rattachées à « Non classé ».`}
          confirmLabel="Supprimer"
          onConfirm={handleDeleteConfirm}
          onCancel={() => setConfirmOpen(false)}
        />
      )}
    </>
  )
}
