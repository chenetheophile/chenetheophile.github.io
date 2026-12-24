/**
 * Tests unitaires pour src/domain/validation.ts et src/domain/settings.ts.
 * Couvre : validateLabel (Req 2.2, 3.2, 7.6), validateEndDate (Req 3.3),
 *          validateEnvelopeName (Req 5.2), validateThresholds (Req 18.3),
 *          DEFAULT_SETTINGS (Req 18.8).
 */
import { describe, it, expect } from 'vitest';
import { validateLabel, validateEndDate, validateEnvelopeName } from './validation';
import { validateThresholds, DEFAULT_SETTINGS } from './settings';
import type { Envelope } from './types';

// ---------------------------------------------------------------------------
// validateLabel
// ---------------------------------------------------------------------------
describe('validateLabel', () => {
  it('accepte un intitulé de 1 caractère', () => {
    expect(validateLabel('A')).toBeNull();
  });

  it('accepte un intitulé de 60 caractères', () => {
    expect(validateLabel('a'.repeat(60))).toBeNull();
  });

  it('accepte un intitulé avec des espaces en bordure (trim)', () => {
    expect(validateLabel('  Salaire  ')).toBeNull();
  });

  it('rejette une chaîne vide', () => {
    expect(validateLabel('')).not.toBeNull();
  });

  it('rejette une chaîne composée uniquement d\'espaces', () => {
    expect(validateLabel('   ')).not.toBeNull();
  });

  it('rejette un intitulé de 61 caractères', () => {
    expect(validateLabel('a'.repeat(61))).not.toBeNull();
  });

  it('accepte exactement 60 caractères après trim', () => {
    // 59 'a' + 1 espace en début → 59 après trim → valide
    expect(validateLabel(' ' + 'a'.repeat(59))).toBeNull();
    // 61 'a' + 1 espace en début → 61 après trim → invalide
    expect(validateLabel(' ' + 'a'.repeat(61))).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// validateEndDate
// ---------------------------------------------------------------------------
describe('validateEndDate', () => {
  it('accepte l\'absence de date de fin', () => {
    expect(validateEndDate('2026-03')).toBeNull();
    expect(validateEndDate('2026-03', undefined)).toBeNull();
  });

  it('accepte une chaîne vide comme absence de date de fin', () => {
    expect(validateEndDate('2026-03', '')).toBeNull();
  });

  it('accepte une date de fin égale au premier jour du mois de début', () => {
    expect(validateEndDate('2026-03', '2026-03-01')).toBeNull();
  });

  it('accepte une date de fin dans le mois de début', () => {
    expect(validateEndDate('2026-03', '2026-03-15')).toBeNull();
  });

  it('accepte une date de fin dans un mois ultérieur', () => {
    expect(validateEndDate('2026-03', '2027-01-01')).toBeNull();
  });

  it('rejette une date de fin antérieure au premier jour du mois de début', () => {
    expect(validateEndDate('2026-03', '2026-02-28')).not.toBeNull();
  });

  it('rejette une date de fin largement antérieure', () => {
    expect(validateEndDate('2026-03', '2020-01-01')).not.toBeNull();
  });

  it('rejette exactement la veille du premier jour du mois de début', () => {
    expect(validateEndDate('2026-03', '2026-02-28')).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// validateEnvelopeName
// ---------------------------------------------------------------------------
function makeEnvelope(id: string, name: string): Envelope {
  return {
    id,
    name,
    startMonth: '2026-01',
    versions: [{ from: '2026-01', amount: 0 }],
  };
}

const M = '2026-03';

describe('validateEnvelopeName', () => {
  const envelopes: Envelope[] = [
    makeEnvelope('1', 'Alimentation'),
    makeEnvelope('2', 'Transport'),
    makeEnvelope('3', '  Loisirs  '),
  ];

  it('accepte un nom qui n\'existe pas encore', () => {
    expect(validateEnvelopeName('Santé', envelopes, M)).toBeNull();
  });

  it('rejette un nom identique (même casse)', () => {
    expect(validateEnvelopeName('Alimentation', envelopes, M)).not.toBeNull();
  });

  it('rejette un nom identique en casse différente', () => {
    expect(validateEnvelopeName('alimentation', envelopes, M)).not.toBeNull();
    expect(validateEnvelopeName('TRANSPORT', envelopes, M)).not.toBeNull();
  });

  it('rejette un nom identique après trim', () => {
    // '  Loisirs  ' est stocké dans l'enveloppe 3
    expect(validateEnvelopeName('Loisirs', envelopes, M)).not.toBeNull();
  });

  it('accepte le même nom quand selfId correspond (modification)', () => {
    expect(validateEnvelopeName('Alimentation', envelopes, M, '1')).toBeNull();
  });

  it('rejette quand selfId ne correspond pas à l\'enveloppe en doublon', () => {
    // On modifie l'enveloppe 2 mais veut lui donner le nom d'enveloppe 1
    expect(validateEnvelopeName('Alimentation', envelopes, M, '2')).not.toBeNull();
  });

  it('accepte un nom dont l\'enveloppe homonyme est terminée avant le mois sélectionné', () => {
    const ended = [{ ...makeEnvelope('9', 'Vacances'), endMonth: '2026-02' }];
    expect(validateEnvelopeName('Vacances', ended, M)).toBeNull();
    expect(validateEnvelopeName('Vacances', ended, '2026-02')).not.toBeNull();
  });

  it('accepte avec une liste vide', () => {
    expect(validateEnvelopeName('Nouvelle', [], M)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// validateThresholds
// ---------------------------------------------------------------------------
describe('validateThresholds', () => {
  it('accepte des valeurs valides standard : 80 < 100', () => {
    expect(validateThresholds(80, 100)).toBeNull();
  });

  it('accepte les bornes minimales et maximales : 1 et 200', () => {
    expect(validateThresholds(1, 200)).toBeNull();
  });

  it('accepte des valeurs adjacentes : 1 et 2', () => {
    expect(validateThresholds(1, 2)).toBeNull();
  });

  it('accepte 199 et 200', () => {
    expect(validateThresholds(199, 200)).toBeNull();
  });

  it('rejette quand alertPct === overPct', () => {
    expect(validateThresholds(80, 80)).not.toBeNull();
  });

  it('rejette quand alertPct > overPct', () => {
    expect(validateThresholds(100, 80)).not.toBeNull();
  });

  it('rejette alertPct = 0 (en dessous de 1)', () => {
    expect(validateThresholds(0, 100)).not.toBeNull();
  });

  it('rejette overPct = 201 (au-dessus de 200)', () => {
    expect(validateThresholds(80, 201)).not.toBeNull();
  });

  it('rejette un alertPct non entier', () => {
    expect(validateThresholds(80.5, 100)).not.toBeNull();
  });

  it('rejette un overPct non entier', () => {
    expect(validateThresholds(80, 100.1)).not.toBeNull();
  });

  it('rejette les deux non entiers', () => {
    expect(validateThresholds(79.9, 99.9)).not.toBeNull();
  });

  it('rejette des valeurs négatives', () => {
    expect(validateThresholds(-1, 100)).not.toBeNull();
    expect(validateThresholds(80, -1)).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// DEFAULT_SETTINGS (Requirements 18.8)
// ---------------------------------------------------------------------------
describe('DEFAULT_SETTINGS', () => {
  it('a un seuil d\'alerte de 80', () => {
    expect(DEFAULT_SETTINGS.alertPct).toBe(80);
  });

  it('a un seuil de dépassement de 100', () => {
    expect(DEFAULT_SETTINGS.overPct).toBe(100);
  });

  it('a les bonnes couleurs par défaut', () => {
    expect(DEFAULT_SETTINGS.colors.ok).toBe('#E88AA6');
    expect(DEFAULT_SETTINGS.colors.warn).toBe('#F2A65A');
    expect(DEFAULT_SETTINGS.colors.over).toBe('#E5484D');
  });

  it('a l\'ordre de l\'historique à asc', () => {
    expect(DEFAULT_SETTINGS.historyOrder).toBe('asc');
  });

  it('passe lui-même la validation des seuils', () => {
    expect(validateThresholds(DEFAULT_SETTINGS.alertPct, DEFAULT_SETTINGS.overPct)).toBeNull();
  });
});
