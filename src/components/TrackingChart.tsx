import {
  Bar,
  Cell,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ReactElement } from 'react'
import type { YearMonth } from '../domain/types'
import type { PointStatus, TrackingPoint } from '../domain/window'

interface TrackingChartProps {
  points: TrackingPoint[]
  selected: YearMonth
  zeroLine?: boolean
  /** Formate un montant en centimes */
  formatValue: (cents: number) => string
}

const STATUS_COLOR: Record<PointStatus, string> = {
  met: 'var(--color-met)',
  missed: 'var(--color-missed)',
  neutral: 'var(--text-secondary)',
}

const MONTHS = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEP', 'OCT', 'NOV', 'DÉC']

function monthLabel(ym: YearMonth): string {
  return MONTHS[Number(ym.slice(5, 7)) - 1] ?? ym
}

interface Datum {
  ym: YearMonth
  target: number | null
  real: number | null
  status: PointStatus | null
  previousIncome: number | null
  rawIncome: number
}

interface DotProps {
  cx?: number
  cy?: number
  index?: number
  payload?: Datum
}

export function TrackingChart({ points, selected, zeroLine = false, formatValue }: TrackingChartProps) {
  const data: Datum[] = points.map((p) => ({
    ym: p.ym,
    target: p.target,
    real: p.real,
    status: p.status,
    previousIncome: p.previousIncome > 0 ? p.previousIncome : null,
    rawIncome: p.previousIncome,
  }))

  const maxIncome = Math.max(0, ...points.map((p) => p.previousIncome))
  const targets = points.map((p) => p.target)
  const firstTarget = targets[0] ?? null
  const constantTarget = firstTarget !== null && targets.every((t) => t === firstTarget)

  const renderDot = (props: DotProps): ReactElement => {
    const { cx, cy, payload, index } = props
    const key = `dot-${index ?? payload?.ym ?? 'x'}`
    if (!payload || payload.real === null || cx === undefined || cy === undefined) {
      return <g key={key} />
    }
    const isSelected = payload.ym === selected
    const color = payload.status ? STATUS_COLOR[payload.status] : STATUS_COLOR.neutral
    return (
      <circle
        key={key}
        cx={cx}
        cy={cy}
        r={isSelected ? 7 : 5}
        fill="#fff"
        stroke={color}
        strokeWidth={isSelected ? 3.5 : 2.5}
      />
    )
  }

  return (
    <div className="tracking-chart">
      <ComposedChart
        data={data}
        responsive
        style={{ width: '100%', height: 180 }}
        margin={{ top: 12, right: 0, bottom: 4, left: 0 }}
      >
        <XAxis dataKey="ym" hide />
        <YAxis yAxisId="main" hide domain={['auto', 'auto']} />
        <YAxis yAxisId="income" hide domain={[0, maxIncome > 0 ? maxIncome * 1.15 : 1]} />

        <ReferenceArea
          yAxisId="main"
          x1={selected}
          x2={selected}
          fill="var(--accent)"
          fillOpacity={0.08}
          ifOverflow="visible"
        />

        <Bar
          yAxisId="income"
          dataKey="previousIncome"
          radius={[6, 6, 0, 0]}
          isAnimationActive={false}
          maxBarSize={36}
        >
          {data.map((d) => (
            <Cell
              key={d.ym}
              fill={d.ym === selected ? 'var(--bar-income-selected)' : 'var(--bar-income)'}
            />
          ))}
        </Bar>

        {zeroLine && <ReferenceLine yAxisId="main" y={0} stroke="var(--text-secondary)" strokeOpacity={0.6} />}

        {constantTarget ? (
          <ReferenceLine
            yAxisId="main"
            y={firstTarget}
            stroke="var(--accent)"
            strokeWidth={2}
            strokeDasharray="5 4"
          />
        ) : (
          <Line
            yAxisId="main"
            type="monotone"
            dataKey="target"
            stroke="var(--accent)"
            strokeWidth={2}
            strokeDasharray="5 4"
            dot={false}
            activeDot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
        )}

        <Line
          yAxisId="main"
          type="monotone"
          dataKey="real"
          stroke="#4a4752"
          strokeWidth={2.5}
          dot={renderDot}
          activeDot={false}
          connectNulls={false}
          isAnimationActive={false}
        />

        <Tooltip
          cursor={false}
          content={({ active, payload }) => {
            if (!active || !payload || payload.length === 0) return null
            const d = payload[0].payload as Datum
            return (
              <div className="tracking-tooltip">
                <strong>{monthLabel(d.ym)} {d.ym.slice(0, 4)}</strong>
                <div>Objectif : {d.target === null ? '—' : formatValue(d.target)}</div>
                <div>Réel : {d.real === null ? '—' : formatValue(d.real)}</div>
                <div>Revenus mois préc. : {formatValue(d.rawIncome)}</div>
              </div>
            )
          }}
        />
      </ComposedChart>

      <div
        className="tracking-values"
        style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}
      >
        {points.map((p) => (
          <div
            key={p.ym}
            className={`tracking-values__col${p.ym === selected ? ' tracking-values__col--selected' : ''}`}
          >
            <span className="tracking-values__month">{monthLabel(p.ym)}</span>
            <span
              className="tracking-values__value"
              style={{ color: p.status ? STATUS_COLOR[p.status] : 'var(--text-secondary)' }}
            >
              {p.real === null ? '—' : formatValue(p.real)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
