/* eslint-disable react-refresh/only-export-components */
/**
 * Affiche un montant en centimes au format monétaire français (€).
 * Passe en rouge si la valeur est négative (exigence 9.6).
 */

type Cents = number

/** Formate un montant en centimes vers la représentation euro française. */
export function formatEuro(cents: Cents): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

interface MoneyProps {
  /** Montant en centimes */
  value: Cents
  /** Classe CSS supplémentaire */
  className?: string
  /** Affiche la valeur avec la classe kpi-value (grandes polices chiffres clés) */
  kpi?: boolean
}

export function Money({ value, className = '', kpi = false }: MoneyProps) {
  const isNegative = value < 0
  const classes = [
    kpi ? 'kpi-value' : '',
    isNegative ? 'money--negative' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span className={classes} data-testid="money">
      {formatEuro(value)}
    </span>
  )
}
