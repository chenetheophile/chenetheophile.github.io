/**
 * Bandeau d'erreur persistant affiché en haut de page.
 * Exigences 16.3, 16.4 : informe l'utilisateur des erreurs de stockage
 * sans bloquer l'utilisation de l'application.
 */

interface ErrorBannerProps {
  /** Message d'erreur à afficher */
  message: string
  /** Appelé si l'utilisateur ferme le bandeau manuellement (optionnel) */
  onDismiss?: () => void
}

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  return (
    <div className="error-banner" role="alert" aria-live="assertive">
      {/* Icône d'avertissement */}
      <span aria-hidden="true">⚠️</span>

      <span>{message}</span>

      {onDismiss && (
        <button
          type="button"
          className="error-banner__close"
          aria-label="Fermer le message d'erreur"
          onClick={onDismiss}
        >
          ✕
        </button>
      )}
    </div>
  )
}
