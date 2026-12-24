import { useCallback, useEffect, useState } from 'react'
import { Bell, Bookmark, Minus, Plus, X } from 'lucide-react'
import { InteractiveLineChart, RangeBullet } from './Charts'
import { AnimatedNumber, SlidingSegmented } from './Motion'
import {
  formatPct,
  formatQty,
  formatRp,
  formatSignedRp,
} from '../data/analytics'
import { REGION_MAP } from '../data/marketData'
import type {
  BasketItem,
  CommoditySnapshot,
  RangeDays,
  RegionId,
} from '../types'

interface DetailDrawerProps {
  snapshot: CommoditySnapshot | null
  regionId: RegionId
  basketItem?: BasketItem
  isWatched: boolean
  onClose: () => void
  onToggleWatch: (id: string) => void
  onUpdateBasket: (id: string, qty: number, enabled: boolean) => void
  onCreateAlert: (id: string, targetPrice: number) => void
  onOpenHistory: (id: string) => void
}

const CHART_COLORS = ['#F5A623', '#EA580C', '#27272A']

export function DetailDrawer({
  snapshot,
  regionId,
  basketItem,
  isWatched,
  onClose,
  onToggleWatch,
  onUpdateBasket,
  onCreateAlert,
  onOpenHistory,
}: DetailDrawerProps) {
  const [range, setRange] = useState<RangeDays>(14)
  const [alertPrice, setAlertPrice] = useState<string>('')
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    if (snapshot) {
      setClosing(false)
      const suggested = Math.max(100, Math.round((snapshot.bestPrice * 0.95) / 100) * 100)
      setAlertPrice(String(suggested))
    }
  }, [snapshot?.id])

  const requestClose = useCallback(() => {
    setClosing(true)
    window.setTimeout(() => {
      setClosing(false)
      onClose()
    }, 200)
  }, [onClose])

  useEffect(() => {
    if (!snapshot) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [snapshot, requestClose])

  if (!snapshot) return null

  const region = REGION_MAP[regionId]
  const slice = snapshot.history.slice(-range)
  const inBasket = Boolean(basketItem?.enabled && basketItem.qty > 0)
  const qty = basketItem?.qty ?? 0

  const signalPillClass =
    snapshot.signal === 'buy'
      ? 'pill-positive'
      : snapshot.signal === 'wait'
      ? 'pill-negative'
      : 'pill-neutral'

  const signalLabel =
    snapshot.signal === 'buy'
      ? 'Waktu beli baik'
      : snapshot.signal === 'wait'
      ? 'Tunda bila bisa'
      : 'Harga stabil'

  const handleAlertSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const num = Number(alertPrice.replace(/[^\d]/g, ''))
    if (!Number.isFinite(num) || num <= 0) return
    onCreateAlert(snapshot.id, num)
  }

  return (
    <div
      className={`drawer-overlay ${closing ? 'closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Detail harga ${snapshot.name}`}
      onClick={requestClose}
    >
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="code-tag">{snapshot.code}</span>
              <span className="muted" style={{ fontSize: 12.5 }}>
                {snapshot.category}
              </span>
              <span className={`pill ${signalPillClass}`}>{signalLabel}</span>
            </div>
            <h2>{snapshot.name}</h2>
            <div className="muted" style={{ fontSize: 13 }}>
              Termurah di{' '}
              <strong style={{ color: 'var(--text)', fontWeight: 500 }}>
                {snapshot.bestMarketName}
              </strong>{' '}
              · per {snapshot.unit}
            </div>
          </div>
          <button
            type="button"
            className="mini-icon-btn"
            onClick={requestClose}
            aria-label="Tutup panel detail"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Headline price summary */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 12,
              padding: '15px 16px',
              background: 'var(--raised)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-card)',
            }}
          >
            <div>
              <div className="kpi-label">Harga terbaik hari ini</div>
              <div className="kpi-value" style={{ fontSize: 24, marginTop: 2 }}>
                <AnimatedNumber value={snapshot.bestPrice} format={formatRp} />
              </div>
              <div className="kpi-meta">
                <span className={snapshot.change7d < 0 ? 'positive' : snapshot.change7d > 0 ? 'negative' : 'muted'}>
                  {formatPct(snapshot.change7dPct)}
                </span>
                <span>vs 7 hari lalu</span>
              </div>
            </div>
            <div>
              <div className="kpi-label">Selisih antar pasar</div>
              <div className="kpi-value" style={{ fontSize: 24, marginTop: 2 }}>
                <AnimatedNumber value={snapshot.spread} format={formatRp} />
              </div>
              <div className="kpi-meta">
                <span>
                  {formatPct(snapshot.spreadPct, false)} dari harga tertinggi
                </span>
              </div>
            </div>
          </div>

          {/* Trend note & signal */}
          <div className="signal-banner" style={{ padding: '13px 15px' }}>
            <div className="signal-banner-body">
              <p className="signal-banner-title">{snapshot.signalReason}</p>
              <p className="signal-banner-text">{snapshot.trendNote}</p>
            </div>
          </div>

          {/* 30-day range bullet */}
          <div>
            <h3 className="drawer-section-title">Posisi dalam rentang 30 hari</h3>
            <RangeBullet
              min={snapshot.min30d}
              max={snapshot.max30d}
              avg={snapshot.avg30d}
              current={snapshot.bestPrice}
            />
          </div>

          {/* Multi-market price breakdown */}
          <div>
            <h3 className="drawer-section-title">
              Harga per sumber di {region.name}
            </h3>
            {region.markets
              .slice()
              .sort((a, b) => snapshot.marketPrices[a.id] - snapshot.marketPrices[b.id])
              .map((m) => {
                const price = snapshot.marketPrices[m.id]
                const isBest = m.id === snapshot.bestMarketId
                const diff = price - snapshot.bestPrice
                return (
                  <div
                    key={m.id}
                    className={`market-compare-row ${isBest ? 'best' : ''}`}
                  >
                    <div>
                      <div style={{ fontWeight: 500, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {m.name}
                        {isBest && (
                          <span className="pill pill-positive">Termurah</span>
                        )}
                      </div>
                      <div className="muted" style={{ fontSize: 12.5 }}>
                        {m.kind} · {m.openHours}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div
                        className={`num ${isBest ? 'price-best' : ''}`}
                        style={{ fontSize: 14, fontWeight: 600 }}
                      >
                        {formatRp(price)}
                      </div>
                      <div className="muted num" style={{ fontSize: 12 }}>
                        {isBest ? 'Terendah' : `${formatSignedRp(diff)} /${snapshot.unit}`}
                      </div>
                    </div>
                  </div>
                )
              })}
          </div>

          {/* Trend chart */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 }}>
              <h3 className="drawer-section-title" style={{ margin: 0 }}>
                Riwayat harga pasar
              </h3>
              <SlidingSegmented
                options={[
                  { value: 7 as RangeDays, label: '7H' },
                  { value: 14 as RangeDays, label: '14H' },
                  { value: 30 as RangeDays, label: '30H' },
                ]}
                value={range}
                onChange={setRange}
                ariaLabel="Rentang waktu detail"
              />
            </div>
            <div className="chart-legend" style={{ marginBottom: 8 }}>
              {region.markets.map((m, i) => (
                <span className="legend-item" key={m.id}>
                  <span className="legend-swatch" style={{ background: CHART_COLORS[i] }} />
                  {m.shortName}
                </span>
              ))}
            </div>
            <InteractiveLineChart
              dates={slice.map((d) => d.date)}
              series={region.markets.map((m, i) => ({
                id: m.id,
                label: m.shortName,
                color: CHART_COLORS[i],
                values: slice.map((d) => d.prices[m.id]),
              }))}
              height={196}
              showArea={false}
              ariaLabel={`Grafik harga ${snapshot.name} selama ${range} hari`}
            />
            <div style={{ marginTop: 8, textAlign: 'right' }}>
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  onOpenHistory(snapshot.id)
                  requestClose()
                }}
              >
                Buka tabel riwayat lengkap <span className="arrow-shift">→</span>
              </button>
            </div>
          </div>

          {/* Basket & Watchlist actions */}
          <div
            style={{
              padding: '15px 16px',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-card)',
              display: 'flex',
              flexDirection: 'column',
              gap: 13,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <div style={{ fontWeight: 500, fontSize: 13.5 }}>Keranjang belanja</div>
                <div className="muted" style={{ fontSize: 12.5 }}>
                  {inBasket
                    ? `${formatQty(qty)} ${snapshot.unit} · ${formatRp(Math.round(qty * snapshot.bestPrice))}`
                    : 'Belum masuk keranjang'}
                </div>
              </div>
              {inBasket ? (
                <div className="stepper">
                  <button
                    type="button"
                    aria-label="Kurangi jumlah"
                    onClick={() => {
                      const next = Math.max(0, Math.round((qty - snapshot.qtyStep) * 100) / 100)
                      onUpdateBasket(snapshot.id, next, next > 0)
                    }}
                  >
                    <Minus size={14} />
                  </button>
                  <span>{formatQty(qty)}</span>
                  <button
                    type="button"
                    aria-label="Tambah jumlah"
                    onClick={() => {
                      const next = Math.round((qty + snapshot.qtyStep) * 100) / 100
                      onUpdateBasket(snapshot.id, next, true)
                    }}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    onUpdateBasket(
                      snapshot.id,
                      qty > 0 ? qty : snapshot.qtyStep >= 1 ? 1 : snapshot.qtyStep * 2,
                      true,
                    )
                  }
                >
                  <Plus size={14} /> Tambah
                </button>
              )}
            </div>

            <div style={{ borderTop: '1px solid var(--rule)', paddingTop: 13, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 13.5, fontWeight: 500 }}>Daftar pantauan</span>
              <button
                type="button"
                className={`btn btn-sm ${isWatched ? 'btn-primary' : ''}`}
                onClick={() => onToggleWatch(snapshot.id)}
              >
                <Bookmark size={14} fill={isWatched ? 'currentColor' : 'none'} />
                {isWatched ? 'Dipantau' : 'Pantau'}
              </button>
            </div>
          </div>

          {/* Quick alert creator */}
          <form
            onSubmit={handleAlertSubmit}
            style={{
              padding: '15px 16px',
              background: 'var(--raised)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-card)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 500, fontSize: 13.5 }}>
              <Bell size={14} className="muted" />
              Pasang peringatan harga
            </div>
            <div className="muted" style={{ fontSize: 12.5 }}>
              Tandai bila harga terbaik turun mencapai atau di bawah target (Rp/{snapshot.unit}).
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="number"
                min={100}
                step={100}
                className="input"
                style={{ flex: 1 }}
                value={alertPrice}
                onChange={(e) => setAlertPrice(e.target.value)}
                aria-label="Target harga rupiah"
              />
              <button type="submit" className="btn btn-primary">
                Simpan
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
