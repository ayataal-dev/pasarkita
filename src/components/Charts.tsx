import { useId, useState } from 'react'
import { formatDateShort, formatRp, formatRpShort } from '../data/analytics'
import type { RegionInfo } from '../types'

export interface ChartSeries {
  id: string
  label: string
  color: string
  values: number[]
  dashed?: boolean
}

interface LineChartProps {
  dates: string[]
  series: ChartSeries[]
  height?: number
  referenceLine?: { value: number; label: string }
  ariaLabel: string
  showArea?: boolean
  pinLatestTooltip?: boolean
}

function niceTicks(minVal: number, maxVal: number, count = 4): { min: number; max: number; ticks: number[] } {
  if (minVal === maxVal) {
    const pad = Math.max(1000, Math.round((minVal * 0.05) / 1000) * 1000)
    minVal -= pad
    maxVal += pad
  }
  const range = maxVal - minVal
  const roughStep = range / (count - 1)
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)))
  const norm = roughStep / mag
  let step: number
  if (norm <= 1) step = 1 * mag
  else if (norm <= 2) step = 2 * mag
  else if (norm <= 2.5) step = 2.5 * mag
  else if (norm <= 5) step = 5 * mag
  else step = 10 * mag

  const niceMin = Math.floor(minVal / step) * step
  const niceMax = Math.ceil(maxVal / step) * step
  const ticks: number[] = []
  for (let v = niceMin; v <= niceMax + step * 0.01; v += step) {
    ticks.push(Math.round(v))
  }
  if (ticks.length > 6) {
    const next: number[] = []
    for (let i = 0; i < ticks.length; i += 2) next.push(ticks[i])
    if (next[next.length - 1] !== ticks[ticks.length - 1]) next.push(ticks[ticks.length - 1])
    return { min: niceMin, max: niceMax, ticks: next }
  }
  return { min: niceMin, max: niceMax, ticks }
}

function pickXTickIndices(length: number, maxTicks = 6): number[] {
  if (length <= maxTicks) return Array.from({ length }, (_, i) => i)
  const step = Math.ceil((length - 1) / (maxTicks - 1))
  const indices: number[] = []
  for (let i = 0; i < length; i += step) indices.push(i)
  if (indices[indices.length - 1] !== length - 1) {
    if (length - 1 - indices[indices.length - 1] < step * 0.5) {
      indices[indices.length - 1] = length - 1
    } else {
      indices.push(length - 1)
    }
  }
  return indices
}

/**
 * Smooth Catmull-Rom -> cubic bezier SVG path for fluid Quantro area charts.
 */
function smoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M ${pts[0].x},${pts[0].y}`
  let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`
  }
  return d
}

function estimatePathLength(pts: Array<{ x: number; y: number }>): number {
  let len = 0
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  }
  return Math.max(120, Math.ceil(len * 1.15))
}

