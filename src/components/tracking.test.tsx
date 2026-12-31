/**
 * Tests de composants : OverdraftSection et SavingsSection (graphiques de suivi).
 * Validates: Requirements 10.1, 10.3, 10.4, 10.6, 10.11, 10.13, 11.1, 11.4, 12.2
 */
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { AppProvider, useAppContext } from '../state/AppContext'
import { saveState } from '../state/persistence'
import { emptyState, type AppState, type Transaction, type YearGoals } from '../domain/types'
import { OverdraftSection } from './OverdraftSection'
import { SavingsSection } from './SavingsSection'
import { TrackingChart } from './TrackingChart'
import { formatEuro } from './ui/Money'
import type { TrackingPoint } from '../domain/window'

beforeAll(() => {
  // jsdom n'a pas de ResizeObserver ni de dimensions : on fournit une taille fixe à Recharts.
  class RO {
    private cb: ResizeObserverCallback
    constructor(cb: ResizeObserverCallback) {
      this.cb = cb
    }
    observe(target: Element) {
      this.cb(
        [{ target, contentRect: { width: 600, height: 180 } } as unknown as ResizeObserverEntry],
        this as unknown as ResizeObserver,
      )
    }
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = RO as unknown as typeof ResizeObserver
  Element.prototype.getBoundingClientRect = function () {
    return { width: 600, height: 180, top: 0, left: 0, right: 600, bottom: 180, x: 0, y: 0, toJSON() {} }
  }
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, value: 600 })
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, value: 180 })
})

beforeEach(() => {
  localStorage.clear()
})

function income(id: string, date: string, amount: number): Transaction {
  return { id, type: 'income', date, amount, label: id, createdAt: 1 }
}

function goals(patch: Partial<YearGoals>): YearGoals {
  return { overdraftTargets: {}, savingsReal: {}, ...patch }
}

function seed(patch: Partial<AppState>) {
  expect(saveState({ ...emptyState(), ...patch }).ok).toBe(true)
}

function renderApp(ui: React.ReactNode, today = '2025-06-15') {
  return render(<AppProvider clockFn={() => today}>{ui}</AppProvider>)
}

function MonthSwitcher() {
  const { setSelectedMonth } = useAppContext()
  return (
    <button type="button" onClick={() => setSelectedMonth('2025-05')}>
      goto-may
    </button>
  )
}

const columns = (container: HTMLElement) => container.querySelectorAll('.tracking-values__col')

describe.each([
  ['OverdraftSection', OverdraftSection],
  ['SavingsSection', SavingsSection],
])('%s : sélecteur de période', (_name, Section) => {
  it('affiche 6 mois par défaut et change de fenêtre avec 1 / 3 / 6 / 12 mois', async () => {
    const { container } = renderApp(<Section />)
    await waitFor(() => expect(columns(container)).toHaveLength(6))
    expect(screen.getByRole('tab', { name: '6 mois' })).toHaveAttribute('aria-selected', 'true')
    expect(columns(container)).toHaveLength(6)

    for (const n of [1, 3, 12, 6]) {
      fireEvent.click(screen.getByRole('tab', { name: `${n} mois` }))
      expect(screen.getByRole('tab', { name: `${n} mois` })).toHaveAttribute('aria-selected', 'true')
      expect(columns(container)).toHaveLength(n)
    }
  })

  it('le mois sélectionné est le dernier de la fenêtre et seul marqué comme sélectionné', async () => {
    const { container } = renderApp(<Section />)
    await waitFor(() => expect(columns(container)).toHaveLength(6))
    const cols = columns(container)
    const selected = container.querySelectorAll('.tracking-values__col--selected')
    expect(selected).toHaveLength(1)
    expect(cols[cols.length - 1]).toBe(selected[0])
    expect(within(selected[0] as HTMLElement).getByText('JUIN')).toBeInTheDocument()
  })
})

