/**
 * Tests unitaires des composants UI de base.
 * Couvre : Card, Money (formatEuro), ProgressBar, ConfirmDialog, Sheet, ErrorBanner.
 */
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'

import { Card } from './Card'
import { Money, formatEuro } from './Money'
import { ProgressBar } from './ProgressBar'
import { ConfirmDialog } from './ConfirmDialog'
import { Sheet } from './Sheet'
import { ErrorBanner } from './ErrorBanner'

// Importe le thème pour que les classes CSS existent dans jsdom
// (non requis fonctionnellement, mais sans erreur si absent)

// ----------------------------------------------------------------
// formatEuro (exigence 9.5)
// ----------------------------------------------------------------
describe('formatEuro', () => {
  it('formate les centimes positifs correctement', () => {
    // 123456 centimes = 1 234,56 €
    // L'espace entre milliers peut être un espace ordinaire, insécable (U+00A0)
    // ou espace insécable étroit (U+202F) selon l'environnement.
    const result = formatEuro(123456)
    // Retire tous les types d'espaces pour une comparaison robuste
    const normalized = result.replace(/\s|\u00a0|\u202f/g, '')
    expect(normalized).toMatch(/1234,56/)
    expect(result).toContain('€')
  })

  it('formate zéro', () => {
    expect(formatEuro(0)).toMatch(/0,00/)
  })

  it('formate les centimes négatifs', () => {
    const result = formatEuro(-500)
    expect(result).toMatch(/-/)
    expect(result).toMatch(/5,00/)
    expect(result).toContain('€')
  })

  it('formate les montants sans décimales', () => {
    expect(formatEuro(100)).toMatch(/1,00/)
  })
})

// ----------------------------------------------------------------
// Card
// ----------------------------------------------------------------
describe('Card', () => {
  it('rend ses enfants', () => {
    render(<Card>Contenu test</Card>)
    expect(screen.getByText('Contenu test')).toBeInTheDocument()
  })

  it('applique la classe card', () => {
    const { container } = render(<Card>X</Card>)
    expect(container.firstChild).toHaveClass('card')
  })

  it('ajoute une classe supplémentaire', () => {
    const { container } = render(<Card className="ma-classe">X</Card>)
    expect(container.firstChild).toHaveClass('card', 'ma-classe')
  })
})

// ----------------------------------------------------------------
// Money
// ----------------------------------------------------------------
describe('Money', () => {
  it('affiche un montant positif sans classe négative', () => {
    render(<Money value={1000} />)
    const el = screen.getByTestId('money')
    expect(el).not.toHaveClass('money--negative')
    expect(el.textContent).toMatch(/10,00/)
  })

  it('affiche un montant négatif avec la classe money--negative', () => {
    render(<Money value={-500} />)
    const el = screen.getByTestId('money')
    expect(el).toHaveClass('money--negative')
  })

  it('affiche zéro sans classe négative', () => {
    render(<Money value={0} />)
    expect(screen.getByTestId('money')).not.toHaveClass('money--negative')
  })

  it('ajoute la classe kpi-value quand kpi={true}', () => {
    render(<Money value={5000} kpi />)
    expect(screen.getByTestId('money')).toHaveClass('kpi-value')
  })
})

// ----------------------------------------------------------------
// ProgressBar
// ----------------------------------------------------------------
describe('ProgressBar', () => {
  it('affiche une barre avec le bon pourcentage', () => {
    const { container } = render(<ProgressBar pct={60} status="ok" />)
    const fill = container.querySelector('.progress-bar__fill') as HTMLElement
    expect(fill.style.width).toBe('60%')
  })

  it('borne à 100 % une valeur supérieure', () => {
    const { container } = render(<ProgressBar pct={150} status="over" />)
    const fill = container.querySelector('.progress-bar__fill') as HTMLElement
    expect(fill.style.width).toBe('100%')
  })

  it('borne à 0 % une valeur négative', () => {
    const { container } = render(<ProgressBar pct={-10} status="ok" />)
    const fill = container.querySelector('.progress-bar__fill') as HTMLElement
    expect(fill.style.width).toBe('0%')
  })

  it('applique la classe de statut correcte', () => {
    for (const status of ['ok', 'warn', 'over'] as const) {
      const { container } = render(<ProgressBar pct={50} status={status} />)
      const fill = container.querySelector('.progress-bar__fill')
      expect(fill).toHaveClass(`progress-bar__fill--${status}`)
    }
  })

  it('expose les attributs ARIA corrects', () => {
    render(<ProgressBar pct={42} status="warn" />)
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuenow', '42')
    expect(bar).toHaveAttribute('aria-valuemin', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '100')
  })
})