export function InteractiveLineChart({
  dates,
  series,
  height = 248,
  referenceLine,
  ariaLabel,
  showArea = true,
  pinLatestTooltip = false,
}: LineChartProps) {
  const gradId = useId()
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  const width = 680
  const padLeft = 62
  const padRight = 18
  const padTop = 22
  const padBottom = 30
  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom

  const allValues = series.flatMap((s) => s.values)
  if (referenceLine) allValues.push(referenceLine.value)
  if (allValues.length === 0 || dates.length === 0) {
    return (
      <div className="empty-state">
        <strong>Belum ada data grafik</strong>
        <p>Tambahkan minimal satu komoditas aktif untuk melihat pergerakan harga.</p>
      </div>
    )
  }

  const rawMin = Math.min(...allValues)
  const rawMax = Math.max(...allValues)
  const buffer = (rawMax - rawMin) * 0.14 || 1200
  const { min, max, ticks } = niceTicks(Math.max(0, rawMin - buffer), rawMax + buffer, 5)
  const span = Math.max(1, max - min)

  const xAt = (i: number) =>
    dates.length === 1 ? padLeft + plotW / 2 : padLeft + (i / (dates.length - 1)) * plotW
  const yAt = (v: number) => padTop + plotH - ((v - min) / span) * plotH

  const xTickIndices = pickXTickIndices(dates.length, dates.length <= 7 ? 7 : 6)

  const updatePointer = (clientX: number, target: SVGSVGElement) => {
    const rect = target.getBoundingClientRect()
    const relX = ((clientX - rect.left) / rect.width) * width
    const clamped = Math.max(padLeft, Math.min(padLeft + plotW, relX))
    const idx = Math.round(((clamped - padLeft) / plotW) * (dates.length - 1))
    setHoverIdx(Math.max(0, Math.min(dates.length - 1, idx)))
  }

  const primary = series[0]
  const primaryPts = primary ? primary.values.map((v, i) => ({ x: xAt(i), y: yAt(v) })) : []
  const primaryCurve = smoothPath(primaryPts)
  const areaPath =
    showArea && series.length === 1 && primaryPts.length > 1
      ? `${primaryCurve} L ${primaryPts[primaryPts.length - 1].x.toFixed(1)},${(padTop + plotH).toFixed(1)} L ${primaryPts[0].x.toFixed(1)},${(padTop + plotH).toFixed(1)} Z`
      : null

  const activeIdx = hoverIdx !== null ? hoverIdx : pinLatestTooltip ? dates.length - 1 : null
  const tooltipLeftPct = activeIdx !== null ? (xAt(activeIdx) / width) * 100 : 0
  const alignRight = activeIdx !== null && activeIdx > dates.length * 0.56
  const animKey = `${dates[0]}-${dates[dates.length - 1]}-${dates.length}-${series.map((s) => s.id).join(',')}`

  return (
    <div className="chart-container">
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={ariaLabel}
        onPointerMove={(e) => updatePointer(e.clientX, e.currentTarget)}
        onPointerDown={(e) => updatePointer(e.clientX, e.currentTarget)}
        onPointerLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primary?.color ?? '#F5A623'} stopOpacity="0.28" />
            <stop offset="100%" stopColor={primary?.color ?? '#F5A623'} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines + Y labels */}
        {ticks.map((t, idx) => {
          const y = yAt(t)
          return (
            <g key={t}>
              <line
                x1={padLeft}
                x2={padLeft + plotW}
                y1={y}
                y2={y}
                className={idx === 0 ? 'chart-baseline' : 'chart-grid-line'}
              />
              <text x={padLeft - 10} y={y + 4} textAnchor="end" className="chart-tick">
                {formatRpShort(t)}
              </text>
            </g>
          )
        })}

        {/* Reference dashed line (Rata-rata 30H) */}
        {referenceLine && (
          <g className="chart-area-animated">
            <line
              x1={padLeft}
              x2={padLeft + plotW}
              y1={yAt(referenceLine.value)}
              y2={yAt(referenceLine.value)}
              stroke="#98A2B3"
              strokeWidth={1.3}
              strokeDasharray="5 5"
            />
            <text
              x={padLeft + 4}
              y={yAt(referenceLine.value) - 6}
              textAnchor="start"
              className="chart-tick"
              style={{ fill: '#667085', fontWeight: 600 }}
            >
              {referenceLine.label} ({formatRpShort(referenceLine.value)})
            </text>
          </g>
        )}

        {/* Amber-orange soft gradient area */}
        {areaPath && (
          <path
            key={`area-${animKey}`}
            d={areaPath}
            fill={`url(#${gradId})`}
            className="chart-area-animated"
          />
        )}

        {/* Smooth cubic curves */}
        {series.map((s) => {
          const ptsArr = s.values.map((v, i) => ({ x: xAt(i), y: yAt(v) }))
          const path = smoothPath(ptsArr)
          const lineLen = estimatePathLength(ptsArr)
          return (
            <path
              key={`${s.id}-${animKey}`}
              d={path}
              fill="none"
              stroke={s.color}
              strokeWidth={s.dashed ? 2 : 2.75}
              strokeDasharray={s.dashed ? '5 4' : undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
              className={s.dashed ? 'chart-line-dashed' : 'chart-line-animated'}
              style={s.dashed ? undefined : ({ '--line-len': lineLen } as React.CSSProperties)}
            />
          )
        })}

        {/* X ticks */}
        {xTickIndices.map((idx, pos) => {
          const anchor = pos === 0 ? 'start' : pos === xTickIndices.length - 1 ? 'end' : 'middle'
          return (
            <text
              key={dates[idx]}
              x={xAt(idx)}
              y={height - 8}
              textAnchor={anchor}
              className="chart-tick"
              style={activeIdx === idx ? { fill: '#18181B', fontWeight: 700 } : undefined}
            >
              {formatDateShort(dates[idx])}
            </text>
          )
        })}

        {/* Active crosshair + glowing beacon dot */}
        {activeIdx !== null && (
          <g>
            <line
              x1={xAt(activeIdx)}
              x2={xAt(activeIdx)}
              y1={padTop}
              y2={padTop + plotH}
              stroke={hoverIdx !== null ? '#D0D5DD' : 'rgba(245, 166, 35, 0.35)'}
              strokeWidth={1.25}
              strokeDasharray="3 3"
            />
            {series.map((s) => {
              const cx = xAt(activeIdx)
              const cy = yAt(s.values[activeIdx])
              return (
                <g key={s.id}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={6.5}
                    fill={s.color}
                    opacity={0.32}
                    className="chart-dot-halo"
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={4.8}
                    fill="#1C1C1E"
                    stroke={s.color}
                    strokeWidth={2.5}
                  />
                </g>
              )
            })}
          </g>
        )}
      </svg>

      {activeIdx !== null && (
        <div
          className="chart-tooltip-dark"
          style={
            alignRight
              ? { right: `${Math.max(2, 100 - tooltipLeftPct + 2)}%` }
              : { left: `${Math.min(68, tooltipLeftPct + 2)}%` }
          }
        >
          <div className="chart-tooltip-date">
            {formatDateShort(dates[activeIdx])} {dates[activeIdx].slice(0, 4)}
          </div>
          {series.map((s) => (
            <div className="chart-tooltip-row" key={s.id}>
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: s.color }} />
                {s.label}
              </span>
              <strong>{formatRp(s.values[activeIdx])}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

interface SparklineProps {
  values: number[]
  color: string
  fillOpacity?: number
  height?: number
}

/**
 * Quantro mini SVG sparkline with smooth curve & vertical gradient fill.
 */
export function Sparkline({
  values,
  color,
  fillOpacity = 0.28,
  height = 38,
}: SparklineProps) {
  const gradId = useId()
  if (values.length < 2) return null

  const width = 160
  const padY = 4
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(1, max - min)

  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * width,
    y: padY + (height - padY * 2) - ((v - min) / span) * (height - padY * 2),
  }))

  const curve = smoothPath(pts)
  const area = `${curve} L ${width},${height} L 0,${height} Z`
  const lineLen = estimatePathLength(pts)

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="kpi-spark-wrap"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={fillOpacity} />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} className="chart-area-animated" />
      <path
        d={curve}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        className="chart-line-animated"
        style={{ '--line-len': lineLen } as React.CSSProperties}
      />
    </svg>
  )
}

