/**
 * Tests de composants et d'intégration du salaire et des périodes budgétaires.
 * Validates: Requirements 1.1, 1.6, 17.1, 17.2, 17.3, 17.4, 17.8, 17.11, 17.12, 17.13, 17.14, 17.15
 */
import { render, screen, fireEvent, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from './../App'
import { AppProvider } from '../state/AppContext'
import { saveState } from '../state/persistence'
import { buildExport, parseImport } from '../state/exportImport'
import { emptyState, type AppState, type Envelope, type Transaction } from '../domain/types'
import { formatEuro } from './ui/Money'
import { TransactionForm } from './TransactionForm'

function env(id: string, name: string, startMonth: string, amount: number): Envelope {
  return { id, name, startMonth, versions: [{ from: startMonth, amount }] }
}

function expense(id: string, date: string, amount: number): Transaction {
  return { id, type: 'expense', date, amount, label: id, envelopeId: 'courses', createdAt: 1 }
}

function salary(id: string, date: string, amount: number, createdAt = 1): Transaction {
  return { id, type: 'income', date, amount, label: id, isSalary: true, createdAt }
}

function seed(patch: Partial<AppState>) {
  const result = saveState({ ...emptyState(), ...patch })
  expect(result.ok).toBe(true)
}

function norm(s: string): string {
  return s.replace(/[\u00a0\u202f]/g, ' ')
}

function kpi(label: string): string {
  const card = screen.getByText(label).closest('.kpi-card')
  expect(card).not.toBeNull()
  return norm(card!.textContent ?? '')
}

function hasAmount(text: string, cents: number): boolean {
  return text.includes(norm(formatEuro(cents)))
}

function range(): string {
  return norm(document.querySelector('.period-selector__range')!.textContent ?? '')
}

const baseEnvelopes = [env('courses', 'Courses', '2025-01', 50000)]

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2025, 0, 15, 12, 0, 0)) // 15 janvier 2025
})

afterEach(() => {
  vi.useRealTimers()
})

describe('TransactionForm – case « Salaire »', () => {
  function renderForm(transaction?: Transaction) {
    return render(
      <AppProvider clockFn={() => '2025-01-15'}>
        <TransactionForm open onClose={() => {}} transaction={transaction} />
      </AppProvider>,
    )
  }

  it('est visible pour un Revenu, décochée par défaut, et masquée pour une Dépense', async () => {
    seed({ envelopes: baseEnvelopes })
    const user = userEvent.setup()
    renderForm()

    // Dépense par défaut : pas de case
    expect(screen.queryByLabelText('Salaire')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Revenu' }))
    const box = screen.getByLabelText('Salaire') as HTMLInputElement
    expect(box.checked).toBe(false)

    await user.click(box)
    expect(box.checked).toBe(true)

    // Retour à Dépense : la case disparaît
    await user.click(screen.getByRole('button', { name: 'Dépense' }))
    expect(screen.queryByLabelText('Salaire')).not.toBeInTheDocument()
  })

  it('est pré-remplie en modification d\'un salaire', () => {
    const tx = salary('paie', '2025-01-25', 200000)
    seed({ envelopes: baseEnvelopes, transactions: [tx] })
    renderForm(tx)
    expect((screen.getByLabelText('Salaire') as HTMLInputElement).checked).toBe(true)
  })

  it('est décochée en modification d\'un revenu non marqué', () => {
    const tx: Transaction = {
      id: 'prime', type: 'income', date: '2025-01-20', amount: 1000, label: 'prime', createdAt: 1,
    }
    seed({ envelopes: baseEnvelopes, transactions: [tx] })
    renderForm(tx)
    expect((screen.getByLabelText('Salaire') as HTMLInputElement).checked).toBe(false)
  })

  it('affiche un avertissement quand un autre salaire existe dans le même mois civil', async () => {
    seed({ envelopes: baseEnvelopes, transactions: [salary('paie', '2025-01-25', 200000)] })
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByRole('button', { name: 'Revenu' }))
    await user.click(screen.getByLabelText('Salaire'))
    // Date par défaut : 15 janvier, même mois civil que la paie existante
    const warning = document.querySelector('.field__warning')
    expect(warning).not.toBeNull()

    // Autre mois civil : pas d'avertissement
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2025-02-25' } })
    expect(document.querySelector('.field__warning')).toBeNull()
  })
})

