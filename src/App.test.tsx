/**
 * Tests d'intégration de la page (App complète).
 * Validates: Requirements 1.5, 4.11, 7.8, 13.6
 */
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import { saveState } from './state/persistence'
import { emptyState, type Envelope } from './domain/types'
import { formatEuro } from './components/ui/Money'

function env(id: string, name: string, startMonth: string, amount: number): Envelope {
  return { id, name, startMonth, versions: [{ from: startMonth, amount }] }
}

/** Texte de la carte KPI portant ce libellé. */
function kpi(label: string): string {
  const card = screen.getByText(label).closest('.kpi-card')
  expect(card).not.toBeNull()
  return card!.textContent ?? ''
}

function norm(s: string): string {
  return s.replace(/[\u00a0\u202f]/g, ' ')
}

function hasAmount(text: string, cents: number): boolean {
  return norm(text).includes(norm(formatEuro(cents)))
}

beforeEach(() => {
  localStorage.clear()
  // Seule Date est simulée : userEvent et React continuent d'utiliser les vrais timers.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2025, 2, 15, 12, 0, 0)) // 15 mars 2025
})

afterEach(() => {
  vi.useRealTimers()
})

describe('App – saisie d\'une dépense', () => {
  it('met à jour indicateurs, pochette, historique et soldes des mois suivants sans rechargement', async () => {
    const user = userEvent.setup()
    const seeded = saveState({
      ...emptyState(),
      settings: { ...emptyState().settings, initialBalance: 100000, initialMonth: '2025-03' },
      envelopes: [env('courses', 'Courses', '2025-03', 20000)],
    })
    expect(seeded.ok).toBe(true)

    render(<App />)

    // État initial (mars) : aucune dépense
    expect(hasAmount(kpi('Dépenses'), 0)).toBe(true)
    const balanceBefore = kpi('Solde bancaire')
    const forecastBefore = kpi('Solde prévisionnel fin de mois')
    expect(hasAmount(balanceBefore, 100000)).toBe(true)

    // Saisie d'une dépense de 250,00 € (dépasse le budget de 200 €)
    await user.click(screen.getByRole('button', { name: 'Ajouter une transaction' }))
    const dialog = screen.getByRole('dialog', { name: 'Nouvelle transaction' })
    await user.type(within(dialog).getByLabelText('Montant'), '250')
    await user.type(within(dialog).getByLabelText('Intitulé'), 'Marché')
    await user.click(within(dialog).getByRole('button', { name: 'Courses' }))
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }))

    // Feuille fermée, indicateurs mis à jour
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(hasAmount(kpi('Dépenses'), 25000)).toBe(true)
    expect(kpi('Solde bancaire')).not.toBe(balanceBefore)
    expect(hasAmount(kpi('Solde bancaire'), 75000)).toBe(true)
    // Budget dépassé : le prévisionnel baisse aussi (1000 − 250 = 750 €)
    expect(kpi('Solde prévisionnel fin de mois')).not.toBe(forecastBefore)
    expect(hasAmount(kpi('Solde prévisionnel fin de mois'), 75000)).toBe(true)

    // Pochette mise à jour
    const card = screen.getByText('Courses', { selector: '.envelope-card__name' }).closest(
      '.envelope-card',
    ) as HTMLElement
    const spent = within(card).getByText('Dépensé').parentElement!.textContent ?? ''
    expect(hasAmount(spent, 25000)).toBe(true)

    // Historique
    const history = screen.getByRole('region', { name: 'Historique des transactions' })
    expect(within(history).getByText('Marché')).toBeInTheDocument()

    // Mois suivant : le solde d'ouverture reprend le prévisionnel de mars (750 €)
    await user.click(screen.getByRole('button', { name: 'Mois suivant' }))
    expect(hasAmount(kpi('Solde bancaire'), 75000)).toBe(true)

    // Persisté en localStorage
    expect(localStorage.getItem('budget-dashboard:v1')).toContain('Marché')
  })
})

describe('App – migration v1 au démarrage', () => {
  it('convertit un état v1 du localStorage en v2 et affiche les charges comme pochettes', () => {
    const v1 = {
      schemaVersion: 1,
      settings: emptyState().settings,
      recurring: [
        {
          id: 'r1',
          kind: 'charge',
          label: 'Loyer',
          day: 5,
          startMonth: '2025-01',
          isSalary: false,
          versions: [{ from: '2025-01', amount: 50000 }],
        },
      ],
      envelopes: [],
      transactions: [],
      months: { '2025-01': { openingBalance: 100000, checked: [] } },
      years: {},
    }
    localStorage.setItem('budget-dashboard:v1', JSON.stringify(v1))

    render(<App />)

    // La charge récurrente est devenue une pochette
    expect(
      screen.getByText('Loyer', { selector: '.envelope-card__name' }),
    ).toBeInTheDocument()

    // L'état stocké est maintenant en v2, et une copie v1 est conservée
    const stored = JSON.parse(localStorage.getItem('budget-dashboard:v1')!)
    expect(stored.schemaVersion).toBe(2)
    const backups = Object.keys(localStorage).filter((k) =>
      k.startsWith('budget-dashboard:backup:v1:'),
    )
    expect(backups).toHaveLength(1)
  })
})