export interface DonutSegment {
  id: string
  label: string
  value: number
  color: string
}

interface DonutChartProps {
  segments: DonutSegment[]
  centerLabel: string
  centerValue: string
}

/**
 * Animated SVG Donut Chart using yellow, orange, amber, and charcoal palette.
 */
export function DonutChart({ segments, centerLabel, centerValue }: DonutChartProps) {
  const [hovered, setHovered] = useState<string | null>(null)
  const size = 152
  const r = 56
  const cx = size / 2
  const cy = size / 2
  const circ = 2 * Math.PI * r
  const total = Math.max(1, segments.reduce((acc, s) => acc + Math.max(0, s.value), 0))

  let running = 0
  const activeSeg = hovered ? segments.find((s) => s.id === hovered) : null

  return (
    <div className="donut-wrap">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="donut-svg"
        role="img"
        aria-label={`${centerLabel}: ${centerValue}`}
      >
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#F2F4F7" strokeWidth={18} />
        {segments.map((seg, idx) => {
          const share = Math.max(0, seg.value) / total
          const dash = Math.max(0, share * circ - 2.5)
          const offset = -(running * circ)
          running += share
          return (
            <circle
              key={seg.id}
              cx={cx}
              cy={cy}
              r={r}
              className="donut-seg"
              stroke={seg.color}
              strokeDasharray={`${dash} ${circ}`}
              style={
                {
                  '--ring-circ': circ,
                  '--ring-offset': offset,
                  strokeDashoffset: offset,
                  animationDelay: `${idx * 90}ms`,
                  opacity: hovered && hovered !== seg.id ? 0.45 : 1,
                } as React.CSSProperties
              }
              onPointerEnter={() => setHovered(seg.id)}
              onPointerLeave={() => setHovered(null)}
            />
          )
        })}
      </svg>
      <div className="donut-center">
        <span className="donut-center-label">{activeSeg ? activeSeg.label : centerLabel}</span>
        <span className="donut-center-value">
          {activeSeg ? `${Math.round((activeSeg.value / total) * 100)}%` : centerValue}
        </span>
      </div>
    </div>
  )
}

