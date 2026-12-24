import { useMemo, useState } from 'react'
import {
  Activity,
  Droplets,
  Flame,
  PiggyBank,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wheat,
} from 'lucide-react'
import {
  DonutChart,
  InteractiveLineChart,
  RegionMapCard,
  Sparkline,
} from '../components/Charts'
import { AnimatedNumber, SlidingSegmented } from '../components/Motion'
import {
  type BasketAnalytics,
  formatDateLong,
  formatPct,
  formatRp,
  formatSignedRp,
} from '../data/analytics'
import { ANCHOR_DATE, REGION_MAP } from '../data/marketData'
import type {
  CommoditySnapshot,
  CompareWindow,
  RangeDays,
  RegionId,
  ViewId,
} from '../types'

interface OverviewViewProps {
  regionId: RegionId
  snapshots: CommoditySnapshot[]
  basket: BasketAnalytics
  rangeDays: RangeDays
  compareWindow: CompareWindow
  onChangeRange: (d: RangeDays) => void
  onOpenDetail: (id: string) => void
  onNavigate: (view: ViewId) => void
}

// Quantro Donut palette: yellow, orange, amber, charcoal
const DONUT_COLORS = ['#FACC15', '#F97316', '#F5A623', '#27272A', '#FB923C']
const PASTEL_STYLES = [
  { bg: '#FEF3C7', color: '#B45309' },
  { bg: '#E0F2FE', color: '#0369A1' },
  { bg: '#DCFCE7', color: '#15803D' },
]

function commodityIcon(id: string) {
  if (id.includes('cabai')) return { Icon: Flame, cls: 'rose' }
  if (id.includes('minyak')) return { Icon: Droplets, cls: 'amber' }
  if (id.includes('telur') || id.includes('ayam')) return { Icon: Activity, cls: 'orange' }
  if (id.includes('beras') || id.includes('tepung')) return { Icon: Wheat, cls: 'emerald' }
  return { Icon: ShoppingBag, cls: 'sky' }
}

