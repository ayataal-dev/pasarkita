import { CheckCircle2, Clock, MapPin } from 'lucide-react'
import { AnimatedNumber } from '../components/Motion'
import { type BasketAnalytics, formatPct, formatRp, formatSignedRp } from '../data/analytics'
import { REGION_MAP } from '../data/marketData'
import type { CommoditySnapshot, RegionId, ViewId } from '../types'

interface MarketsViewProps {
  regionId: RegionId
  snapshots: CommoditySnapshot[]
  basket: BasketAnalytics
  onOpenDetail: (id: string) => void
  onNavigate: (view: ViewId) => void
}

export function MarketsView({
  regionId,
  snapshots,
  basket,
  onOpenDetail,
  onNavigate,
}: MarketsViewProps) {
  const region = REGION_MAP[regionId]
  const maxBar = Math.max(
    1,
    basket.bestTotal,
    ...basket.marketTotals.map((m) => m.total),
  )

  return (
    <div className="view-stack">
      <header className="page-header">
        <div className="page-header-left">
          <div className="breadcrumb">
            <span>Pasar & toko</span>
            <span>/</span>
            <span>{region.name}</span>
          </div>
          <h1>Perbandingan pasar & optimasi belanja</h1>
          <p className="page-subtitle">
            Bandingkan total biaya keranjang Anda ({basket.itemCount} item) jika dibeli seluruhnya di satu tempat vs strategi belanja campuran.
          </p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn" onClick={() => onNavigate('basket')}>
            Ubah isi keranjang
          </button>
        </div>
      </header>

      {/* Split Shopping Comparison Bar Panel */}
      <section className="panel">
        <div className="panel-head">
          <div className="panel-title-wrap">
            <h2 className="panel-title">Simulasi total biaya keranjang</h2>
            <p className="panel-sub">
              {basket.itemCount > 0
                ? `Hemat ${formatRp(basket.splitSavingsVsWorst)} (${formatPct((basket.splitSavingsVsWorst / Math.max(1, basket.worstSingleMarketTotal)) * 100, false)}) dibanding toko termahal`
                : 'Keranjang masih kosong'}
            </p>
          </div>
        </div>
        <div className="panel-body">
          {basket.itemCount === 0 ? (
            <div className="empty-state">
              <strong>Belum ada item di keranjang</strong>
              <p>Tambahkan kebutuhan pokok di halaman Keranjang untuk menghitung perbandingan antar pasar.</p>
              <button type="button" className="btn btn-primary" onClick={() => onNavigate('basket')}>
                Buka keranjang
              </button>
            </div>
          ) : (
            <div className="market-bar-list">
              {/* Optimal mixed basket */}
              <div className="market-bar-row">
                <div className="market-bar-top">
                  <span style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <CheckCircle2 size={15} className="positive" />
                    Strategi campuran (termurah per item)
                  </span>
                  <span className="num" style={{ fontWeight: 600 }}>
                    <AnimatedNumber value={basket.bestTotal} format={formatRp} />{' '}
                    <span className="positive" style={{ fontWeight: 500, fontSize: 12.5 }}>
                      Optimum
                    </span>
                  </span>
                </div>
                <div className="market-bar-track">
                  <div
                    className="market-bar-fill best"
                    style={{ width: `${(basket.bestTotal / maxBar) * 100}%` }}
                  />
                </div>
              </div>

              {/* Single-market totals */}
              {basket.marketTotals
                .slice()
                .sort((a, b) => a.total - b.total)
                .map((m, idx) => (
                  <div className="market-bar-row" key={m.marketId}>
                    <div className="market-bar-top">
                      <span>
                        100% di <strong style={{ fontWeight: 500 }}>{m.marketName}</strong>{' '}
                        <span className="muted" style={{ fontSize: 12.5 }}>
                          · termurah untuk {m.winsCount} item
                        </span>
                      </span>
                      <span className="num">
                        <strong>
                          <AnimatedNumber value={m.total} format={formatRp} />
                        </strong>{' '}
                        <span className="muted" style={{ fontSize: 12.5 }}>
                          {m.diffFromBest === 0
                            ? '(sama)'
                            : `(${formatSignedRp(m.diffFromBest)})`}
                        </span>
                      </span>
                    </div>
                    <div className="market-bar-track">
                      <div
                        className="market-bar-fill"
                        style={{
                          width: `${(m.total / maxBar) * 100}%`,
                          animationDelay: `${(idx + 1) * 90}ms`,
                        }}
                      />
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </section>

      {/* 3 Market cards */}
      <section className="grid-markets">
        {region.markets.map((m) => {
          const stat = basket.marketTotals.find((b) => b.marketId === m.id)!
          const allWins = snapshots.filter((s) => s.bestMarketId === m.id)
          const isBestSingle = basket.bestSingleMarket?.marketId === m.id
          return (
            <article className="panel panel-interactive" key={m.id}>
              <div className="market-card-body">
                <div className="market-card-head">
                  <div>
                    <h3 className="market-card-title">{m.name}</h3>
                    <div className="market-card-sub">{m.kind}</div>
                  </div>
                  {isBestSingle && basket.itemCount > 0 && (
                    <span className="pill pill-positive">1-stop termurah</span>
                  )}
                </div>

                <div>
                  <div className="kpi-label">Total keranjang</div>
                  <div className="market-card-total">
                    <AnimatedNumber value={stat.total} format={formatRp} />
                  </div>
                  <div className="kpi-meta">
                    <span>Termurah untuk {allWins.length} dari {snapshots.length} komoditas</span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, color: 'var(--muted)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={13} /> {m.area}, {region.province}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={13} /> {m.openHours}
                  </span>
                </div>

                <div style={{ borderTop: '1px solid var(--rule)', paddingTop: 11, marginTop: 'auto' }}>
                  <div className="kpi-label" style={{ marginBottom: 6 }}>
                    Unggul pada komoditas
                  </div>
                  {allWins.length === 0 ? (
                    <div className="faint" style={{ fontSize: 13 }}>
                      Tidak ada komoditas termurah hari ini.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      {allWins.slice(0, 5).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onOpenDetail(item.id)}
                          style={{
                            border: 0,
                            background: 'transparent',
                            padding: '4px 6px',
                            margin: '0 -6px',
                            borderRadius: 6,
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 13.5,
                            textAlign: 'left',
                            transition: 'background-color 140ms ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--raised)'
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent'
                          }}
                        >
                          <span>{item.name}</span>
                          <span className="num positive" style={{ fontWeight: 500 }}>
                            {formatRp(item.bestPrice)}
                          </span>
                        </button>
                      ))}
                      {allWins.length > 5 && (
                        <span className="faint" style={{ fontSize: 12.5, paddingTop: 2 }}>
                          +{allWins.length - 5} komoditas lainnya
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </section>
    </div>
  )
}