describe('OverdraftSection', () => {
  it('seul le mois sélectionné est modifiable (un unique champ, lié au mois courant)', () => {
    seed({ years: { '2025': goals({ overdraftTargets: { 6: -10000, 5: -20000 } }) } })
    renderApp(
      <>
        <MonthSwitcher />
        <OverdraftSection />
      </>,
    )
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    const field = screen.getByLabelText('Objectif de solde de fin de mois') as HTMLInputElement
    expect(field.value).toBe('-100,00')
    expect(screen.getByText('Objectif (Juin 2025)')).toBeInTheDocument()

    fireEvent.click(screen.getByText('goto-may'))
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect((screen.getByLabelText('Objectif de solde de fin de mois') as HTMLInputElement).value).toBe('-200,00')
    expect(screen.getByText('Objectif (Mai 2025)')).toBeInTheDocument()
  })

  it('colore la valeur réelle sous le graphique : atteint / manqué / neutre', () => {
    seed({
      transactions: [income('i1', '2025-04-01', 100000)],
      settings: { ...emptyState().settings, initialBalance: 5000, initialMonth: '2025-01' },
      years: { '2025': goals({ overdraftTargets: { 6: 200000, 5: -100000 } }) },
    })
    const { container } = renderApp(<OverdraftSection />)
    const values = Array.from(container.querySelectorAll<HTMLElement>('.tracking-values__value'))
    const colors = new Set(values.map((v) => v.style.color))
    for (const c of colors) {
      expect(['var(--color-met)', 'var(--color-missed)', 'var(--text-secondary)']).toContain(c)
    }
    // solde prévisionnel de juin : 1 050 €. Objectif 2 000 € → manqué
    const last = values[values.length - 1]
    expect(last.style.color).toBe('var(--color-missed)')
    // mai : objectif -1 000 € ≤ 1 050 € → atteint
    expect(values[values.length - 2].style.color).toBe('var(--color-met)')
  })
})

describe('SavingsSection', () => {
  it('seul le mois sélectionné est modifiable et change avec le mois', () => {
    seed({ years: { '2025': goals({ savingsReal: { 6: 15000, 5: 25000 } }) } })
    renderApp(
      <>
        <MonthSwitcher />
        <SavingsSection />
      </>,
    )
    const real = () => screen.getByLabelText(/^Épargne de /) as HTMLInputElement
    expect(screen.getAllByLabelText(/^Épargne de /)).toHaveLength(1)
    expect(real().getAttribute('aria-label')).toBe('Épargne de juin')
    expect(real().value).toBe('150')

    fireEvent.click(screen.getByText('goto-may'))
    expect(screen.getAllByLabelText(/^Épargne de /)).toHaveLength(1)
    expect(real().getAttribute('aria-label')).toBe('Épargne de mai')
    expect(real().value).toBe('250')
  })

  it("enregistre l'épargne saisie pour le mois sélectionné", async () => {
    renderApp(<SavingsSection />)
    const input = screen.getByLabelText('Épargne de juin')
    fireEvent.change(input, { target: { value: '120' } })
    fireEvent.blur(input)
    await waitFor(() => {
      const cols = document.querySelectorAll('.tracking-values__col')
      expect(cols[cols.length - 1].textContent).toContain(formatEuro(12000))
    })
  })

  it('colore les valeurs sous le graphique selon le statut', () => {
    seed({
      years: {
        '2025': goals({ savingsMonthly: 10000, savingsReal: { 6: 12000, 5: 5000 } }),
      },
    })
    const { container } = renderApp(<SavingsSection />)
    const values = Array.from(container.querySelectorAll<HTMLElement>('.tracking-values__value'))
    expect(values[values.length - 1].style.color).toBe('var(--color-met)')
    expect(values[values.length - 2].style.color).toBe('var(--color-missed)')
    // mois sans réel : tiret, couleur neutre
    expect(values[0].textContent).toBe('—')
    expect(values[0].style.color).toBe('var(--text-secondary)')
  })

  it('affiche « — » pour l\'objectif sans objectif défini', () => {
    renderApp(<SavingsSection />)
    expect(screen.getByText(/Votre objectif/).textContent).toContain('—')
  })
})

describe('TrackingChart : rendu SVG et barres de revenus', () => {
  const pts = (incomes: number[]): TrackingPoint[] =>
    incomes.map((previousIncome, i) => ({
      ym: `2025-0${i + 1}`,
      target: 1000,
      real: 500 + i * 100,
      status: 'missed',
      previousIncome,
    }))

  function renderChart(incomes: number[], selected: string) {
    return render(
      <div style={{ width: 600, height: 200 }}>
        <TrackingChart points={pts(incomes)} selected={selected} formatValue={formatEuro} />
      </div>,
    )
  }

  it('rend un graphique SVG', async () => {
    const { container } = renderChart([100, 200, 300], '2025-03')
    await waitFor(() => expect(container.querySelector('svg.recharts-surface')).not.toBeNull())
  })

  it('barre plus foncée pour le mois sélectionné, aucune barre pour un revenu nul', async () => {
    const { container } = renderChart([0, 200, 300], '2025-03')
    await waitFor(() => expect(container.querySelectorAll('.recharts-bar-rectangle').length).toBeGreaterThan(0))
    const fills = Array.from(container.querySelectorAll('.recharts-bar-rectangle path')).map((p) =>
      p.getAttribute('fill'),
    )
    // revenu nul (janvier) : pas de barre → 2 barres seulement
    expect(fills).toEqual(['var(--bar-income)', 'var(--bar-income-selected)'])
  })
})
