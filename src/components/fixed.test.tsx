/**
 * Tests de composants et d'intégration des dépenses fixes.
 * Validates: Requirements 19.1, 19.2, 19.9, 19.12, 19.13, 19.14, 19.15, 19.16, 19.18, 19.19
 */
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../App'
import { AppProvider } from '../state/AppContext'
import { saveState } from '../state/persistence'
import { emptyState, type AppState, type Envelope, type Transaction } from '../domain/types'
import { formatEuro } from './ui/Money'
import { EnvelopeForm } from './EnvelopeForm'

function env(id: string, name: string, amount: number, isFixed?: true): Envelope {
  return {
    id,
    name,
    startMonth: '2024-12',
    versions: [{ from: '2024-12', amount }],
    ...(isFixed ? { isFixed } : {}),
  }
}

function income(amount: number): Transaction {
  return { id: 'rev', type: 'income', date: '2024-12-10', amount, label: 'Revenu', createdAt: 1 }
}

function expense(id: string, envelopeId: string, amount: number): Transaction {
  return { id, type: 'expense', date: '2025-01-05', amount, label: id, envelopeId, createdAt: 2 }
}

function seed(patch: Partial<AppState>) {
  expect(saveState({ ...emptyState(), ...patch }).ok).toBe(true)
}

function norm(s: string): string {
  return s.replace(/[\u00a0\u202f]/g, ' ')
}

function has(text: string, cents: number): boolean {
  return norm(text).includes(norm(formatEuro(cents)))
}

function kpiText(label: string): string {
  const card = screen.getByText(label).closest('.kpi-card')
  expect(card).not.toBeNull()
  return card!.textContent ?? ''
}

function overview() {
  return screen.queryByRole('region', { name: 'Vue du budget' })
}

async function legend() {
  const card = (await screen.findByRole('heading', { name: 'Répartition' }, { timeout: 5000 })).closest('.card') as HTMLElement
  return within(card)
}

// Revenus de décembre : 2000 €. Loyer fixe 800 €, Courses libre 500 €.
const fixedState: Partial<AppState> = {
  envelopes: [env('loyer', 'Loyer', 80000, true), env('courses', 'Courses', 50000)],
  transactions: [income(200000), expense('e1', 'courses', 10000)],
}

const freeState: Partial<AppState> = {
  envelopes: [env('loyer', 'Loyer', 80000), env('courses', 'Courses', 50000)],
  transactions: [income(200000), expense('e1', 'courses', 10000)],
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2025, 0, 15, 12, 0, 0))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('EnvelopeForm – case « Dépense fixe »', () => {
  function renderForm(envelope?: Envelope) {
    return render(
      <AppProvider clockFn={() => '2025-01-15'}>
        <EnvelopeForm open onClose={() => {}} envelope={envelope} />
      </AppProvider>,
    )
  }

  it('est présente et décochée à la création', () => {
    seed({})
    renderForm()
    const box = screen.getByLabelText('Dépense fixe') as HTMLInputElement
    expect(box.checked).toBe(false)
  })

  it('est pré-remplie avec le statut enregistré en modification', () => {
    const fixed = env('loyer', 'Loyer', 80000, true)
    const free = env('courses', 'Courses', 50000)
    seed({ envelopes: [fixed, free] })
    const { unmount } = renderForm(fixed)
    expect((screen.getByLabelText('Dépense fixe') as HTMLInputElement).checked).toBe(true)
    unmount()
    renderForm(free)
    expect((screen.getByLabelText('Dépense fixe') as HTMLInputElement).checked).toBe(false)
  })
})

