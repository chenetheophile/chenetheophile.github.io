/**
 * BreakdownChart — anneau de répartition des dépenses du mois.
 *
 * Affiche un PieChart Recharts en mode anneau avec une légende sous le
 * graphique listant pour chaque segment son libellé, son montant en euros
 * et son pourcentage arrondi.
 *
 * Segments : une pochette = un segment (dépensé ; pochettes fixes en
 * bleu-gris --color-fixed), « Charges fixes encore à payer » (kind fixedUpcoming,
 * bleu-gris clair --color-fixed-soft) et « Marge restante » (kind available).
 *
 * Requirements: 9.1, 9.4, 9.5, 19.17, 19.18
 */

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useBreakdown } from '../state/AppContext';
import { formatEuro } from '../domain/money';
import { Card } from './ui/Card';

// ---------------------------------------------------------------------------
// Palette de couleurs — 10 couleurs cyclées si plus de 10 segments
// ---------------------------------------------------------------------------

const PALETTE = [
  '#E88AA6', // rose (statut ok par défaut)
  '#F2A65A', // orange
  '#6BAED6', // bleu clair
  '#74C476', // vert clair
  '#9E9AC8', // mauve
  '#FDD0A2', // pêche
  '#A1D99B', // vert pastel
  '#BCBDDC', // lavande
  '#FDAE6B', // abricot
  '#5FAE8B', // vert sauge
];

function colorFor(index: number): string {
  return PALETTE[index % PALETTE.length];
}

/** Couleur d'un segment : charges fixes en bleu-gris, les autres cyclent la palette. */
function segmentColor(kind: string, index: number): string {
  if (kind === 'fixed') return 'var(--color-fixed, #5B7DB1)';
  if (kind === 'fixedUpcoming') return 'var(--color-fixed-soft, #C9D6EA)';
  if (kind === 'available') return 'var(--accent-soft, #BDE8E3)';
  return colorFor(index);
}

// ---------------------------------------------------------------------------
// Composant principal
// ---------------------------------------------------------------------------

export function BreakdownChart() {
  const segments = useBreakdown();

  return (
    <Card>
      <h2
        style={{
          margin: '0 0 12px',
          fontSize: 16,
          fontWeight: 600,
          color: 'var(--text-primary)',
        }}
      >
        Répartition
      </h2>

      {segments.length === 0 ? (
        <p
          style={{
            textAlign: 'center',
            color: 'var(--text-secondary)',
            fontSize: 14,
            margin: '32px 0',
          }}
        >
          Aucune donnée disponible pour cette période
        </p>
      ) : (
        <>
          {/* Graphique */}
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={segments}
                dataKey="amount"
                nameKey="label"
                innerRadius="60%"
                outerRadius="80%"
                paddingAngle={2}
                isAnimationActive={false}
              >
                {segments.map((seg, i) => (
                  <Cell key={seg.key} fill={segmentColor(seg.kind, i)} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: unknown) => [
                  formatEuro(value as number),
                  '',
                ]}
              />
            </PieChart>
          </ResponsiveContainer>

          {/* Légende */}
          <ul
            style={{
              listStyle: 'none',
              margin: '8px 0 0',
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            {segments.map((seg, i) => (
              <li
                key={seg.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 14,
                  color: 'var(--text-primary)',
                }}
              >
                {/* Pastille de couleur */}
                <span
                  aria-hidden="true"
                  style={{
                    flexShrink: 0,
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    backgroundColor: segmentColor(seg.kind, i),
                  }}
                />

                {/* Libellé */}
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {seg.label}
                </span>

                {/* Montant */}
                <span
                  style={{
                    fontVariantNumeric: 'tabular-nums',
                    color: 'var(--text-secondary)',
                    flexShrink: 0,
                  }}
                >
                  {formatEuro(seg.amount)}
                </span>

                {/* Pourcentage */}
                <span
                  style={{
                    fontVariantNumeric: 'tabular-nums',
                    fontWeight: 600,
                    flexShrink: 0,
                    minWidth: 36,
                    textAlign: 'right',
                  }}
                >
                  {Math.round(seg.share * 100)}&nbsp;%
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