// ----------------------------------------------------------------
// ConfirmDialog
// ----------------------------------------------------------------
describe('ConfirmDialog', () => {
  it('affiche le titre et le message', () => {
    render(
      <ConfirmDialog
        title="Supprimer ?"
        message="Cette action est irréversible."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(screen.getByText('Supprimer ?')).toBeInTheDocument()
    expect(screen.getByText('Cette action est irréversible.')).toBeInTheDocument()
  })

  it('appelle onConfirm au clic sur Confirmer', () => {
    const onConfirm = vi.fn()
    render(
      <ConfirmDialog title="OK ?" onConfirm={onConfirm} onCancel={vi.fn()} />,
    )
    fireEvent.click(screen.getByText('Confirmer'))
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('appelle onCancel au clic sur Annuler', () => {
    const onCancel = vi.fn()
    render(
      <ConfirmDialog title="OK ?" onConfirm={vi.fn()} onCancel={onCancel} />,
    )
    fireEvent.click(screen.getByText('Annuler'))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('appelle onCancel sur pression de la touche Échap', () => {
    const onCancel = vi.fn()
    render(
      <ConfirmDialog title="OK ?" onConfirm={vi.fn()} onCancel={onCancel} />,
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('appelle onCancel quand on clique sur le backdrop', () => {
    const onCancel = vi.fn()
    render(
      <ConfirmDialog title="OK ?" onConfirm={vi.fn()} onCancel={onCancel} />,
    )
    // Le backdrop a role="presentation"
    const backdrop = screen.getByRole('alertdialog').parentElement!
    fireEvent.click(backdrop)
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('utilise des libellés personnalisés', () => {
    render(
      <ConfirmDialog
        title="Importer ?"
        cancelLabel="Non"
        confirmLabel="Oui, remplacer"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(screen.getByText('Non')).toBeInTheDocument()
    expect(screen.getByText('Oui, remplacer')).toBeInTheDocument()
  })
})

// ----------------------------------------------------------------
// Sheet
// ----------------------------------------------------------------
describe('Sheet', () => {
  it('ne rend rien quand open={false}', () => {
    const { container } = render(
      <Sheet open={false} title="Test" onClose={vi.fn()}>
        Contenu
      </Sheet>,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('affiche le titre et le contenu quand open={true}', () => {
    render(
      <Sheet open title="Mon titre" onClose={vi.fn()}>
        Contenu de la feuille
      </Sheet>,
    )
    expect(screen.getByText('Mon titre')).toBeInTheDocument()
    expect(screen.getByText('Contenu de la feuille')).toBeInTheDocument()
  })

  it('appelle onClose au clic sur le bouton Fermer', () => {
    const onClose = vi.fn()
    render(
      <Sheet open title="Titre" onClose={onClose}>
        X
      </Sheet>,
    )
    fireEvent.click(screen.getByLabelText('Fermer'))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('appelle onClose sur Échap', () => {
    const onClose = vi.fn()
    render(
      <Sheet open title="Titre" onClose={onClose}>
        X
      </Sheet>,
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
  })
})

// ----------------------------------------------------------------
// ErrorBanner
// ----------------------------------------------------------------
describe('ErrorBanner', () => {
  it('affiche le message', () => {
    render(<ErrorBanner message="Erreur de sauvegarde" />)
    expect(screen.getByText('Erreur de sauvegarde')).toBeInTheDocument()
  })

  it('a le rôle alert', () => {
    render(<ErrorBanner message="Erreur" />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('affiche le bouton de fermeture quand onDismiss est fourni', () => {
    render(<ErrorBanner message="Erreur" onDismiss={vi.fn()} />)
    expect(screen.getByLabelText("Fermer le message d'erreur")).toBeInTheDocument()
  })

  it("n'affiche pas de bouton de fermeture sans onDismiss", () => {
    render(<ErrorBanner message="Erreur" />)
    expect(screen.queryByLabelText("Fermer le message d'erreur")).not.toBeInTheDocument()
  })

  it('appelle onDismiss au clic sur le bouton', () => {
    const onDismiss = vi.fn()
    render(<ErrorBanner message="Erreur" onDismiss={onDismiss} />)
    fireEvent.click(screen.getByLabelText("Fermer le message d'erreur"))
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})
