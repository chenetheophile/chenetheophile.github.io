/**
 * Barre de progression (0-100 %) colorée selon le statut d'une pochette.
 * La couleur est portée par les variables CSS --status-ok/warn/over.
 * Exigences 6.2, 6.3, 6.4, 6.5.
 */

export type EnvelopeStatus = 'ok' | 'warn' | 'over'

interface ProgressBarProps {
  /** Pourcentage rempli, entre 0 et 100 inclus */
  pct: number
  /** Statut déterminant la couleur */
  status: EnvelopeStatus
  /** Classe CSS supplémentaire sur le conteneur */
  className?: string
  /** Hauteur de la barre (px), 8 par défaut */
  height?: number
}

export function ProgressBar({
  pct,
  status,
  className = '',
  height = 8,
}: ProgressBarProps) {
  // On borne entre 0 et 100 pour l'affichage (barPct côté domaine l'est déjà,
  // mais on se protège contre une valeur mal formée).
  const clamped = Math.max(0, Math.min(100, pct))

  return (
    <div
      className={`progress-bar ${className}`.trim()}
      style={{ height }}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`progress-bar__fill progress-bar__fill--${status}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}
