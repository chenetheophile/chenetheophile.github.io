import React, { useEffect } from 'react'

interface SheetProps {
  /** Visible ou non */
  open: boolean
  /** Titre affiché dans l'en-tête de la feuille */
  title: string
  /** Contenu de la feuille */
  children: React.ReactNode
  /** Appelé quand l'utilisateur ferme la feuille (croix ou clic sur l'overlay) */
  onClose: () => void
}

/**
 * Bottom sheet – feuille modale glissant depuis le bas de l'écran.
 * Exigences 7.1 (bouton d'ajout), 11.5 (SettingsSheet).
 */
export function Sheet({ open, title, children, onClose }: SheetProps) {
  /* Bloque le scroll de la page quand la feuille est ouverte */
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  /* Fermeture sur Échap */
  useEffect(() => {
    if (!open) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <>
      {/* Overlay semi-transparent */}
      <div
        className="overlay"
        role="presentation"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Feuille */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="sheet"
      >
        {/* Poignée décorative */}
        <div className="sheet__handle" aria-hidden="true" />

        {/* En-tête */}
        <div className="sheet__header">
          <h2 className="sheet__title">{title}</h2>
          <button
            type="button"
            className="sheet__close"
            aria-label="Fermer"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        {/* Contenu */}
        <div className="sheet__content">{children}</div>
      </div>
    </>
  )
}
