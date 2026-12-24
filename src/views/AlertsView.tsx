import { useState } from 'react'
import { Bell, Bookmark, Plus, Trash2 } from 'lucide-react'
import { formatPct, formatRp, formatSignedRp, getTriggeredAlerts } from '../data/analytics'
import { REGION_MAP } from '../data/marketData'
import type { CommoditySnapshot, PriceAlert, RegionId } from '../types'

interface AlertsViewProps {
  regionId: RegionId
  snapshots: CommoditySnapshot[]
  alerts: PriceAlert[]
  watchlist: string[]
  onCreateAlert: (commodityId: string, targetPrice: number) => void
  onToggleAlert: (alertId: string) => void
  onDeleteAlert: (alertId: string) => void
  onToggleWatch: (commodityId: string) => void
  onOpenDetail: (id: string) => void
}

export function AlertsView({
  regionId,
  snapshots,
  alerts,
  watchlist,
  onCreateAlert,
  onToggleAlert,
  onDeleteAlert,
  onToggleWatch,
  onOpenDetail,
}: AlertsViewProps) {
  const [selectedCommodity, setSelectedCommodity] = useState(snapshots[0]?.id ?? '')
  const [targetInput, setTargetInput] = useState(() => {
    const first = snapshots[0]
    return first ? String(Math.round((first.bestPrice * 0.95) / 100) * 100) : ''
  })

  const region = REGION_MAP[regionId]
  const evaluated = getTriggeredAlerts(alerts, snapshots)
  const triggeredCount = evaluated.filter((e) => e.triggered).length
  const watchedItems = snapshots.filter((s) => watchlist.includes(s.id))

  const handleCommodityChange = (id: string) => {
    setSelectedCommodity(id)
    const found = snapshots.find((s) => s.id === id)
    if (found) {
      setTargetInput(String(Math.round((found.bestPrice * 0.95) / 100) * 100))
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const num = Number(targetInput.replace(/[^\d]/g, ''))
    if (!selectedCommodity || !Number.isFinite(num) || num <= 0) return
    onCreateAlert(selectedCommodity, num)
  }

  return (
    <div className="view-stack">
      <header className="page-header">
        <div className="page-header-left">
          <div className="breadcrumb">
            <span>Peringatan harga</span>
            <span>/</span>
            <span>{region.name}</span>
          </div>
          <h1>Peringatan target & pantauan</h1>
          <p className="page-subtitle">
            {triggeredCount > 0
              ? `${triggeredCount} target harga sudah tercapai hari ini di wilayah ${region.name}.`
              : `Pantau ${alerts.length} target harga aktif. Anda akan melihat penanda saat harga turun menyentuh target.`}
          </p>
        </div>
      </header>

      <div className="grid-analytics">
        {/* Alerts table */}
        <section className="panel">
          <div className="panel-head">
            <div className="panel-title-wrap">
              <h2 className="panel-title">Daftar target harga</h2>
              <p className="panel-sub">{alerts.length} aturan tersimpan di perangkat ini</p>
            </div>
          </div>

          {evaluated.length === 0 ? (
            <div style={{ padding: '0 20px 20px' }}>
              <div className="empty-state">
                <Bell size={20} className="muted" />
                <strong>Belum ada peringatan harga</strong>
                <p>Tambahkan target harga di formulir samping agar waktu beli terbaik tidak terlewat.</p>
              </div>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Komoditas</th>
                    <th className="num">Target</th>
                    <th className="num">Saat ini</th>
                    <th>Status</th>
                    <th className="num">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluated.map(({ alert, snapshot, triggered, gap }) => (
                    <tr
                      key={alert.id}
                      className="clickable-row"
                      onClick={() => onOpenDetail(snapshot.id)}
                    >
                      <td>
                        <div style={{ fontWeight: 500 }}>{snapshot.name}</div>
                        <div className="muted" style={{ fontSize: 12.5 }}>
                          {snapshot.bestMarketName}
                        </div>
                      </td>
                      <td className="num">{formatRp(alert.targetPrice)}</td>
                      <td className="num">
                        <div style={{ fontWeight: 500 }}>{formatRp(snapshot.bestPrice)}</div>
                        <div
                          className={gap <= 0 ? 'positive' : 'muted'}
                          style={{ fontSize: 12.5 }}
                        >
                          {gap <= 0 ? 'Di bawah target' : `${formatSignedRp(gap)} lagi`}
                        </div>
                      </td>
                      <td>
                        {!alert.active ? (
                          <span className="pill pill-neutral">Dijeda</span>
                        ) : triggered ? (
                          <span className="pill pill-positive">Tercapai</span>
                        ) : (
                          <span className="pill pill-warning">Menunggu</span>
                        )}
                      </td>
                      <td className="num" onClick={(e) => e.stopPropagation()}>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onToggleAlert(alert.id)}
                          >
                            {alert.active ? 'Jeda' : 'Aktifkan'}
                          </button>
                          <button
                            type="button"
                            className="mini-icon-btn"
                            aria-label={`Hapus peringatan ${snapshot.name}`}
                            onClick={() => onDeleteAlert(alert.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Create new alert form */}
        <section className="panel" style={{ alignSelf: 'start' }}>
          <div className="panel-head">
            <div className="panel-title-wrap">
              <h2 className="panel-title">Buat peringatan baru</h2>
              <p className="panel-sub">Tandai saat harga turun ke angka ideal Anda</p>
            </div>
          </div>
          <form className="panel-body" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label htmlFor="alert-commodity">Komoditas</label>
              <select
                id="alert-commodity"
                className="select input-lg"
                value={selectedCommodity}
                onChange={(e) => handleCommodityChange(e.target.value)}
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (saat ini {formatRp(s.bestPrice)}/{s.unit})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="alert-target">Target harga maksimum (Rp)</label>
              <input
                id="alert-target"
                type="number"
                min={100}
                step={100}
                className="input input-lg"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ height: 40 }}>
              <Plus size={15} /> Tambah peringatan
            </button>
          </form>
        </section>
      </div>

      {/* Watchlist section */}
      <section className="panel">
        <div className="panel-head">
          <div className="panel-title-wrap">
            <h2 className="panel-title">Komoditas yang dipantau ({watchedItems.length})</h2>
            <p className="panel-sub">Daftar cepat komoditas prioritas Anda</p>
          </div>
        </div>
        {watchedItems.length === 0 ? (
          <div style={{ padding: '0 20px 20px' }}>
            <div className="empty-state">
              <Bookmark size={18} className="muted" />
              <strong>Belum ada item yang dipantau</strong>
              <p>Klik ikon bookmark di halaman Daftar harga atau Ringkasan untuk menyimpannya di sini.</p>
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Komoditas</th>
                  <th>Pasar termurah</th>
                  <th className="num">Harga terbaik</th>
                  <th className="num">Vs rata-rata 30H</th>
                  <th className="num">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {watchedItems.map((item) => (
                  <tr
                    key={item.id}
                    className="clickable-row"
                    onClick={() => onOpenDetail(item.id)}
                  >
                    <td>
                      <span className="code-tag" style={{ marginRight: 8 }}>{item.code}</span>
                      <span style={{ fontWeight: 500 }}>{item.name}</span>
                    </td>
                    <td className="muted">{item.bestMarketName}</td>
                    <td className="num price-best">
                      {formatRp(item.bestPrice)}
                      <span className="faint" style={{ fontWeight: 400 }}>/{item.unit}</span>
                    </td>
                    <td
                      className={`num ${
                        item.vsAvg30dPct < -0.05
                          ? 'positive'
                          : item.vsAvg30dPct > 0.05
                          ? 'negative'
                          : 'muted'
                      }`}
                    >
                      {formatPct(item.vsAvg30dPct)}
                    </td>
                    <td className="num" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onToggleWatch(item.id)}
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