interface RangeBulletProps {
  min: number
  max: number
  avg: number
  current: number
}

export function RangeBullet({ min, max, avg, current }: RangeBulletProps) {
  const span = Math.max(1, max - min)
  const pct = (v: number) => Math.max(3, Math.min(97, ((v - min) / span) * 100))
  const tone = current <= avg * 0.985 ? 'low' : current >= avg * 1.015 ? 'high' : ''

  return (
    <div
      className="range-bullet"
      aria-label={`Rentang 30 hari dari ${formatRp(min)} sampai ${formatRp(max)}`}
    >
      <div className="range-bullet-track">
        <div className="range-bullet-avg" style={{ left: `${pct(avg)}%` }} />
        <div className={`range-bullet-dot ${tone}`} style={{ left: `${pct(current)}%` }} />
      </div>
      <div className="range-bullet-labels">
        <span>Terendah {formatRp(min)}</span>
        <span>Rata-rata {formatRp(avg)}</span>
        <span>Tertinggi {formatRp(max)}</span>
      </div>
    </div>
  )
}

export function InlineRangeTrack({ min, max, avg, current }: RangeBulletProps) {
  const span = Math.max(1, max - min)
  const pct = (v: number) => Math.max(6, Math.min(94, ((v - min) / span) * 100))
  const tone = current <= avg * 0.985 ? 'low' : current >= avg * 1.015 ? 'high' : ''

  return (
    <span
      className="micro-range"
      title={`30H: ${formatRp(min)} sampai ${formatRp(max)} (rata-rata ${formatRp(avg)})`}
    >
      <span className="micro-range-track">
        <span className="micro-range-avg" style={{ left: `${pct(avg)}%` }} />
        <span className={`micro-range-dot ${tone}`} style={{ left: `${pct(current)}%` }} />
      </span>
    </span>
  )
}

interface RegionMapProps {
  region: RegionInfo
  onOpenMarkets: () => void
}

/**
 * Stylized light-grey vector city map with pulsing amber pins & dark floating callout.
 */
