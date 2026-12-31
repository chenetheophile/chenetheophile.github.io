/**
 * App — racine de l'application budget.
 *
 * Enveloppe tout dans <AppProvider>, affiche les bandeaux d'erreur,
 * et dispose les sections dans l'ordre défini par la req. 17.1 :
 *   1. PeriodSelector  (sticky)
 *   2. KpiCards
 *   3. BreakdownChart
 *   4. EnvelopeList
 *   5. History
 *   6. OverdraftSection
 *   7. SavingsSection
 *
 * Le bouton <AddButton> est flottant (position: fixed).
 * <SettingsSheet> est contrôlé par l'état local `settingsOpen`.
 *
 * Requirements: 17.1, 16.3, 16.4, 18.1
 */

import { lazy, Suspense, useState } from 'react'
import { AppProvider, useAppContext } from './state/AppContext'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { PeriodSelector } from './components/PeriodSelector'
import { KpiCards } from './components/KpiCards'
import { BudgetOverview } from './components/BudgetOverview'
const BreakdownChart = lazy(() => import('./components/BreakdownChart').then((m) => ({ default: m.BreakdownChart })))
import { EnvelopeList } from './components/EnvelopeList'
import { History } from './components/History'
import { OverdraftSection } from './components/OverdraftSection'
import { SavingsSection } from './components/SavingsSection'
import { AddButton } from './components/AddButton'
import { SettingsSheet } from './components/SettingsSheet'
import { ErrorBanner } from './components/ui/ErrorBanner'

// ---------------------------------------------------------------------------
// Inner layout (uses context, so must live inside AppProvider)
// ---------------------------------------------------------------------------

function AppLayout() {
  const { storageError, saveError } = useAppContext()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [saveDismissed, setSaveDismissed] = useState(false)

  return (
    <div className="app-root">
      {/* Bandeaux d'erreur — req. 16.3, 16.4 */}
      {storageError && (
        <ErrorBanner
          message={storageError}
        />
      )}
      {saveError && !saveDismissed && (
        <ErrorBanner
          message={saveError}
          onDismiss={() => setSaveDismissed(true)}
        />
      )}

      {/* 1. Sélecteur de période (sticky) — req. 1.x, 18.1 */}
      <PeriodSelector onOpenSettings={() => setSettingsOpen(true)} />

      {/* Contenu principal */}
      <main className="app-main">
        {/* 2. Indicateurs clés — req. 9.x, 10.x, 11.x */}
        <KpiCards onOpenSettings={() => setSettingsOpen(true)} />

        {/* Vue du budget — req. 19.9–19.13 */}
        <BudgetOverview />

        {/* 3. Répartition — req. 12.x */}
        <Suspense fallback={null}><BreakdownChart /></Suspense>

        {/* 4. Pochettes — req. 5.x, 6.x */}
        <EnvelopeList />

        {/* 5. Historique des transactions — req. 8.x */}
        <History />

        {/* 6. Découvert — req. 13.x */}
        <OverdraftSection />

        {/* 7. Épargne — req. 14.x */}
        <SavingsSection />
      </main>

      {/* Bouton flottant d'ajout — req. 7.1 */}
      <AddButton />

      {/* Feuille des paramètres — req. 18.x, 19.x */}
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// App (exported default)
// ---------------------------------------------------------------------------

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppLayout />
      </AppProvider>
    </ErrorBoundary>
  )
}
