/**
 * App — racine de l'application budget.
 *
 * Enveloppe tout dans <AppProvider>, affiche les bandeaux d'erreur,
 * et dispose les sections dans l'ordre défini par la req. 17.1 :
 *   1. PeriodSelector  (sticky)
 *   2. KpiCards
 *   3. BreakdownChart
 *   4. EnvelopeList
 *   5. RecurringList
 *   6. History
 *   7. OverdraftSection
 *   8. SavingsSection
 *   9. PerformanceSection
 *
 * Le bouton <AddButton> est flottant (position: fixed).
 * <SettingsSheet> est contrôlé par l'état local `settingsOpen`.
 *
 * Requirements: 17.1, 16.3, 16.4, 18.1
 */

import { useState } from 'react'
import { AppProvider, useAppContext } from './state/AppContext'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { PeriodSelector } from './components/PeriodSelector'
import { KpiCards } from './components/KpiCards'
import { BreakdownChart } from './components/BreakdownChart'
import { EnvelopeList } from './components/EnvelopeList'
import { RecurringList } from './components/RecurringList'
import { History } from './components/History'
import { OverdraftSection } from './components/OverdraftSection'
import { SavingsSection } from './components/SavingsSection'
import { PerformanceSection } from './components/PerformanceSection'
import { AddButton } from './components/AddButton'
import { SettingsSheet } from './components/SettingsSheet'
import { ErrorBanner } from './components/ui/ErrorBanner'
import { yearOf } from './domain/month'

// ---------------------------------------------------------------------------
// Inner layout (uses context, so must live inside AppProvider)
// ---------------------------------------------------------------------------

function AppLayout() {
  const { storageError, saveError, selectedMonth } = useAppContext()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [saveDismissed, setSaveDismissed] = useState(false)

  // Année sélectionnée pour les sections annuelles
  const year = yearOf(selectedMonth)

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
        <KpiCards />

        {/* 3. Répartition — req. 12.x */}
        <BreakdownChart />

        {/* 4. Pochettes — req. 5.x, 6.x */}
        <EnvelopeList />

        {/* 5. Charges fixes & Revenus récurrents — req. 2.x, 3.x, 4.x */}
        <RecurringList />

        {/* 6. Historique des transactions — req. 8.x */}
        <History />

        {/* 7. Découvert — req. 13.x */}
        <OverdraftSection year={year} />

        {/* 8. Épargne — req. 14.x */}
        <SavingsSection />

        {/* 9. Performance — req. 15.x */}
        <PerformanceSection />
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
