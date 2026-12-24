import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Search, Store, X } from 'lucide-react'
import { formatRp } from '../data/analytics'
import { REGION_MAP } from '../data/marketData'
import type { CommoditySnapshot, RegionId, ViewId } from '../types'

interface CommandSearchProps {
  open: boolean
  onClose: () => void
  regionId: RegionId
  snapshots: CommoditySnapshot[]
  onSelectCommodity: (id: string) => void
  onSelectView: (view: ViewId) => void
}

const VIEW_SHORTCUTS: Array<{ id: ViewId; label: string; desc: string }> = [
  { id: 'overview', label: 'Ringkasan', desc: 'KPI keranjang & sinyal beli hari ini' },
  { id: 'list', label: 'Daftar harga', desc: 'Perbandingan lengkap 12 komoditas' },
  { id: 'markets', label: 'Pasar & toko', desc: 'Optimasi belanja antar pasar' },
  { id: 'basket', label: 'Keranjang belanja', desc: 'Atur jumlah & daftar belanja' },
  { id: 'history', label: 'Riwayat & tren', desc: 'Grafik harga harian 30 hari' },
  { id: 'alerts', label: 'Peringatan harga', desc: 'Kelola target harga & pantauan' },
  { id: 'settings', label: 'Pengaturan', desc: 'Wilayah, tampilan, dan ekspor CSV' },
]

type FlatResult =
  | { type: 'commodity'; id: string }
  | { type: 'market'; id: string }
  | { type: 'view'; id: ViewId }

export function CommandSearch({
  open,
  onClose,
  regionId,
  snapshots,
  onSelectCommodity,
  onSelectView,
}: CommandSearchProps) {
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const [closing, setClosing] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const region = REGION_MAP[regionId]

  const requestClose = useCallback(() => {
    setClosing(true)
    window.setTimeout(() => {
      setClosing(false)
      onClose()
    }, 150)
  }, [onClose])

  useEffect(() => {
    if (open) {
      setClosing(false)
      setQuery('')
      setActiveIdx(0)
      window.setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [open])

  const q = query.trim().toLowerCase()

  const matchedCommodities = useMemo(() => {
    if (!q) return snapshots.slice(0, 6)
    return snapshots.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.bestMarketName.toLowerCase().includes(q),
    )
  }, [q, snapshots])

  const matchedMarkets = useMemo(() => {
    if (!q) return region.markets
    return region.markets.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.area.toLowerCase().includes(q) ||
        m.kind.toLowerCase().includes(q),
    )
  }, [q, region.markets])

  const matchedViews = useMemo(() => {
    if (!q) return VIEW_SHORTCUTS.slice(0, 4)
    return VIEW_SHORTCUTS.filter(
      (v) => v.label.toLowerCase().includes(q) || v.desc.toLowerCase().includes(q),
    )
  }, [q])

  const flatResults: FlatResult[] = useMemo(() => {
    const out: FlatResult[] = []
    matchedCommodities.forEach((c) => out.push({ type: 'commodity', id: c.id }))
    matchedMarkets.forEach((m) => out.push({ type: 'market', id: m.id }))
    matchedViews.forEach((v) => out.push({ type: 'view', id: v.id }))
    return out
  }, [matchedCommodities, matchedMarkets, matchedViews])

  useEffect(() => {
    setActiveIdx(0)
  }, [query])

  const selectItem = useCallback(
    (item: FlatResult) => {
      if (item.type === 'commodity') onSelectCommodity(item.id)
      else if (item.type === 'market') onSelectView('markets')
      else onSelectView(item.id)
      requestClose()
    },
    [onSelectCommodity, onSelectView, requestClose],
  )

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        requestClose()
      } else if (e.key === 'ArrowDown' && flatResults.length > 0) {
        e.preventDefault()
        setActiveIdx((prev) => (prev + 1) % flatResults.length)
      } else if (e.key === 'ArrowUp' && flatResults.length > 0) {
        e.preventDefault()
        setActiveIdx((prev) => (prev - 1 + flatResults.length) % flatResults.length)
      } else if (e.key === 'Enter' && flatResults[activeIdx]) {
        e.preventDefault()
        selectItem(flatResults[activeIdx])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, flatResults, activeIdx, requestClose, selectItem])

  if (!open) return null

  let runningIdx = 0

  return (
    <div
      className={`modal-overlay ${closing ? 'closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat"
      onClick={requestClose}
    >
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-search-row">
          <Search size={16} className="muted" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari komoditas, kategori, pasar, atau halaman..."
          />
          <button
            type="button"
            className="mini-icon-btn"
            onClick={requestClose}
            aria-label="Tutup pencarian"
          >
            <X size={16} />
          </button>
        </div>
        <div className="modal-results">
          {flatResults.length === 0 && (
            <div style={{ padding: '24px 16px', textAlign: 'center', fontSize: 13.5, color: 'var(--muted)' }}>
              Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;.
            </div>
          )}

          {matchedCommodities.length > 0 && (
            <>
              <div className="modal-group-label">Komoditas</div>
              {matchedCommodities.map((c) => {
                const idx = runningIdx++
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`modal-item ${activeIdx === idx ? 'active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => selectItem({ type: 'commodity', id: c.id })}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span className="code-tag">{c.code}</span>
                      <strong style={{ fontWeight: 500 }}>{c.name}</strong>
                      <span className="muted">· {c.bestMarketName}</span>
                    </span>
                    <span className="num" style={{ fontWeight: 500 }}>
                      {formatRp(c.bestPrice)}
                      <span className="faint">/{c.unit}</span>
                    </span>
                  </button>
                )
              })}
            </>
          )}

          {matchedMarkets.length > 0 && (
            <>
              <div className="modal-group-label">Pasar & toko di {region.name}</div>
              {matchedMarkets.map((m) => {
                const idx = runningIdx++
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`modal-item ${activeIdx === idx ? 'active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => selectItem({ type: 'market', id: m.id })}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <Store size={14} className="muted" />
                      <span>{m.name}</span>
                      <span className="muted">· {m.area}</span>
                    </span>
                    <span className="faint">{m.kind}</span>
                  </button>
                )
              })}
            </>
          )}

          {matchedViews.length > 0 && (
            <>
              <div className="modal-group-label">Halaman</div>
              {matchedViews.map((v) => {
                const idx = runningIdx++
                return (
                  <button
                    key={v.id}
                    type="button"
                    className={`modal-item ${activeIdx === idx ? 'active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => selectItem({ type: 'view', id: v.id })}
                  >
                    <span>
                      <strong style={{ fontWeight: 500 }}>{v.label}</strong>{' '}
                      <span className="muted">· {v.desc}</span>
                    </span>
                    <ArrowRight size={14} className="faint" />
                  </button>
                )
              })}
            </>
          )}
        </div>
        <div className="modal-footer-hints">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> navigasi
          </span>
          <span>
            <kbd>Enter</kbd> buka
          </span>
          <span>
            <kbd>Esc</kbd> tutup
          </span>
        </div>
      </div>
    </div>
  )
}
