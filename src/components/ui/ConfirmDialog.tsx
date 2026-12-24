import { useEffect, useRef } from 'react'

interface ConfirmDialogProps {
  /** Titre affiché en gras dans le dialogue */
  title: string
  /** Message descriptif sous le titre */
  message?: string
  /** Libellé du bouton d'annulation (défaut : « Annuler ») */
  cancelLabel?: string
  /** Libellé du bouton de confirmation (défaut : « Confirmer ») */
  confirmLabel?: string
  /** Appelé quand l'utilisateur confirme */
  onConfirm: () => void
  /** Appelé quand l'utilisateur annule ou ferme le dialogue */
  onCancel: () => void
}

/**
 * Dialogue de confirmation modale.
 * Ferme sur clic en dehors ou touche Échap.
 * Utilisé pour toutes les suppressions et pour confirmer un import (exigences 2.5, 3.6, 5.6, 8.6, 19.5).
 */
export function ConfirmDialog({
  title,
  message,
  cancelLabel = 'Annuler',
  confirmLabel = 'Confirmer',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const confirmBtnRef = useRef<HTMLButtonElement>(null)

  /* Focus le bouton Confirmer à l'ouverture */
  useEffect(() => {
    confirmBtnRef.current?.focus()
  }, [])

  /* Fermeture sur Échap */
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onCancel])

  return (
    /* Backdrop – clic extérieur annule */
    <div
      className="dialog-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby={message ? 'confirm-dialog-message' : undefined}
        className="dialog"
      >
        <p id="confirm-dialog-title" className="dialog__title">
          {title}
        </p>
        {message && (
          <p id="confirm-dialog-message" className="dialog__message">
            {message}
          </p>
        )}
        <div className="dialog__actions">
          <button
            type="button"
            className="dialog__btn dialog__btn--cancel"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            className="dialog__btn dialog__btn--confirm"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