describe('App – salaire et périodes', () => {
  async function addSalary(user: ReturnType<typeof userEvent.setup>, date: string) {
    await user.click(screen.getByRole('button', { name: 'Ajouter une transaction' }))
    const dialog = screen.getByRole('dialog', { name: 'Nouvelle transaction' })
    await user.click(within(dialog).getByRole('button', { name: 'Revenu' }))
    fireEvent.change(within(dialog).getByLabelText('Date'), { target: { value: date } })
    await user.type(within(dialog).getByLabelText('Montant'), '2000')
    await user.type(within(dialog).getByLabelText('Intitulé'), 'Paie')
    await user.click(within(dialog).getByLabelText('Salaire'))
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }))
  }

  async function toggleSalaryOf(user: ReturnType<typeof userEvent.setup>, label: string) {
    await user.click(screen.getByRole('button', { name: `Modifier « ${label} »` }))
    const dialog = screen.getByRole('dialog', { name: 'Modifier la transaction' })
    await user.click(within(dialog).getByLabelText('Salaire'))
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer les modifications' }))
  }

  it('le salaire du 25 janvier déplace les dépenses du 25 au 31 janvier vers février, sans rechargement', async () => {
    seed({
      envelopes: baseEnvelopes,
      transactions: [expense('e1', '2025-01-10', 1000), expense('e2', '2025-01-27', 3000)],
    })
    const user = userEvent.setup()
    render(<App />)

    expect(hasAmount(kpi('Dépenses'), 4000)).toBe(true)
    expect(range()).toBe('du 1 janv. au 31 janv.')

    await addSalary(user, '2025-01-25')

    // Janvier se termine le 24 janvier
    expect(hasAmount(kpi('Dépenses'), 1000)).toBe(true)
    expect(range()).toBe('du 1 janv. au 24 janv.')
    const history = screen.getByRole('region', { name: 'Historique des transactions' })
    expect(within(history).queryByText('e2')).not.toBeInTheDocument()
    expect(within(history).getByText('Salaire')).toBeInTheDocument()

    // Février commence le 25 janvier et contient la dépense du 27
    await user.click(screen.getByRole('button', { name: 'Mois suivant' }))
    expect(range()).toBe('du 25 janv. au 28 févr.')
    expect(hasAmount(kpi('Dépenses'), 3000)).toBe(true)
    expect(
      within(screen.getByRole('region', { name: 'Historique des transactions' })).getByText('e2'),
    ).toBeInTheDocument()
  })

  it('marquer puis démarquer un salaire redécoupe les indicateurs sans rechargement', async () => {
    seed({
      envelopes: baseEnvelopes,
      transactions: [
        expense('e1', '2025-01-10', 1000),
        expense('e2', '2025-01-27', 3000),
        { id: 'paie', type: 'income', date: '2025-01-25', amount: 200000, label: 'Paie', createdAt: 2 },
      ],
    })
    const user = userEvent.setup()
    render(<App />)

    // Sans marque : période civile
    expect(hasAmount(kpi('Dépenses'), 4000)).toBe(true)

    await toggleSalaryOf(user, 'Paie') // marque
    expect(hasAmount(kpi('Dépenses'), 1000)).toBe(true)

    await toggleSalaryOf(user, 'Paie') // démarque
    expect(hasAmount(kpi('Dépenses'), 4000)).toBe(true)
    expect(range()).toBe('du 1 janv. au 31 janv.')
  })

  it('un deuxième salaire du mois civil affiche l\'avertissement puis la pastille « non retenu »', async () => {
    seed({
      envelopes: baseEnvelopes,
      transactions: [salary('paie1', '2025-01-25', 200000, 1)],
    })
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Ajouter une transaction' }))
    const dialog = screen.getByRole('dialog', { name: 'Nouvelle transaction' })
    await user.click(within(dialog).getByRole('button', { name: 'Revenu' }))
    fireEvent.change(within(dialog).getByLabelText('Date'), { target: { value: '2025-01-28' } })
    await user.type(within(dialog).getByLabelText('Montant'), '300')
    await user.type(within(dialog).getByLabelText('Intitulé'), 'Paie bis')
    await user.click(within(dialog).getByLabelText('Salaire'))
    expect(dialog.querySelector('.field__warning')).not.toBeNull()
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }))

    // Les périodes ne changent pas : janvier se termine toujours le 24
    expect(range()).toBe('du 1 janv. au 24 janv.')

    // Le second salaire est rattaché à février et marqué « non retenu »
    await user.click(screen.getByRole('button', { name: 'Mois suivant' }))
    const history = screen.getByRole('region', { name: 'Historique des transactions' })
    expect(within(history).getByText('Paie bis')).toBeInTheDocument()
    expect(within(history).getByText('non retenu')).toBeInTheDocument()
  })

  it('charge d\'anciennes données sans marque avec des périodes en mois civils', () => {
    seed({
      envelopes: baseEnvelopes,
      transactions: [
        expense('e1', '2025-01-31', 1000),
        expense('e2', '2025-02-01', 2000),
        { id: 'inc', type: 'income', date: '2025-01-25', amount: 150000, label: 'Virement', createdAt: 1 },
      ],
    })
    render(<App />)

    expect(range()).toBe('du 1 janv. au 31 janv.')
    expect(hasAmount(kpi('Dépenses'), 1000)).toBe(true)
    expect(document.querySelector('.pill--salary')).toBeNull()
  })
})

describe('Export / import', () => {
  it('conserve isSalary après export puis import', () => {
    const state: AppState = {
      ...emptyState(),
      envelopes: baseEnvelopes,
      transactions: [
        salary('paie', '2025-01-25', 200000),
        { id: 'prime', type: 'income', date: '2025-01-26', amount: 500, label: 'prime', createdAt: 2 },
        expense('e1', '2025-01-27', 1000),
      ],
    }
    const text = buildExport(state, new Date('2025-02-01T00:00:00Z'))
    const parsed = parseImport(text, '2025-02-01')
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.state.transactions).toEqual(state.transactions)
    const byId = new Map(parsed.state.transactions.map((t) => [t.id, t]))
    expect(byId.get('paie')?.isSalary).toBe(true)
    expect(byId.get('prime')?.isSalary).toBeUndefined()
  })
})
