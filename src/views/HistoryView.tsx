import { useEffect, useState } from 'react'
import { InteractiveLineChart, RangeBullet } from '../components/Charts'
import { AnimatedNumber, SlidingSegmented } from '../components/Motion'
import { formatPct, formatRp, formatSignedRp } from '../data/analytics'
import { REGION_MAP } from '../data/marketData'
import type { Category, CommoditySnapshot, RangeDays, RegionId } from '../types'

interface HistoryViewProps {
  regionId: RegionId
  snapshots: CommoditySnapshot[]
  selectedId: string
  defaultRange: RangeDays
  onSelectCommodity: (id: string) => void
}

const MARKET_COLORS = ['#F5A623', '#EA580C', '#27272A']

function catClass(cat: Category): string {
  if (cat === 'Protein') return 'protein'
  if (cat === 'Bumbu dapur') return 'bumbu'
  return 'sembako'
}

export function HistoryView({
  regionId,
  snapshots,
  selectedId,
  defaultRange,
  onSelectCommodity,
}: HistoryViewProps) {
  const [range, setRange] = useState<RangeDays>(defaultRange === 7 ? 30 : defaultRange)
  const region = REGION_MAP[regionId]

  useEffect(() => {
    if (!snapshots.some((s) => s.id === selectedId) && snapshots.length > 0) {
      onSelectCommodity(snapshots[0].id)
    }
  }, [selectedId, snapshots, onSelectCommodity])

  const current = snapshots.find((s) => s.id === selectedId) ?? snapshots[0]
  const slice = current.history.slice(-range)
  const reverseLog = slice.slice().reverse()

  return (
    <div className="view-stack">
      <header className="page-header">
        <div className="page-header-left">
          <div className="breadcrumb">
            <span>Riwayat & tren</span>
            <span>/</span>
            <span>{region.name}</span>
          </div>
          <h1>Riwayat harga & perbandingan tren</h1>
          <p className="page-subtitle">
            Pilih satu komoditas untuk membandingkan pergerakan harga harian di ketiga pasar selama hingga 30 hari terakhir.
          </p>
        </div>
        <div className="page-header-actions">
          <SlidingSegmented
            options={[
              { value: 7 as RangeDays, label: '7H' },
              { value: 14 as RangeDays, label: '14H' },
              { value: 30 as RangeDays, label: '30H' },
            ]}
            value={range}
            onChange={setRange}
            ariaLabel="Rentang riwayat"
          />
        </div>
      </header>

      <div className="grid-history">
        {/* Left ranked commodity list */}
        <aside className="panel">
          <div className="panel-head" style={{ paddingBottom: 10 }}>
            <div className="panel-title-wrap">
              <h2 className="panel-title">Pilih komoditas</h2>
              <p className="panel-sub">{snapshots.length} item · urut perubahan 7H</p>
            </div>
          </div>
          <div className="rank-list">
            {snapshots
              .slice()
              .sort((a, b) => a.change7dPct - b.change7dPct)
              .map((item) => {
                const active = item.id === current.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`rank-row ${active ? 'selected' : ''}`}
                    style={{ padding: '11px 18px' }}
                    onClick={() => onSelectCommodity(item.id)}
                  >
                    <div className="rank-row-top">
                      <span className="rank-name">
                        <span className={`cat-dot ${catClass(item.category)}`} aria-hidden="true" />
                        <span className="code-tag">{item.code}</span>
                        <span>{item.name}</span>
                      </span>
                      <span
                        className={`rank-value ${
                          item.change7dPct < -0.05
                            ? 'positive'
                            : item.change7dPct > 0.05
                            ? 'negative'
                            : 'muted'
                        }`}
                      >
                        {formatPct(item.change7dPct)}
                      </span>
                    </div>
                    <div className="rank-sub">
                      <span>{item.bestMarketName}</span>
                      <span className="num">{formatRp(item.bestPrice)}</span>
                    </div>
                  </button>
                )
              })}
          </div>
        </aside>

        {/* Right detail chart & daily log */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)', minWidth: 0 }}>
          <section className="panel">
            <div className="panel-head">
              <div className="panel-title-wrap">
                <h2 className="panel-title">
                  {current.name}{' '}
                  <span className="muted" style={{ fontWeight: 400, fontSize: 13.5 }}>
                    per {current.unit}
                  </span>
                </h2>
                <p className="panel-sub">{current.trendNote}</p>
              </div>
              <div className="chart-legend">
                {region.markets.map((m, i) => (
                  <span className="legend-item" key={m.id}>
                    <span
                      className="legend-swatch"
                      style={{ background: MARKET_COLORS[i] }}
                    />
                    {m.shortName}
                  </span>
                ))}
              </div>
            </div>

            <div className="chart-headline">
              <strong>
                <AnimatedNumber value={current.bestPrice} format={formatRp} />
              </strong>
              <span className="muted">
                Terbaik di {current.bestMarketName} · rata-rata 30H {formatRp(current.avg30d)}
              </span>
            </div>

            <div className="panel-body">
              <InteractiveLineChart
                dates={slice.map((d) => d.date)}
                series={region.markets.map((m, i) => ({
                  id: m.id,
                  label: m.shortName,
                  color: MARKET_COLORS[i],
                  values: slice.map((d) => d.prices[m.id]),
                }))}
                referenceLine={{ value: current.avg30d, label: 'Rata-rata 30H' }}
                height={254}
                showArea={false}
                ariaLabel={`Grafik riwayat harga ${current.name} di ${region.name}`}
              />
              <div style={{ marginTop: 18 }}>
                <RangeBullet
                  min={current.min30d}
                  max={current.max30d}
                  avg={current.avg30d}
                  current={current.bestPrice}
                />
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div className="panel-title-wrap">
                <h2 className="panel-title">Log harga harian ({range} hari terakhir)</h2>
                <p className="panel-sub">Harga dalam Rupiah per {current.unit} · tanggal terbaru di atas</p>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    {region.markets.map((m) => (
                      <th key={m.id} className="num">
                        {m.shortName}
                      </th>
                    ))}
                    <th className="num">Terbaik</th>
                    <th className="num">Δ harian</th>
                  </tr>
                </thead>
                <tbody>
                  {reverseLog.map((pt, idx) => {
                    const prev = reverseLog[idx + 1]
                    const diff = prev ? pt.bestPrice - prev.bestPrice : 0
                    return (
                      <tr key={pt.date}>
                        <td className="code-tag" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                          {pt.date}
                        </td>
                        {region.markets.map((m) => {
                          const isBest = m.id === pt.bestMarketId
                          return (
                            <td
                              key={m.id}
                              className={`num ${isBest ? 'price-best' : 'muted'}`}
                            >
                              {formatRp(pt.prices[m.id])}
                            </td>
                          )
                        })}
                        <td className="num" style={{ fontWeight: 500 }}>
                          {formatRp(pt.bestPrice)}
                        </td>
                        <td
                          className={`num ${
                            !prev || diff === 0
                              ? 'muted'
                              : diff < 0
                              ? 'positive'
                              : 'negative'
                          }`}
                        >
                          {!prev ? '0' : diff === 0 ? 'Rp0' : formatSignedRp(diff)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
