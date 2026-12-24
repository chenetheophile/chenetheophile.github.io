/**
 * Tests de composants : pochettes, formulaire de transaction, indicateurs, Paramètres.
 * Validates: Requirements 2.6, 2.9, 3.3, 3.4, 4.4, 4.9, 7.6, 7.7, 15.7, 15.8
 */
import { render, screen, fireEvent, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { AppProvider, useAppContext } from '../state/AppContext'
import { saveState } from '../state/persistence'
import { emptyState, type AppState, type Envelope, type Transaction } from '../domain/types'
import { EnvelopeList } from './EnvelopeList'
import { TransactionForm } from './TransactionForm'
import { KpiCards } from './KpiCards'
import { SettingsSheet } from './SettingsSheet'

function env(id: string, name: string, startMonth: string, amount: number, endMonth?: string): Envelope {
  return { id, name, startMonth, endMonth, versions: [{ from: startMonth, amount }] }
}

function expense(id: string, envelopeId: string, date: string, amount: number): Transaction {
  return { id, type: 'expense', date, amount, label: id, envelopeId, createdAt: 1 }
}

function seed(patch: Partial<AppState>) {
  const result = saveState({ ...emptyState(), ...patch })
  expect(result.ok).toBe(true)
}

function renderApp(ui: React.ReactNode, today: string) {
  return render(<AppProvider clockFn={() => today}>{ui}</AppProvider>)
}

function MonthSwitcher() {
  const { setSelectedMonth, selectedMonth } = useAppContext()
  return (
    <div>
      <span data-testid="month">{selectedMonth}</span>
      <button type="button" onClick={() => setSelectedMonth('2025-02')}>
        goto-feb
      </button>
    </div>
  )
}

beforeEach(() => {
  localStorage.clear()
})

describe('EnvelopeCard (via EnvelopeList)', () => {
  it('colore le pourcentage selon le statut ok / warn / over', () => {
    seed({
      envelopes: [
        env('a', 'Alpha', '2025-01', 10000),
        env('b', 'Bravo', '2025-01', 10000),
        env('c', 'Charlie', '2025-01', 10000),
      ],
      transactions: [
        expense('t1', 'a', '2025-03-02', 5000),
        expense('t2', 'b', '2025-03-02', 8500),
        expense('t3', 'c', '2025-03-02', 10500),
      ],
    })
    renderApp(<EnvelopeList />, '2025-03-15')

    const rate = (text: string) => screen.getByText(text)
    expect(rate('50 %')).toHaveClass('envelope-card__rate--ok')
    expect(rate('85 %')).toHaveClass('envelope-card__rate--warn')
    expect(rate('105 %')).toHaveClass('envelope-card__rate--over')
  })

  it('supprimer en mars garde la pochette visible en février et la retire en mars', async () => {
    const user = userEvent.setup()
    seed({ envelopes: [env('a', 'Alpha', '2025-01', 10000)] })
    renderApp(
      <>
        <MonthSwitcher />
        <EnvelopeList />
      </>,
      '2025-03-15',
    )

    expect(screen.getByTestId('month')).toHaveTextContent('2025-03')
    expect(screen.getByText('Alpha')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Supprimer Alpha' }))
    await user.click(screen.getByRole('button', { name: 'Supprimer' }))
    expect(screen.queryByText('Alpha')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'goto-feb' }))
    expect(screen.getByTestId('month')).toHaveTextContent('2025-02')
    expect(screen.getByText('Alpha')).toBeInTheDocument()
  })
})

describe('TransactionForm', () => {
  it('filtre les pochettes proposées selon la date de la transaction', () => {
    seed({
      envelopes: [
        env('old', 'Ancienne', '2025-01', 5000, '2025-02'),
        env('new', 'Nouvelle', '2025-03', 5000),
      ],
    })
    renderApp(<TransactionForm open onClose={() => {}} />, '2025-03-10')

    const group = screen.getByRole('group', { name: 'Choisir une pochette' })
    expect(within(group).getByText('Nouvelle')).toBeInTheDocument()
    expect(within(group).queryByText('Ancienne')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2025-02-10' } })

    expect(within(group).getByText('Ancienne')).toBeInTheDocument()
    expect(within(group).queryByText('Nouvelle')).not.toBeInTheDocument()
  })
})

describe('KpiCards', () => {
  it('affiche « — » avant le Mois_Initial et propose de définir le solde sans paramètres', () => {
    seed({
      settings: { ...emptyState().settings, initialBalance: 100000, initialMonth: '2025-03' },
    })
    function Wrapper() {
      const { setSelectedMonth } = useAppContext()
      return (
        <>
          <button type="button" onClick={() => setSelectedMonth('2025-02')}>
            goto-feb
          </button>
          <KpiCards />
        </>
      )
    }
    renderApp(<Wrapper />, '2025-03-10')

    // Au Mois_Initial : un solde est affiché
    expect(screen.queryAllByLabelText('Non disponible')).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: 'goto-feb' }))
    expect(screen.getAllByLabelText('Non disponible')).toHaveLength(2)
  })

  it('propose « Définir le solde initial » quand aucun solde initial n\'est défini', () => {
    renderApp(<KpiCards onOpenSettings={() => {}} />, '2025-03-10')
    expect(screen.getAllByLabelText('Non disponible')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Définir le solde initial' })).toBeInTheDocument()
  })
})

describe('SettingsSheet – solde initial', () => {
  it('affiche une erreur pour un montant invalide', async () => {
    const user = userEvent.setup()
    renderApp(<SettingsSheet open onClose={() => {}} />, '2025-03-10')

    await user.type(screen.getByLabelText('Montant (€)'), 'abc')
    fireEvent.change(screen.getByLabelText('Mois'), { target: { value: '2025-03' } })
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(screen.getByText('Montant invalide.')).toBeInTheDocument()
  })

  it('affiche une erreur quand le solde est saisi sans le mois', async () => {
    const user = userEvent.setup()
    renderApp(<SettingsSheet open onClose={() => {}} />, '2025-03-10')

    await user.type(screen.getByLabelText('Montant (€)'), '1000')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(screen.getByText('Renseignez le solde et le mois')).toBeInTheDocument()
  })

  it('accepte un solde valide avec son mois', async () => {
    const user = userEvent.setup()
    renderApp(<SettingsSheet open onClose={() => {}} />, '2025-03-10')

    await user.type(screen.getByLabelText('Montant (€)'), '1000')
    fireEvent.change(screen.getByLabelText('Mois'), { target: { value: '2025-03' } })
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(screen.queryByText('Montant invalide.')).not.toBeInTheDocument()
    expect(screen.queryByText('Renseignez le solde et le mois')).not.toBeInTheDocument()
  })
})