function initials(name: string): string {
  return name
    .replace(/^Pasar\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
}

export function OverviewView({
  regionId,
  snapshots,
  basket,
  rangeDays,
  compareWindow,
  onChangeRange,
  onOpenDetail,
  onNavigate,
}: OverviewViewProps) {
  const [chartMode, setChartMode] = useState<'best' | 'compare'>('best')
  const region = REGION_MAP[regionId]

  const droppingCount = useMemo(
    () => snapshots.filter((s) => (compareWindow === '1d' ? s.change1d < 0 : s.change7d < 0)).length,
    [snapshots, compareWindow],
  )
  const risingCount = useMemo(
    () => snapshots.filter((s) => (compareWindow === '1d' ? s.change1d > 0 : s.change7d > 0)).length,
    [snapshots, compareWindow],
  )

  const topBuy = useMemo(
    () => snapshots.slice().sort((a, b) => a.vsAvg30dPct - b.vsAvg30dPct)[0],
    [snapshots],
  )

  const opportunities = useMemo(
    () =>
      snapshots
        .slice()
        .sort((a, b) => a.vsAvg30dPct - b.vsAvg30dPct)
        .slice(0, 5),
    [snapshots],
  )

  const maxAbsOpp = Math.max(
    1,
    ...opportunities.map((o) => Math.abs(Math.min(0, o.vsAvg30dPct))),
  )

  // Real reconciled 7-day / 14-day / 30-day series slice
  const chartSlice = basket.history.slice(-(rangeDays + 1))
  const chartFirst = chartSlice[0]?.bestTotal ?? 0
  const chartLast = chartSlice[chartSlice.length - 1]?.bestTotal ?? 0
  const chartDiff = chartLast - chartFirst
  const chartDiffPct = chartFirst > 0 ? (chartDiff / chartFirst) * 100 : 0

  const windowLabel = compareWindow === '1d' ? 'kemarin' : '7 hari lalu'
  const basketDelta = compareWindow === '1d' ? basket.change1d : basket.change7d
  const basketDeltaPct = compareWindow === '1d' ? basket.change1dPct : basket.change7dPct

  // Sparkline datasets derived directly from real history
  const sparkTotal = basket.history.slice(-10).map((d) => d.bestTotal)
  const sparkSavings = basket.history.slice(-10).map((d) => Math.max(0, d.singleWorstTotal - d.bestTotal))
  const sparkMove = basket.history.slice(-10).map((d, i, arr) =>
    i === 0 ? 50 : 50 + (arr[i - 1].bestTotal - d.bestTotal) / 80,
  )
  const sparkTopBuy = topBuy.history.slice(-10).map((d) => d.bestPrice)

  // Donut segments (yellow, orange, amber, charcoal)
  const donutSegments = opportunities.slice(0, 4).map((o, idx) => ({
    id: o.id,
    label: o.name,
    value: Math.max(1, Math.abs(o.vsAvg30dPct) * 10),
    color: DONUT_COLORS[idx],
  }))

  // Popular list (5 featured staples)
  const popularItems = useMemo(() => {
    const order = ['cabai-merah', 'telur-ayam', 'beras-medium', 'minyak-goreng', 'bawang-merah']
    return order
      .map((id) => snapshots.find((s) => s.id === id))
      .filter((s): s is CommoditySnapshot => Boolean(s))
  }, [snapshots])

  const chartSeries =
    chartMode === 'best'
      ? [
          {
            id: 'best',
            label: 'Termurah',
            color: '#F5A623',
            values: chartSlice.map((d) => d.bestTotal),
          },
        ]
      : [
          {
            id: 'best',
            label: 'Termurah',
            color: '#F5A623',
            values: chartSlice.map((d) => d.bestTotal),
          },
          {
            id: 'worst',
            label: 'Termahal',
            color: '#27272A',
            values: chartSlice.map((d) => d.singleWorstTotal),
            dashed: true,
          },
        ]

  return (
    <div className="view-stack">
      {/* Page Header */}
      <header className="page-header">
        <div className="page-header-left">
          <h1>Ringkasan harga hari ini</h1>
          <p className="page-subtitle">
            {region.name} · {formatDateLong(ANCHOR_DATE)} — belanja campuran di{' '}
            {region.markets.length} sumber menghemat{' '}
            <strong className="num">
              <AnimatedNumber value={basket.splitSavingsVsWorst} format={formatRp} />
            </strong>{' '}
            dibanding membeli seluruh {basket.itemCount} item di {basket.worstSingleMarket.marketName}.
          </p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn" onClick={() => onNavigate('list')}>
            Lihat Daftar Harga
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('basket')}>
            Atur Keranjang
          </button>
        </div>
      </header>

      {/* 4 KPI Cards (Quantro: 1 Dark Featured + 3 White cards with gradient SVG sparklines) */}
      <section className="kpi-grid" aria-label="Indikator harga utama">
        {/* Card 1: Dark Featured #1C1C1E */}
        <article className="kpi-card dark">
          <div className="kpi-card-top">
            <span className="kpi-card-label">Total Keranjang</span>
            <ShoppingBag size={15} className="kpi-card-glyph" aria-hidden="true" />
          </div>
          <div className="kpi-card-value">
            <AnimatedNumber value={basket.bestTotal} format={formatRp} />
          </div>
          <div className="kpi-card-sub">
            <span className={basketDelta <= 0 ? 'pos-dark' : ''}>
              {formatSignedRp(basketDelta)} ({formatPct(basketDeltaPct)})
            </span>
            <span>vs {windowLabel}</span>
          </div>
          <Sparkline values={sparkTotal} color="#F5A623" fillOpacity={0.34} />
        </article>

        {/* Card 2: White — Potensi Hemat */}
        <article className="kpi-card">
          <div className="kpi-card-top">
            <span className="kpi-card-label">Potensi Hemat</span>
            <PiggyBank size={15} className="kpi-card-glyph" aria-hidden="true" />
          </div>
          <div className="kpi-card-value emerald">
            <AnimatedNumber value={basket.splitSavingsVsWorst} format={formatRp} />
          </div>
          <div className="kpi-card-sub">
            <span>vs belanja 100% di {basket.worstSingleMarket.shortName}</span>
          </div>
          <Sparkline values={sparkSavings} color="#FB923C" fillOpacity={0.26} />
        </article>

        {/* Card 3: White — Pergerakan Komoditas */}
        <article className="kpi-card">
          <div className="kpi-card-top">
            <span className="kpi-card-label">Pergerakan Komoditas</span>
            <Activity size={15} className="kpi-card-glyph" aria-hidden="true" />
          </div>
          <div className="kpi-card-value">
            {droppingCount} turun · {risingCount} naik
          </div>
          <div className="kpi-card-sub">
            <span>dari {snapshots.length} komoditas vs {windowLabel}</span>
          </div>
          <Sparkline values={sparkMove} color="#EAB308" fillOpacity={0.25} />
        </article>

        {/* Card 4: White — Sinyal Beli Terbaik */}
        <article
          className="kpi-card"
          style={{ cursor: 'pointer' }}
          onClick={() => onOpenDetail(topBuy.id)}
        >
          <div className="kpi-card-top">
            <span className="kpi-card-label">Sinyal Beli Terbaik</span>
            <Sparkles size={15} className="kpi-card-glyph" aria-hidden="true" />
          </div>
          <div className="kpi-card-value">{topBuy.name}</div>
          <div className="kpi-card-sub">
            <span className="positive" style={{ fontWeight: 700 }}>
              {formatPct(topBuy.vsAvg30dPct)}
            </span>
            <span>vs rata-rata 30 hari</span>
          </div>
          <Sparkline values={sparkTopBuy} color="#FDBA74" fillOpacity={0.38} />
        </article>
      </section>

      {/* Middle Section: 12-Column Grid (8 + 4) */}
      <section className="quantro-mid-grid">
        {/* Column 8: Tren Biaya Keranjang */}
        <article className="q-card col-8">
          <div className="q-card-head">
            <div>
              <h2 className="q-card-title">Tren Biaya Keranjang</h2>
              <p className="q-card-sub">
                Dihitung dari {basket.itemCount} item aktif × harga riil harian di {region.name}
              </p>
            </div>
            <div className="chart-controls-row">
              <SlidingSegmented
                options={[
                  { value: 'best' as const, label: 'Termurah' },
                  { value: 'compare' as const, label: 'Bandingkan' },
                ]}
                value={chartMode}
                onChange={setChartMode}
                ariaLabel="Mode perbandingan grafik"
              />
              <SlidingSegmented
                options={[
                  { value: 7 as RangeDays, label: '7H' },
                  { value: 14 as RangeDays, label: '14H' },
                  { value: 30 as RangeDays, label: '30H' },
                ]}
                value={rangeDays}
                onChange={onChangeRange}
                ariaLabel="Rentang hari grafik"
              />
            </div>
          </div>

          <div className="chart-headline">
            <strong>
              <AnimatedNumber value={basket.bestTotal} format={formatRp} />
            </strong>
            <span
              className={chartDiff <= 0 ? 'positive' : 'negative'}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              {chartDiff <= 0 ? <TrendingDown size={14} /> : <TrendingUp size={14} />}
              {formatSignedRp(chartDiff)} ({formatPct(chartDiffPct)}) dalam {rangeDays} hari
            </span>
          </div>

          <div className="q-card-body" style={{ paddingBottom: 14 }}>
            <InteractiveLineChart
              dates={chartSlice.map((d) => d.date)}
              series={chartSeries}
              referenceLine={
                chartMode === 'best' && basket.avg30dTotal > 0
                  ? { value: basket.avg30dTotal, label: 'Rata-rata 30H' }
                  : undefined
              }
              height={262}
              pinLatestTooltip
              ariaLabel={`Grafik tren biaya keranjang ${rangeDays} hari`}
            />
          </div>

          <div className="q-card-foot">
            <div className="chart-legend">
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: '#F5A623' }} />
                Kombinasi termurah
              </span>
              {chartMode === 'compare' ? (
                <span className="legend-item">
                  <span className="legend-swatch" style={{ background: '#27272A' }} />
                  Pasar termahal
                </span>
              ) : (
                <span className="legend-item">
                  <span className="legend-swatch dashed" />
                  Rata-rata 30 hari
                </span>
              )}
            </div>
            <button type="button" className="text-btn" onClick={() => onNavigate('history')}>
              Analisis penuh <span className="arrow-shift">→</span>
            </button>
          </div>
        </article>

        {/* Column 4: Peluang Hemat Hari Ini + Donut Chart SVG */}
        <article className="q-card col-4">
          <div className="q-card-head">
            <div>
              <h2 className="q-card-title">Peluang Hemat Hari Ini</h2>
              <p className="q-card-sub">Kontribusi hemat vs rata-rata 30H</p>
            </div>
          </div>

          <div className="q-card-body">
            <div className="donut-layout">
              <DonutChart
                segments={donutSegments}
                centerLabel="Potensi hemat"
                centerValue={formatRp(basket.splitSavingsVsWorst)}
              />

              <div className="opp-list">
                {opportunities.map((item, idx) => {
                  const pctWidth =
                    item.vsAvg30dPct < 0
                      ? Math.max(10, (Math.abs(item.vsAvg30dPct) / maxAbsOpp) * 100)
                      : 6
                  const barColor = DONUT_COLORS[idx % DONUT_COLORS.length]
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="opp-item"
                      onClick={() => onOpenDetail(item.id)}
                    >
                      <div className="opp-row-top">
                        <span className="opp-name">
                          <span
                            className="opp-dot"
                            style={{ background: barColor }}
                            aria-hidden="true"
                          />
                          {item.name}
                        </span>
                        <span
                          className={`opp-pct ${item.vsAvg30dPct <= 0 ? 'positive' : 'negative'}`}
                        >
                          {formatPct(item.vsAvg30dPct)}
                        </span>
                      </div>
                      <div className="opp-bar-track" aria-hidden="true">
                        <div
                          className="opp-bar-fill"
                          style={{ width: `${pctWidth}%`, background: barColor }}
                        />
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* Bottom Section: 3-Column Grid */}
      <section className="quantro-bottom-grid">
        {/* Card 1: Daftar Harga Populer */}
        <article className="q-card">
          <div className="q-card-head">
            <div>
              <h2 className="q-card-title">Daftar Harga Populer</h2>
              <p className="q-card-sub">Komoditas utama di {region.name}</p>
            </div>
            <button type="button" className="text-btn" onClick={() => onNavigate('list')}>
              Semua <span className="arrow-shift">→</span>
            </button>
          </div>
          <div className="q-card-body">
            <div className="popular-list">
              {popularItems.map((item) => {
                const { Icon, cls } = commodityIcon(item.id)
                const isDown = item.change7dPct <= 0
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="popular-row"
                    onClick={() => onOpenDetail(item.id)}
                  >
                    <span className={`round-icon ${cls}`} aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <div className="popular-info">
                      <div className="popular-name">{item.name}</div>
                      <div className="popular-sub">
                        {item.bestMarketName} · per {item.unit}
                      </div>
                    </div>
                    <div className="popular-price-col">
                      <span className="popular-price">{formatRp(item.bestPrice)}</span>
                      <span className={`pill ${isDown ? 'pill-positive' : 'pill-negative'}`}>
                        {formatPct(item.change7dPct)}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </article>

        {/* Card 2: Pasar & Toko Terdekat */}
        <article className="q-card">
          <div className="q-card-head">
            <div>
              <h2 className="q-card-title">Pasar & Toko Terdekat</h2>
              <p className="q-card-sub">Status indeks harga hari ini</p>
            </div>
            <button type="button" className="text-btn" onClick={() => onNavigate('markets')}>
              Bandingkan <span className="arrow-shift">→</span>
            </button>
          </div>
          <div className="q-card-body">
            <div className="popular-list">
              {region.markets.map((m, idx) => {
                const stat = basket.marketTotals.find((b) => b.marketId === m.id)
                const isCheapest = basket.bestSingleMarket?.marketId === m.id
                const pastel = PASTEL_STYLES[idx % PASTEL_STYLES.length]
                const statusLabel = isCheapest ? 'Termurah' : idx === 1 ? 'Stabil' : 'Selesai'
                const statusClass = isCheapest
                  ? 'pill-positive'
                  : idx === 1
                  ? 'pill-warning'
                  : 'pill-neutral'

                return (
                  <button
                    key={m.id}
                    type="button"
                    className="popular-row"
                    onClick={() => onNavigate('markets')}
                  >
                    <span
                      className="round-icon"
                      style={{ color: pastel.color }}
                      aria-hidden="true"
                    >
                      {initials(m.name)}
                    </span>
                    <div className="popular-info">
                      <div className="popular-name">{m.name}</div>
                      <div className="popular-sub">
                        {m.area} · {m.openHours}
                      </div>
                    </div>
                    <div className="popular-price-col">
                      <span className="popular-price">
                        {stat ? formatRp(stat.total) : 'Rp0'}
                      </span>
                      <span className={`pill ${statusClass}`}>{statusLabel}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="q-card-foot">
            <span>{region.markets.length} sumber harga aktif terpantau</span>
            <span className="num" style={{ fontWeight: 600, color: 'var(--text)' }}>
              {snapshots.length} SKU
            </span>
          </div>
        </article>

        {/* Card 3: Peta Wilayah Surabaya */}
        <article className="q-card">
          <div className="q-card-head">
            <div>
              <h2 className="q-card-title">Peta Wilayah {region.name}</h2>
              <p className="q-card-sub">Sebaran sumber pantauan harga</p>
            </div>
          </div>
          <div className="q-card-body">
            <RegionMapCard
              region={region}
              onOpenMarkets={() => onNavigate('markets')}
            />
          </div>
        </article>
      </section>
    </div>
  )
}