describe('App – dépenses fixes', () => {
  it('sans pochette fixe : pas de carte « Vue du budget », liste plate, pas de mention', async () => {
    seed(freeState)
    render(<App />)
    expect(overview()).toBeNull()
    expect(screen.queryByText('Charges fixes')).not.toBeInTheDocument()
    expect(screen.queryByText('Autres pochettes')).not.toBeInTheDocument()
    expect(screen.queryByText('Fixe')).not.toBeInTheDocument()
    expect(kpiText('Plafond par jour')).not.toContain('charges fixes déjà déduites')
    expect((await legend()).queryByText('Charges fixes encore à payer')).not.toBeInTheDocument()
  })

  it('avec une pochette fixe : carte, groupes, pastille, mention et légende', async () => {
    seed(fixedState)
    render(<App />)

    const card = within(overview()!)
    expect(card.queryByTestId('overview-amount-income')).toBeNull()
    expect(card.getByText(/Barre pleine = revenus du mois précédent/)).toBeInTheDocument()
    expect(card.getByText('Charges fixes prévues')).toBeInTheDocument()
    expect(card.getByText('Budget libre')).toBeInTheDocument()
    expect(card.getByText('Marge restante')).toBeInTheDocument()
    expect(has(card.getByTestId('overview-amount-fixed').textContent!, 80000)).toBe(true)
    expect(has(card.getByTestId('overview-amount-free').textContent!, 120000)).toBe(true)
    // Restant : 2000 − 100 − 800 (loyer à venir) = 1100 €
    expect(has(card.getByTestId('overview-amount-freeRemaining').textContent!, 110000)).toBe(true)
    // Part payée des charges fixes : loyer non payé → 0 % payé, 800 € à payer
    expect(card.getByText(/déjà payé/)).toBeInTheDocument()
    expect(card.getByTestId('overview-bar-fixed-paid').style.width).toBe('0%')
    expect(screen.queryByText('Les charges fixes dépassent les revenus')).not.toBeInTheDocument()

    // Groupes et pastille
    const list = within(screen.getByRole('region', { name: 'Pochettes budgétaires' }))
    const groupHeader = list.getByText('Charges fixes').parentElement!
    expect(has(groupHeader.textContent!, 80000)).toBe(true)
    expect(list.getByText('Autres pochettes')).toBeInTheDocument()
    expect(list.getAllByText('Fixe')).toHaveLength(1)

    // Mention sous le Plafond par jour
    expect(kpiText('Plafond par jour')).toContain('charges fixes déjà déduites')

    // Légende de l'anneau
    const lg = (await legend())
    const upcoming = lg.getByText('Charges fixes encore à payer').closest('li')!
    expect(has(upcoming.textContent!, 80000)).toBe(true)
    const available = lg.getByText('Marge restante').closest('li')!
    expect(has(available.textContent!, 110000)).toBe(true)
  })

  it('alerte quand les charges fixes dépassent les revenus', () => {
    seed({
      envelopes: [env('loyer', 'Loyer', 300000, true), env('courses', 'Courses', 50000)],
      transactions: [income(200000)],
    })
    render(<App />)
    expect(screen.getByText('Les charges fixes dépassent les revenus')).toBeInTheDocument()
    const free = within(overview()!).getByTestId('overview-amount-free')
    expect(has(free.textContent!, -100000)).toBe(true)
    expect(free.className).toContain('money--negative')
  })

  it('cocher « Dépense fixe » met tout à jour sans rechargement, et la décocher le retire', async () => {
    seed(freeState)
    const user = userEvent.setup()
    render(<App />)
    expect(overview()).toBeNull()

    async function toggleFixed(name: string) {
      await user.click(screen.getByRole('button', { name: `Modifier ${name}` }))
      const dialog = screen.getByRole('dialog', { name: 'Modifier la pochette' })
      await user.click(within(dialog).getByLabelText('Dépense fixe'))
      await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }))
    }

    await toggleFixed('Loyer')

    expect(overview()).not.toBeNull()
    const list = within(screen.getByRole('region', { name: 'Pochettes budgétaires' }))
    expect(list.getByText('Charges fixes')).toBeInTheDocument()
    expect(list.getByText('Autres pochettes')).toBeInTheDocument()
    expect(list.getAllByText('Fixe')).toHaveLength(1)
    expect(kpiText('Plafond par jour')).toContain('charges fixes déjà déduites')
    expect((await legend()).getByText('Charges fixes encore à payer')).toBeInTheDocument()
    expect(
      has(within(overview()!).getByTestId('overview-amount-fixed').textContent!, 80000),
    ).toBe(true)

    await toggleFixed('Loyer')

    expect(overview()).toBeNull()
    expect(screen.queryByText('Autres pochettes')).not.toBeInTheDocument()
    expect(screen.queryByText('Fixe')).not.toBeInTheDocument()
    expect(kpiText('Plafond par jour')).not.toContain('charges fixes déjà déduites')
    expect((await legend()).queryByText('Charges fixes encore à payer')).not.toBeInTheDocument()
  })
})
