export type PeriodValue = 1 | 3 | 6 | 12

const OPTIONS: PeriodValue[] = [1, 3, 6, 12]

interface PeriodTabsProps {
  value: PeriodValue
  onChange: (value: PeriodValue) => void
}

export function PeriodTabs({ value, onChange }: PeriodTabsProps) {
  return (
    <div className="period-tabs" role="tablist" aria-label="Nombre de mois affichés">
      {OPTIONS.map((n) => (
        <button
          key={n}
          type="button"
          role="tab"
          aria-selected={value === n}
          className={`period-tab${value === n ? ' period-tab--active' : ''}`}
          onClick={() => onChange(n)}
        >
          {n} mois
        </button>
      ))}
    </div>
  )
}
