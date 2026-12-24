import { useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Download,
  Plus,
  Search,
  ShoppingBasket,
} from 'lucide-react'
import { InlineRangeTrack } from '../components/Charts'
import { formatPct, formatRp } from '../data/analytics'
import { CATEGORIES, REGION_MAP } from '../data/marketData'
import type {
  BasketItem,
  Category,
  CommoditySnapshot,
  CompareWindow,
  RegionId,
} from '../types'

type SortKey = 'name' | 'bestPrice' | 'spread' | 'change' | 'vsAvg'

interface PriceListViewProps {
  regionId: RegionId
  snapshots: CommoditySnapshot[]
  priceFlashes: Record<string, 'up' | 'down'>
  basket: BasketItem[]
  watchlist: string[]
  compareWindow: CompareWindow
  onOpenDetail: (id: string) => void
  onToggleWatch: (id: string) => void
  onAddToBasket: (id: string) => void
  onExportCsv: () => void
}

function catClass(cat: Category): string {
  if (cat === 'Protein') return 'protein'
  if (cat === 'Bumbu dapur') return 'bumbu'
  return 'sembako'
}

export function PriceListView({
  regionId,
  snapshots,
  priceFlashes,
  basket,
  watchlist,
  compareWindow,
  onOpenDetail,
  onToggleWatch,
  onAddToBasket,
  onExportCsv,
}: PriceListViewProps) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'Semua' | Category>('Semua')
  const [marketFilter, setMarketFilter] = useState<string>('all')
  const [onlyWatched, setOnlyWatched] = useState(false)
  const [sortKey, setSortKey] = useState<SortKey>('spread')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const region = REGION_MAP[regionId]
  const basketMap = useMemo(
    () => new Map(basket.filter((b) => b.enabled && b.qty > 0).map((b) => [b.commodityId, b])),
    [basket],
  )

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir(key === 'name' || key === 'change' || key === 'vsAvg' ? 'asc' : 'desc')
    }
  }

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = snapshots.filter((s) => {
      if (category !== 'Semua' && s.category !== category) return false
      if (onlyWatched && !watchlist.includes(s.id)) return false
      if (marketFilter !== 'all' && s.bestMarketId !== marketFilter) return false
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.code.toLowerCase().includes(q) &&
        !s.category.toLowerCase().includes(q) &&
        !s.bestMarketName.toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })

    const mult = sortDir === 'asc' ? 1 : -1
    return filtered.sort((a, b) => {
      switch (sortKey) {
        case 'name':
          return a.name.localeCompare(b.name, 'id') * mult
        case 'bestPrice':
          return (a.bestPrice - b.bestPrice) * mult
        case 'spread':
          return (a.spread - b.spread) * mult
        case 'change': {
          const av = compareWindow === '1d' ? a.change1dPct : a.change7dPct
          const bv = compareWindow === '1d' ? b.change1dPct : b.change7dPct
          return (av - bv) * mult
        }
        case 'vsAvg':
          return (a.vsAvg30dPct - b.vsAvg30dPct) * mult
        default:
          return 0
      }
    })
  }, [snapshots, query, category, marketFilter, onlyWatched, watchlist, sortKey, sortDir, compareWindow])

  const resetFilters = () => {
    setQuery('')
    setCategory('Semua')
    setMarketFilter('all')
    setOnlyWatched(false)
  }

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null
    return sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />
  }

  return (
    <div className="view-stack">
      <header className="page-header">
        <div className="page-header-left">
          <div className="breadcrumb">
            <span>Daftar harga</span>
            <span>/</span>
            <span>{region.name}</span>
          </div>
          <h1>Daftar harga komoditas</h1>
          <p className="page-subtitle">
            Bandingkan seluruh {snapshots.length} kebutuhan pokok di {region.markets.length} sumber, urutkan berdasarkan selisih atau perubahan {compareWindow === '1d' ? 'harian' : 'mingguan'}.
          </p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn" onClick={onExportCsv}>
            <Download size={14} /> Ekspor CSV
          </button>
        </div>
      </header>

      <section className="panel">
        <div className="panel-head" style={{ paddingBottom: 14, borderBottom: '1px solid var(--rule)' }}>
          <div className="panel-controls" style={{ flex: 1 }}>
            <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
              <Search
                size={14}
                className="muted"
                style={{ position: 'absolute', left: 10, top: 10, pointerEvents: 'none' }}
              />
              <input
                type="search"
                className="input"
                style={{ width: '100%', paddingLeft: 32 }}
                placeholder="Cari komoditas atau kode..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Cari komoditas"
              />
            </div>

            <select
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value as 'Semua' | Category)}
              aria-label="Filter kategori"
            >
              <option value="Semua">Semua kategori</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              className="select"
              value={marketFilter}
              onChange={(e) => setMarketFilter(e.target.value)}
              aria-label="Filter pasar termurah"
            >
              <option value="all">Semua pasar termurah</option>
              {region.markets.map((m) => (
                <option key={m.id} value={m.id}>
                  Termurah di {m.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`btn ${onlyWatched ? 'btn-primary' : ''}`}
              onClick={() => setOnlyWatched((v) => !v)}
            >
              <Bookmark size={13} fill={onlyWatched ? 'currentColor' : 'none'} />
              Dipantau ({watchlist.length})
            </button>
          </div>
          <span className="muted num" style={{ fontSize: 13 }}>
            {rows.length} dari {snapshots.length} komoditas
          </span>
        </div>

        {rows.length === 0 ? (
          <div style={{ padding: 20 }}>
            <div className="empty-state">
              <strong>Tidak ada komoditas yang cocok</strong>
              <p>Coba ubah kata kunci pencarian atau hapus filter kategori dan pasar yang sedang aktif.</p>
              <button type="button" className="btn" onClick={resetFilters}>
                Reset filter
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="desktop-table table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>
                      <button
                        type="button"
                        className={`sort-btn ${sortKey === 'name' ? 'active' : ''}`}
                        onClick={() => handleSort('name')}
                      >
                        Komoditas {renderSortIcon('name')}
                      </button>
                    </th>
                    <th>Posisi 30H</th>
                    {region.markets.map((m) => (
                      <th key={m.id} className="num">
                        {m.shortName}
                      </th>
                    ))}
                    <th className="num">
                      <button
                        type="button"
                        className={`sort-btn ${sortKey === 'bestPrice' ? 'active' : ''}`}
                        onClick={() => handleSort('bestPrice')}
                      >
                        Terbaik {renderSortIcon('bestPrice')}
                      </button>
                    </th>
                    <th className="num">
                      <button
                        type="button"
                        className={`sort-btn ${sortKey === 'spread' ? 'active' : ''}`}
                        onClick={() => handleSort('spread')}
                      >
                        Selisih {renderSortIcon('spread')}
                      </button>
                    </th>
                    <th className="num">
                      <button
                        type="button"
                        className={`sort-btn ${sortKey === 'change' ? 'active' : ''}`}
                        onClick={() => handleSort('change')}
                      >
                        {compareWindow === '1d' ? '1H' : '7H'} {renderSortIcon('change')}
                      </button>
                    </th>
                    <th className="num">
                      <button
                        type="button"
                        className={`sort-btn ${sortKey === 'vsAvg' ? 'active' : ''}`}
                        onClick={() => handleSort('vsAvg')}
                      >
                        Vs 30H {renderSortIcon('vsAvg')}
                      </button>
                    </th>
                    <th className="num">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const deltaPct = compareWindow === '1d' ? row.change1dPct : row.change7dPct
                    const watched = watchlist.includes(row.id)
                    const inBasket = basketMap.has(row.id)
                    const flash = priceFlashes[row.id]
                    return (
                      <tr
                        key={row.id}
                        className={`clickable-row ${
                          flash === 'down' ? 'flash-down' : flash === 'up' ? 'flash-up' : ''
                        }`}
                        onClick={() => onOpenDetail(row.id)}
                      >
                        <td>
                          <div className="commodity-cell">
                            <span className="commodity-cell-title">
                              <span className={`cat-dot ${catClass(row.category)}`} aria-hidden="true" />
                              <span className="code-tag">{row.code}</span>
                              {row.name}
                            </span>
                            <span className="commodity-cell-sub">
                              {row.category} · per {row.unit}
                            </span>
                          </div>
                        </td>
                        <td>
                          <InlineRangeTrack
                            min={row.min30d}
                            max={row.max30d}
                            avg={row.avg30d}
                            current={row.bestPrice}
                          />
                        </td>
                        {region.markets.map((m) => {
                          const price = row.marketPrices[m.id]
                          const isBest = m.id === row.bestMarketId
                          return (
                            <td
                              key={m.id}
                              className={`num ${isBest ? 'price-best' : 'muted'}`}
                            >
                              {isBest && <span className="best-dot" aria-label="Termurah" />}
                              {formatRp(price)}
                            </td>
                          )
                        })}
                        <td className="num" style={{ fontWeight: 500 }}>
                          {formatRp(row.bestPrice)}
                        </td>
                        <td className="num muted">{formatRp(row.spread)}</td>
                        <td
                          className={`num ${
                            deltaPct < -0.05
                              ? 'positive'
                              : deltaPct > 0.05
                              ? 'negative'
                              : 'muted'
                          }`}
                        >
                          {formatPct(deltaPct)}
                        </td>
                        <td
                          className={`num ${
                            row.vsAvg30dPct < -0.05
                              ? 'positive'
                              : row.vsAvg30dPct > 0.05
                              ? 'negative'
                              : 'muted'
                          }`}
                        >
                          {formatPct(row.vsAvg30dPct)}
                        </td>
                        <td
                          className="num"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="row-actions">
                            <button
                              type="button"
                              className={`mini-icon-btn ${watched ? 'active' : ''}`}
                              onClick={() => onToggleWatch(row.id)}
                              title={watched ? 'Hapus dari pantauan' : 'Pantau harga'}
                              aria-label={watched ? `Hapus ${row.name} dari pantauan` : `Pantau ${row.name}`}
                            >
                              <Bookmark size={14} fill={watched ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              type="button"
                              className={`mini-icon-btn ${inBasket ? 'active' : ''}`}
                              onClick={() => onAddToBasket(row.id)}
                              title={inBasket ? 'Tambah jumlah di keranjang' : 'Tambah ke keranjang'}
                              aria-label={`Tambah ${row.name} ke keranjang`}
                            >
                              {inBasket ? <ShoppingBasket size={14} /> : <Plus size={14} />}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="mobile-list">
              {rows.map((row) => {
                const deltaPct = compareWindow === '1d' ? row.change1dPct : row.change7dPct
                return (
                  <div
                    key={row.id}
                    className="mobile-row-card"
                    onClick={() => onOpenDetail(row.id)}
                  >
                    <div className="mobile-row-top">
                      <strong style={{ fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                        <span className={`cat-dot ${catClass(row.category)}`} aria-hidden="true" />
                        {row.name}
                        <span className="code-tag">{row.code}</span>
                      </strong>
                      <span className="num price-best">
                        {formatRp(row.bestPrice)}
                        <span className="faint" style={{ fontWeight: 400 }}>/{row.unit}</span>
                      </span>
                    </div>
                    <div className="mobile-market-line">
                      {region.markets.map((m) => (
                        <span
                          key={m.id}
                          style={m.id === row.bestMarketId ? { color: 'var(--positive)', fontWeight: 500 } : undefined}
                        >
                          {m.shortName}: {formatRp(row.marketPrices[m.id])}
                        </span>
                      ))}
                    </div>
                    <div className="mobile-row-meta">
                      <span>Selisih {formatRp(row.spread)} · Vs 30H {formatPct(row.vsAvg30dPct)}</span>
                      <span
                        className={`num ${
                          deltaPct < -0.05 ? 'positive' : deltaPct > 0.05 ? 'negative' : 'muted'
                        }`}
                      >
                        {formatPct(deltaPct)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