export function RegionMapCard({ region, onOpenMarkets }: RegionMapProps) {
  const pins = [
    { x: 118, y: 84, label: region.markets[0]?.shortName ?? 'Utara', main: true },
    { x: 222, y: 128, label: region.markets[1]?.shortName ?? 'Selatan', main: false },
    { x: 294, y: 74, label: region.markets[2]?.shortName ?? 'Online', main: false },
  ]

  return (
    <div className="map-stage">
      <svg
        viewBox="0 0 380 230"
        preserveAspectRatio="xMidYMid slice"
        className="map-svg"
        role="img"
        aria-label={`Peta wilayah ${region.name}`}
      >
        {/* Base neutral land */}
        <rect width="380" height="230" fill="#EFF1F5" />

        {/* Subtle city blocks */}
        <rect x="18" y="18" width="68" height="44" rx="6" fill="#E3E6EC" />
        <rect x="102" y="18" width="90" height="50" rx="6" fill="#E5E8EE" />
        <rect x="208" y="14" width="76" height="46" rx="6" fill="#E3E6EC" />
        <rect x="300" y="20" width="62" height="56" rx="6" fill="#E5E8EE" />
        <rect x="22" y="80" width="58" height="72" rx="6" fill="#E5E8EE" />
        <rect x="96" y="84" width="92" height="62" rx="6" fill="#E3E6EC" />
        <rect x="208" y="76" width="78" height="76" rx="6" fill="#E6E9EF" />
        <rect x="302" y="92" width="60" height="68" rx="6" fill="#E3E6EC" />
        <rect x="18" y="168" width="120" height="46" rx="6" fill="#E3E6EC" />
        <rect x="156" y="170" width="110" height="44" rx="6" fill="#E5E8EE" />
        <rect x="282" y="176" width="82" height="40" rx="6" fill="#E3E6EC" />

        {/* Kalimas / City river curve */}
        <path
          d="M 152 -10 C 168 42, 132 76, 178 124 C 214 162, 198 192, 232 242"
          fill="none"
          stroke="#DCE4EC"
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* Arterial road network */}
        <path d="M 0 68 L 380 74" stroke="#FFFFFF" strokeWidth="4.5" />
        <path d="M 0 158 L 380 162" stroke="#FFFFFF" strokeWidth="4" />
        <path d="M 88 0 L 94 230" stroke="#FFFFFF" strokeWidth="4" />
        <path d="M 198 0 L 200 230" stroke="#FFFFFF" strokeWidth="4.5" />
        <path d="M 294 0 L 290 230" stroke="#FFFFFF" strokeWidth="3.5" />
        <path d="M 0 116 Q 190 96 380 120" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />

        {/* Dashed route connecting top markets */}
        <path
          d="M 118 84 Q 170 118 222 128 T 294 74"
          fill="none"
          stroke="#F5A623"
          strokeWidth="2"
          strokeDasharray="4 4"
          opacity="0.7"
        />

        {/* Market Pins */}
        {pins.map((p) => (
          <g key={p.label}>
            <circle
              cx={p.x}
              cy={p.y}
              r={p.main ? 10 : 7}
              fill="#F5A623"
              opacity={p.main ? 0.35 : 0.25}
              className={p.main ? 'map-pin-pulse' : undefined}
            />
            <circle
              cx={p.x}
              cy={p.y}
              r={p.main ? 7 : 5.5}
              fill={p.main ? '#F5A623' : '#181818'}
              stroke="#FFFFFF"
              strokeWidth="2.2"
            />
            <rect
              x={p.x - 38}
              y={p.y - 30}
              width="76"
              height="20"
              rx="6"
              fill={p.main ? '#181818' : '#FFFFFF'}
              opacity="0.94"
            />
            <text
              x={p.x}
              y={p.y - 16}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill={p.main ? '#FFFFFF' : '#18181B'}
              fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>

      {/* Dark callout card */}
      <div className="map-callout">
        <div>
          <strong>{region.name} · 12 Pasar</strong>
          <span>3 sumber terhubung · {region.province}</span>
        </div>
        <button type="button" className="map-callout-btn" onClick={onOpenMarkets}>
          Detail
        </button>
      </div>
    </div>
  )
}
