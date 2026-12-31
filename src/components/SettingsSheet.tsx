/* eslint-disable react-hooks/refs */
/**
 * SettingsSheet — feuille modale des paramètres de l'application.
 *
 * Contient :
 *  - Champs seuil d'alerte et seuil de dépassement (entiers, avec message d'erreur)
 *  - Trois <input type="color"> pour les Couleurs_Statut (ok, warn, over)
 *  - Choix de l'Ordre_Historique (plus ancien / plus récent d'abord)
 *  - Bouton « Rétablir les valeurs par défaut »
 *  - Bouton « Exporter »
 *  - Bouton « Importer » (input file masqué)
 *
 * Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7,
 *               19.1, 19.3, 19.4, 19.5, 19.6, 19.7
 */

import { useCallback, useRef, useState } from 'react';
import { Sheet } from './ui/Sheet';
import { HelpGuide } from './HelpGuide';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { useAppContext } from '../state/AppContext';
import { validateThresholds, validateInitialPair, DEFAULT_SETTINGS } from '../domain/settings';
import { parseAmount, formatInput } from '../domain/money';
import { downloadExport, parseImport } from '../state/exportImport';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// SettingsSheet
// ---------------------------------------------------------------------------

export function SettingsSheet({ open, onClose }: SettingsSheetProps) {
  const { state, dispatch, today } = useAppContext();
  const { settings } = state;

  // --- Seuils ---
  const [alertRaw, setAlertRaw] = useState<string>(String(settings.alertPct));
  const [overRaw, setOverRaw] = useState<string>(String(settings.overPct));
  const [thresholdError, setThresholdError] = useState<string | null>(null);

  // Resync local state when sheet reopens with fresh settings
  const prevOpen = useRef(open);
  if (open && !prevOpen.current) {
    setAlertRaw(String(settings.alertPct));
    setOverRaw(String(settings.overPct));
    setThresholdError(null);
  }
  prevOpen.current = open;

  const commitThresholds = useCallback(() => {
    const a = Number(alertRaw.trim());
    const o = Number(overRaw.trim());
    const error = validateThresholds(a, o);
    if (error) {
      setThresholdError(error);
      return;
    }
    setThresholdError(null);
    dispatch({ type: 'settings/update', patch: { alertPct: a, overPct: o } });
  }, [alertRaw, overRaw, dispatch]);

  // --- Solde de départ ---
  const [balanceRaw, setBalanceRaw] = useState<string>(settings.initialBalance !== undefined ? formatInput(settings.initialBalance) : '');
  const [monthRaw, setMonthRaw] = useState<string>(settings.initialMonth ?? '');
  const [initialError, setInitialError] = useState<string | null>(null);

  const commitInitial = useCallback(() => {
    const balTxt = balanceRaw.trim();
    const monthTxt = monthRaw.trim();
    let balance: number | undefined;
    if (balTxt !== '') {
      const r = parseAmount(balTxt, { allowNegative: true, allowZero: true });
      if (!r.ok) {
        setInitialError(r.error);
        return;
      }
      balance = r.value;
    }
    const month = monthTxt !== '' ? monthTxt : undefined;
    const pairError = validateInitialPair(balance, month);
    if (pairError || balance === undefined || month === undefined) {
      setInitialError('Renseignez le solde et le mois');
      return;
    }
    setInitialError(null);
    dispatch({ type: 'settings/update', patch: { initialBalance: balance, initialMonth: month } });
  }, [balanceRaw, monthRaw, dispatch]);

  // --- Couleurs ---
  const handleColorChange = useCallback(
    (key: 'ok' | 'warn' | 'over', value: string) => {
      dispatch({
        type: 'settings/update',
        patch: { colors: { ...settings.colors, [key]: value } },
      });
    },
    [dispatch, settings.colors],
  );

  // --- Ordre historique ---
  const handleOrderChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const value = e.target.value as 'asc' | 'desc';
      dispatch({ type: 'settings/update', patch: { historyOrder: value } });
    },
    [dispatch],
  );

  // --- Réinitialisation ---
  const handleReset = useCallback(() => {
    dispatch({ type: 'settings/reset' });
    setAlertRaw(String(DEFAULT_SETTINGS.alertPct));
    setOverRaw(String(DEFAULT_SETTINGS.overPct));
    setThresholdError(null);
  }, [dispatch]);

  // --- Export ---
  const handleExport = useCallback(() => {
    downloadExport(state, new Date());
  }, [state]);

  // --- Import ---
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<import('../domain/types').AppState | null>(null);

  const handleImportClick = useCallback(() => {
    setImportError(null);
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      // Reset so the same file can be re-selected
      e.target.value = '';
      let text: string;
      try {
        text = await file.text();
      } catch {
        setImportError('Fichier non reconnu : impossible de lire le fichier.');
        return;
      }
      const result = parseImport(text, today);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      setPendingImport(result.state);
    },
    [today],
  );

  const handleImportConfirm = useCallback(() => {
    if (pendingImport) {
      dispatch({ type: 'state/replace', state: pendingImport });
    }
    setPendingImport(null);
    onClose();
  }, [dispatch, pendingImport, onClose]);

  const handleImportCancel = useCallback(() => {
    setPendingImport(null);
  }, []);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <>
      <Sheet open={open} title="Paramètres" onClose={onClose}>
        <div className="settings-sheet">
          <HelpGuide />

          {/* ---- Seuils ---- */}
          <section className="settings-section">
            <h3 className="settings-section__title">Seuils d'alerte</h3>
            <div className="settings-thresholds">
              <div className="field">
                <label className="field__label" htmlFor="settings-alert">
                  Seuil d'alerte (%)
                </label>
                <input
                  id="settings-alert"
                  className={`field__input${thresholdError ? ' field__input--error' : ''}`}
                  type="number"
                  min={1}
                  max={200}
                  step={1}
                  value={alertRaw}
                  onChange={(e) => { setAlertRaw(e.target.value); setThresholdError(null); }}
                  onBlur={commitThresholds}
                  aria-describedby={thresholdError ? 'settings-threshold-error' : undefined}
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="settings-over">
                  Seuil de dépassement (%)
                </label>
                <input
                  id="settings-over"
                  className={`field__input${thresholdError ? ' field__input--error' : ''}`}
                  type="number"
                  min={1}
                  max={200}
                  step={1}
                  value={overRaw}
                  onChange={(e) => { setOverRaw(e.target.value); setThresholdError(null); }}
                  onBlur={commitThresholds}
                  aria-describedby={thresholdError ? 'settings-threshold-error' : undefined}
                />
              </div>
            </div>
            {thresholdError && (
              <p id="settings-threshold-error" className="field__error">
                {thresholdError}
              </p>
            )}
          </section>

          {/* ---- Solde de départ ---- */}
          <section className="settings-section">
            <h3 className="settings-section__title">Solde de départ</h3>
            <div className="field">
              <label className="field__label" htmlFor="settings-initial-balance">Montant (€)</label>
              <input id="settings-initial-balance" className={`field__input${initialError ? ' field__input--error' : ''}`} type="text" inputMode="decimal" value={balanceRaw} onChange={(e) => { setBalanceRaw(e.target.value); setInitialError(null); }} aria-describedby={initialError ? 'settings-initial-error' : undefined} />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="settings-initial-month">Mois</label>
              <input id="settings-initial-month" className={`field__input${initialError ? ' field__input--error' : ''}`} type="month" value={monthRaw} onChange={(e) => { setMonthRaw(e.target.value); setInitialError(null); }} aria-describedby={initialError ? 'settings-initial-error' : undefined} />
            </div>
            {initialError && <p id="settings-initial-error" className="field__error">{initialError}</p>}
            <button type="button" className="btn btn--primary" onClick={commitInitial}>Enregistrer</button>
          </section>

          {/* ---- Couleurs ---- */}
          <section className="settings-section">
            <h3 className="settings-section__title">Couleurs des statuts</h3>
            <div className="settings-colors">
              {(
                [
                  { key: 'ok', label: 'Maîtrisé' },
                  { key: 'warn', label: 'Alerte' },
                  { key: 'over', label: 'Dépassement' },
                ] as const
              ).map(({ key, label }) => (
                <div key={key} className="settings-color-row">
                  <label className="settings-color-row__label" htmlFor={`settings-color-${key}`}>
                    {label}
                  </label>
                  <input
                    id={`settings-color-${key}`}
                    type="color"
                    className="settings-color-row__input"
                    value={settings.colors[key]}
                    onChange={(e) => handleColorChange(key, e.target.value)}
                    aria-label={`Couleur ${label}`}
                  />
                </div>
              ))}
            </div>
          </section>

          {/* ---- Ordre de l'historique ---- */}
          <section className="settings-section">
            <h3 className="settings-section__title">Ordre de l'historique</h3>
            <div className="field">
              <label className="field__label" htmlFor="settings-order">
                Afficher les transactions
              </label>
              <select
                id="settings-order"
                className="field__input"
                value={settings.historyOrder}
                onChange={handleOrderChange}
              >
                <option value="asc">Plus ancien d'abord</option>
                <option value="desc">Plus récent d'abord</option>
              </select>
            </div>
          </section>

          {/* ---- Actions ---- */}
          <section className="settings-section settings-actions">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleReset}
            >
              Rétablir les réglages d'affichage par défaut
            </button>

            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleExport}
            >
              Exporter
            </button>

            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleImportClick}
            >
              Importer
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="settings-file-input"
              aria-hidden="true"
              tabIndex={-1}
              onChange={handleFileChange}
            />

            {importError && (
              <p className="field__error">{importError}</p>
            )}
          </section>
        </div>
      </Sheet>

      {/* Confirmation d'import */}
      {pendingImport !== null && (
        <ConfirmDialog
          title="Remplacer toutes vos données ?"
          message="Cette action remplacera l'ensemble de vos données par celles du fichier importé. Cette opération est irréversible."
          confirmLabel="Remplacer"
          onConfirm={handleImportConfirm}
          onCancel={handleImportCancel}
        />
      )}
    </>
  );
}

