import { useMemo } from 'react'
import { Copy, Minus, Plus, RotateCcw } from 'lucide-react'
import { AnimatedNumber } from '../components/Motion'
import { type BasketAnalytics, formatQty, formatRp } from '../data/analytics'
import { REGION_MAP } from '../data/marketData'
import type { BasketItem, CommoditySnapshot, RegionId } from '../types'

interface BasketViewProps {
  regionId: RegionId
  snapshots: CommoditySnapshot[]
  basket: BasketItem[]
  analytics: BasketAnalytics
  onUpdateItem: (commodityId: string, qty: number, enabled: boolean) => void
  onResetBasket: () => void
  onCopyChecklist: (text: string) => void
  onOpenDetail: (id: string) => void
}

export function BasketView({
  regionId,
  snapshots,
  basket,
  analytics,
  onUpdateItem,
  onResetBasket,
  onCopyChecklist,
  onOpenDetail,
}: BasketViewProps) {
  const region = REGION_MAP[regionId]
  const basketMap = useMemo(
    () => new Map(basket.map((b) => [b.commodityId, b])),
    [basket],
  )

  const groupedByMarket = useMemo(() => {
    return region.markets
      .map((m) => {
        const items = analytics.enabledItems.filter(
          (row) => row.snapshot.bestMarketId === m.id,
        )
        const subtotal = items.reduce((acc, r) => acc + r.bestLineTotal, 0)
        return { market: m, items, subtotal }
      })
      .filter((g) => g.items.length > 0)
  }, [region.markets, analytics.enabledItems])

  const handleCopy = () => {
    const lines: string[] = [
      `Daftar Belanja PasarKita (${region.name})`,
      `Total estimasi termurah: ${formatRp(analytics.bestTotal)}`,
      '',
    ]
    groupedByMarket.forEach((g) => {
      lines.push(`${g.market.name} (${formatRp(g.subtotal)}):`)
      g.items.forEach((r) => {
        lines.push(
          `- ${r.snapshot.name}: ${formatQty(r.item.qty)} ${r.snapshot.unit} · ${formatRp(r.bestLineTotal)}`,
        )
      })
      lines.push('')
    })
    onCopyChecklist(lines.join('\n').trim())
  }

  return (
    <div className="view-stack">
      <header className="page-header">
        <div className="page-header-left">
          <div className="breadcrumb">
            <span>Keranjang</span>
            <span>/</span>
            <span>{region.name}</span>
          </div>
          <h1>Perencana keranjang belanja</h1>
          <p className="page-subtitle">
            Sesuaikan kebutuhan rutin Anda. Seluruh grafik tren, KPI penghematan, dan daftar belanja otomatis dihitung ulang dari angka ini.
          </p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn" onClick={onResetBasket}>
            <RotateCcw size={14} /> Reset default
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={analytics.itemCount === 0}
            onClick={handleCopy}
          >
            <Copy size={14} /> Salin daftar belanja
          </button>
        </div>
      </header>

      <section className="kpi-strip cols-3">
        <div className="kpi-cell">
          <span className="kpi-label">Total estimasi (termurah)</span>
          <strong className="kpi-value lead">
            <AnimatedNumber value={analytics.bestTotal} format={formatRp} />
          </strong>
          <span className="kpi-meta">{analytics.itemCount} item aktif dipilih</span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">
            Jika beli di {analytics.bestSingleMarket?.shortName ?? 'pasar tunggal'}
          </span>
          <strong className="kpi-value">
            <AnimatedNumber value={analytics.bestSingleMarketTotal} format={formatRp} />
          </strong>
          <span className="kpi-meta">
            {analytics.splitSavingsVsBestSingle > 0
              ? `Hemat ${formatRp(analytics.splitSavingsVsBestSingle)} bila dipisah`
              : 'Sama dengan kombinasi terbaik'}
          </span>
        </div>
        <div className="kpi-cell">
          <span className="kpi-label">Hemat dibanding termahal</span>
          <strong className="kpi-value positive">
            <AnimatedNumber value={analytics.splitSavingsVsWorst} format={formatRp} />
          </strong>
          <span className="kpi-meta">
            vs 100% di {analytics.worstSingleMarket?.marketName ?? 'pasar termahal'}
          </span>
        </div>
      </section>

      <div className="grid-analytics">
        {/* Editable items table */}
        <section className="panel">
          <div className="panel-head">
            <div className="panel-title-wrap">
              <h2 className="panel-title">Daftar komoditas</h2>
              <p className="panel-sub">Centang item yang ingin dimasukkan ke keranjang minggu ini</p>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 44 }}>Pilih</th>
                  <th>Komoditas</th>
                  <th>Jumlah</th>
                  <th className="num">Harga satuan</th>
                  <th className="num">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((s) => {
                  const entry = basketMap.get(s.id) ?? {
                    commodityId: s.id,
                    qty: s.qtyStep >= 1 ? 1 : s.qtyStep * 2,
                    enabled: false,
                  }
                  const checked = entry.enabled && entry.qty > 0
                  const subtotal = checked ? Math.round(entry.qty * s.bestPrice) : 0
                  return (
                    <tr key={s.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const nextEnabled = e.target.checked
                            const nextQty =
                              nextEnabled && entry.qty <= 0
                                ? s.qtyStep >= 1
                                  ? 1
                                  : s.qtyStep * 2
                                : entry.qty
                            onUpdateItem(s.id, nextQty, nextEnabled)
                          }}
                          aria-label={`Masukkan ${s.name} ke keranjang`}
                          style={{ width: 16, height: 16, accentColor: 'var(--amber)', cursor: 'pointer' }}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => onOpenDetail(s.id)}
                          style={{
                            border: 0,
                            background: 'transparent',
                            padding: 0,
                            textAlign: 'left',
                          }}
                        >
                          <div style={{ fontWeight: checked ? 500 : 400, color: checked ? 'var(--text)' : 'var(--muted)' }}>
                            {s.name}
                          </div>
                          <div className="muted" style={{ fontSize: 12.5 }}>
                            {s.bestMarketName}
                          </div>
                        </button>
                      </td>
                      <td>
                        <div className="stepper">
                          <button
                            type="button"
                            disabled={!checked}
                            aria-label={`Kurangi ${s.name}`}
                            onClick={() => {
                              const next = Math.max(
                                0,
                                Math.round((entry.qty - s.qtyStep) * 100) / 100,
                              )
                              onUpdateItem(s.id, next, next > 0)
                            }}
                          >
                            <Minus size={13} />
                          </button>
                          <span>{formatQty(entry.qty)}</span>
                          <button
                            type="button"
                            aria-label={`Tambah ${s.name}`}
                            onClick={() => {
                              const next = Math.round((entry.qty + s.qtyStep) * 100) / 100
                              onUpdateItem(s.id, next, true)
                            }}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                        <span className="faint" style={{ fontSize: 12.5, marginLeft: 7 }}>
                          {s.unit}
                        </span>
                      </td>
                      <td className="num muted">{formatRp(s.bestPrice)}</td>
                      <td className="num" style={{ fontWeight: checked ? 500 : 400 }}>
                        {checked ? formatRp(subtotal) : 'Rp0'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Grouped shopping checklist */}
        <section className="panel" style={{ alignSelf: 'start' }}>
          <div className="panel-head">
            <div className="panel-title-wrap">
              <h2 className="panel-title">Rencana belanja per pasar</h2>
              <p className="panel-sub">Dikelompokkan otomatis agar dapat harga terendah</p>
            </div>
          </div>
          <div className="panel-body">
            {groupedByMarket.length === 0 ? (
              <div className="empty-state">
                <strong>Keranjang kosong</strong>
                <p>Centang komoditas di samping untuk menyusun daftar belanja optimal.</p>
              </div>
            ) : (
              <div className="group-list">
                {groupedByMarket.map((g) => (
                  <div key={g.market.id}>
                    <div className="group-block-title">
                      <span>{g.market.name}</span>
                      <span className="num">{formatRp(g.subtotal)}</span>
                    </div>
                    {g.items.map((r) => (
                      <div className="group-item-row" key={r.snapshot.id}>
                        <span>
                          {r.snapshot.name}{' '}
                          <span className="muted">
                            ({formatQty(r.item.qty)} {r.snapshot.unit})
                          </span>
                        </span>
                        <span className="num muted">{formatRp(r.bestLineTotal)}</span>
                      </div>
                    ))}
                  </div>
                ))}
                <div
                  style={{
                    borderTop: '1px solid var(--border)',
                    paddingTop: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontWeight: 600,
                    fontSize: 15,
                  }}
                >
                  <span>Total keseluruhan</span>
                  <span className="num">
                    <AnimatedNumber value={analytics.bestTotal} format={formatRp} />
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
