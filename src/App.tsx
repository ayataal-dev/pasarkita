import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  History,
  LayoutDashboard,
  List,
  MapPin,
  Menu,
  Search,
  ShoppingBasket,
  Store,
} from 'lucide-react'
import { CommandSearch } from './components/CommandSearch'
import { DetailDrawer } from './components/DetailDrawer'
import { Sidebar } from './components/Sidebar'
import {
  buildCsv,
  buildSnapshots,
  computeBasketAnalytics,
  getTriggeredAlerts,
} from './data/analytics'
import {
  DEFAULT_ALERTS,
  DEFAULT_BASKET,
  DEFAULT_SETTINGS,
  DEFAULT_WATCHLIST,
  REGION_MAP,
  REGIONS,
} from './data/marketData'
import type {
  AppSettings,
  BasketItem,
  PersistedState,
  PriceAlert,
  RangeDays,
  RegionId,
  ViewId,
} from './types'
import { AlertsView } from './views/AlertsView'
import { BasketView } from './views/BasketView'
import { HistoryView } from './views/HistoryView'
import { MarketsView } from './views/MarketsView'
import { OverviewView } from './views/OverviewView'
import { PriceListView } from './views/PriceListView'
import { SettingsView } from './views/SettingsView'

const STORAGE_KEY = 'pasarkita_quantro_v1'

function formatTimeWib(iso: string): string {
  try {
    const dt = new Date(iso)
    const hh = String(dt.getHours()).padStart(2, '0')
    const mm = String(dt.getMinutes()).padStart(2, '0')
    return `${hh}.${mm} WIB`
  } catch {
    return '19.27 WIB'
  }
}

function loadInitialState(): PersistedState {
  const fallback: PersistedState = {
    regionId: 'surabaya',
    basket: DEFAULT_BASKET,
    watchlist: DEFAULT_WATCHLIST,
    alerts: DEFAULT_ALERTS,
    settings: DEFAULT_SETTINGS,
    lastUpdatedIso: '2026-12-22T19:27:00+07:00',
    tickOffset: 0,
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<PersistedState>
    return {
      regionId: parsed.regionId && REGION_MAP[parsed.regionId] ? parsed.regionId : fallback.regionId,
      basket: Array.isArray(parsed.basket) && parsed.basket.length > 0 ? parsed.basket : fallback.basket,
      watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : fallback.watchlist,
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : fallback.alerts,
      settings: parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : fallback.settings,
      lastUpdatedIso: parsed.lastUpdatedIso ?? fallback.lastUpdatedIso,
      tickOffset: typeof parsed.tickOffset === 'number' ? parsed.tickOffset : 0,
    }
  } catch {
    return fallback
  }
}

export function App() {
  const [state, setState] = useState<PersistedState>(loadInitialState)
  const [activeView, setActiveView] = useState<ViewId>('overview')
  const [rangeDays, setRangeDays] = useState<RangeDays>(state.settings.defaultRange)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [historySelectedId, setHistorySelectedId] = useState<string>('cabai-merah')
  const [refreshing, setRefreshing] = useState(false)
  const [priceFlashes, setPriceFlashes] = useState<Record<string, 'up' | 'down'>>({})
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const [navConcealed, setNavConcealed] = useState(false)
  const toastTimer = useRef<number | null>(null)
  const flashTimer = useRef<number | null>(null)
  const lastScrollY = useRef(0)

  const notify = useCallback((text: string) => {
    setToast({ id: Date.now(), text })
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2650)
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore quota errors
    }
  }, [state])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      const dy = y - lastScrollY.current
      lastScrollY.current = y
      setNavConcealed(y > 80 && dy > 4)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const snapshots = useMemo(
    () => buildSnapshots(state.regionId, state.tickOffset),
    [state.regionId, state.tickOffset],
  )

  const basketAnalytics = useMemo(
    () => computeBasketAnalytics(state.regionId, snapshots, state.basket),
    [state.regionId, snapshots, state.basket],
  )

  const triggeredAlertCount = useMemo(
    () => getTriggeredAlerts(state.alerts, snapshots).filter((a) => a.triggered).length,
    [state.alerts, snapshots],
  )

  const activeDetail = useMemo(
    () => (detailId ? snapshots.find((s) => s.id === detailId) ?? null : null),
    [detailId, snapshots],
  )

  const region = REGION_MAP[state.regionId]
  const lastUpdatedLabel = formatTimeWib(state.lastUpdatedIso)

  const handleSelectRegion = (regionId: RegionId) => {
    setState((prev) => ({ ...prev, regionId }))
    notify(`Wilayah diganti ke ${REGION_MAP[regionId].name}`)
  }

  const handleRefresh = () => {
    setRefreshing(true)
    const before = new Map(snapshots.map((s) => [s.id, s.bestPrice]))
    window.setTimeout(() => {
      const nextOffset = state.tickOffset + 1
      const nextSnapshots = buildSnapshots(state.regionId, nextOffset)
      const flashes: Record<string, 'up' | 'down'> = {}
      let moved = 0
      nextSnapshots.forEach((s) => {
        const oldPrice = before.get(s.id)
        if (oldPrice !== undefined && s.bestPrice !== oldPrice) {
          flashes[s.id] = s.bestPrice < oldPrice ? 'down' : 'up'
          moved += 1
        }
      })

      setState((prev) => ({
        ...prev,
        tickOffset: nextOffset,
        lastUpdatedIso: new Date().toISOString(),
      }))
      setPriceFlashes(flashes)
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
      flashTimer.current = window.setTimeout(() => setPriceFlashes({}), 1500)
      setRefreshing(false)
      notify(
        moved > 0
          ? `${moved} komoditas bergerak pada pembaruan simulasi`
          : 'Snapshot harga simulasi diperbarui',
      )
    }, 450)
  }

  const handleToggleWatch = (commodityId: string) => {
    const target = snapshots.find((s) => s.id === commodityId)
    setState((prev) => {
      const exists = prev.watchlist.includes(commodityId)
      const next = exists
        ? prev.watchlist.filter((id) => id !== commodityId)
        : [...prev.watchlist, commodityId]
      return { ...prev, watchlist: next }
    })
    if (target) {
      const wasWatched = state.watchlist.includes(commodityId)
      notify(wasWatched ? `${target.name} dihapus dari pantauan` : `${target.name} ditambahkan ke pantauan`)
    }
  }

  const handleUpdateBasket = (commodityId: string, qty: number, enabled: boolean) => {
    setState((prev) => {
      const exists = prev.basket.some((b) => b.commodityId === commodityId)
      const basket: BasketItem[] = exists
        ? prev.basket.map((b) =>
            b.commodityId === commodityId ? { ...b, qty, enabled } : b,
          )
        : [...prev.basket, { commodityId, qty, enabled }]
      return { ...prev, basket }
    })
  }

  const handleAddToBasket = (commodityId: string) => {
    const snap = snapshots.find((s) => s.id === commodityId)
    const existing = state.basket.find((b) => b.commodityId === commodityId)
    if (!snap) return
    if (existing && existing.enabled && existing.qty > 0) {
      const nextQty = Math.round((existing.qty + snap.qtyStep) * 100) / 100
      handleUpdateBasket(commodityId, nextQty, true)
      notify(`Jumlah ${snap.name} di keranjang ditambah`)
    } else {
      const initialQty = existing && existing.qty > 0 ? existing.qty : snap.qtyStep >= 1 ? 1 : snap.qtyStep * 2
      handleUpdateBasket(commodityId, initialQty, true)
      notify(`${snap.name} masuk ke keranjang`)
    }
  }

  const handleCreateAlert = (commodityId: string, targetPrice: number) => {
    const snap = snapshots.find((s) => s.id === commodityId)
    const newAlert: PriceAlert = {
      id: `alt-${Date.now()}`,
      commodityId,
      targetPrice,
      active: true,
      createdAt: new Date().toISOString().slice(0, 10),
    }
    setState((prev) => ({ ...prev, alerts: [newAlert, ...prev.alerts] }))
    if (snap) notify(`Peringatan ${snap.name} disimpan`)
  }

  const handleToggleAlert = (alertId: string) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) =>
        a.id === alertId ? { ...a, active: !a.active } : a,
      ),
    }))
  }

  const handleDeleteAlert = (alertId: string) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.filter((a) => a.id !== alertId),
    }))
    notify('Peringatan harga dihapus')
  }

  const handleExportCsv = () => {
    const csv = buildCsv(state.regionId, snapshots)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `pasarkita-${state.regionId}-2026-12-22.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    notify(`Data CSV ${region.name} berhasil diunduh`)
  }

  const handleCopyChecklist = (text: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => notify('Daftar belanja disalin ke clipboard'))
        .catch(() => notify('Gagal menyalin otomatis'))
    } else {
      notify('Clipboard tidak tersedia di peramban ini')
    }
  }

  const handleUpdateSettings = (settings: AppSettings) => {
    setState((prev) => ({ ...prev, settings }))
    setRangeDays(settings.defaultRange)
    notify('Pengaturan disimpan')
  }

  const handleResetBasket = () => {
    setState((prev) => ({ ...prev, basket: DEFAULT_BASKET }))
    notify('Keranjang dikembalikan ke default')
  }

  const handleResetAll = () => {
    const fresh: PersistedState = {
      regionId: 'surabaya',
      basket: DEFAULT_BASKET,
      watchlist: DEFAULT_WATCHLIST,
      alerts: DEFAULT_ALERTS,
      settings: DEFAULT_SETTINGS,
      lastUpdatedIso: '2026-12-22T19:27:00+07:00',
      tickOffset: 0,
    }
    setState(fresh)
    setRangeDays(DEFAULT_SETTINGS.defaultRange)
    notify('Seluruh data lokal dikembalikan ke awal')
  }

  const mobileNav: Array<{ id: ViewId; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'list', label: 'Harga', icon: List },
    { id: 'markets', label: 'Pasar', icon: Store },
    { id: 'basket', label: 'Keranjang', icon: ShoppingBasket, badge: basketAnalytics.itemCount || undefined },
    { id: 'history', label: 'Tren', icon: History },
  ]

  return (
    <div className="quantro-stage">
      <div className="quantro-shell">
        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          basketCount={basketAnalytics.itemCount}
          triggeredAlertCount={triggeredAlertCount}
          lastUpdatedLabel={lastUpdatedLabel}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        <div className="main-area">
          <div className={`refresh-rail ${refreshing ? 'active' : ''}`} aria-hidden="true" />

          <header className="topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="menu-btn"
                onClick={() => setSidebarOpen(true)}
                aria-label="Buka menu navigasi"
              >
                <Menu size={18} />
              </button>
              <span className="mobile-brand">PasarKita</span>
              <button
                type="button"
                className="search-trigger"
                onClick={() => setSearchOpen(true)}
                aria-label="Cari komoditas, pasar, atau halaman"
              >
                <Search size={15} aria-hidden="true" />
                <span className="search-trigger-label search-trigger-full">
                  Cari komoditas, pasar, atau halaman...
                </span>
                <span className="search-trigger-label search-trigger-short">
                  Cari...
                </span>
                <kbd>⌘K</kbd>
              </button>
            </div>

            <div className="topbar-right">
              <div className="topbar-region-wrap">
                <MapPin size={14} className="topbar-region-pin" aria-hidden="true" />
                <select
                  className="topbar-region-select"
                  value={state.regionId}
                  onChange={(e) => handleSelectRegion(e.target.value as RegionId)}
                  aria-label="Pilih wilayah pantauan"
                >
                  {REGIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={13} className="topbar-region-chevron" aria-hidden="true" />
              </div>

              <span className="time-pill" aria-label={`Diperbarui pukul ${lastUpdatedLabel}`}>
                <span className="time-pill-dot" aria-hidden="true" />
                {lastUpdatedLabel}
              </span>

              <button
                type="button"
                className="icon-btn"
                onClick={() => setActiveView('alerts')}
                aria-label={
                  triggeredAlertCount > 0
                    ? `${triggeredAlertCount} peringatan harga tercapai`
                    : 'Peringatan harga'
                }
                title="Peringatan harga"
              >
                <Bell size={17} />
                {triggeredAlertCount > 0 && <span className="icon-btn-dot" />}
              </button>

              <div className="profile-pill">
                <span className="avatar" aria-hidden="true">
                  AR
                </span>
                <span className="profile-name">Andi Rahman</span>
              </div>
            </div>
          </header>

          <main className="content-wrap">
            {activeView === 'overview' && (
              <OverviewView
                key="overview"
                regionId={state.regionId}
                snapshots={snapshots}
                basket={basketAnalytics}
                rangeDays={rangeDays}
                compareWindow={state.settings.compareWindow}
                onChangeRange={setRangeDays}
                onOpenDetail={setDetailId}
                onNavigate={setActiveView}
              />
            )}

            {activeView === 'list' && (
              <PriceListView
                key="list"
                regionId={state.regionId}
                snapshots={snapshots}
                priceFlashes={priceFlashes}
                basket={state.basket}
                watchlist={state.watchlist}
                compareWindow={state.settings.compareWindow}
                onOpenDetail={setDetailId}
                onToggleWatch={handleToggleWatch}
                onAddToBasket={handleAddToBasket}
                onExportCsv={handleExportCsv}
              />
            )}

            {activeView === 'markets' && (
              <MarketsView
                key="markets"
                regionId={state.regionId}
                snapshots={snapshots}
                basket={basketAnalytics}
                onOpenDetail={setDetailId}
                onNavigate={setActiveView}
              />
            )}

            {activeView === 'basket' && (
              <BasketView
                key="basket"
                regionId={state.regionId}
                snapshots={snapshots}
                basket={state.basket}
                analytics={basketAnalytics}
                onUpdateItem={handleUpdateBasket}
                onResetBasket={handleResetBasket}
                onCopyChecklist={handleCopyChecklist}
                onOpenDetail={setDetailId}
              />
            )}

            {activeView === 'history' && (
              <HistoryView
                key="history"
                regionId={state.regionId}
                snapshots={snapshots}
                selectedId={historySelectedId}
                defaultRange={rangeDays}
                onSelectCommodity={setHistorySelectedId}
              />
            )}

            {activeView === 'alerts' && (
              <AlertsView
                key="alerts"
                regionId={state.regionId}
                snapshots={snapshots}
                alerts={state.alerts}
                watchlist={state.watchlist}
                onCreateAlert={handleCreateAlert}
                onToggleAlert={handleToggleAlert}
                onDeleteAlert={handleDeleteAlert}
                onToggleWatch={handleToggleWatch}
                onOpenDetail={setDetailId}
              />
            )}

            {activeView === 'settings' && (
              <SettingsView
                key="settings"
                regionId={state.regionId}
                settings={state.settings}
                onChangeRegion={handleSelectRegion}
                onUpdateSettings={handleUpdateSettings}
                onExportCsv={handleExportCsv}
                onResetAll={handleResetAll}
              />
            )}

            <footer className="sheet-footer">
              <span>
                PasarKita · Data simulasi terkalibrasi (referensi ritel Des 2026), bukan umpan resmi.
              </span>
              <span>Tekan ⌘K / Ctrl+K untuk pencarian cepat</span>
            </footer>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        className={`bottom-nav ${navConcealed ? 'nav-concealed' : ''}`}
        aria-label="Navigasi bawah seluler"
      >
        {mobileNav.map((item) => {
          const Icon = item.icon
          const active = activeView === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav-item ${active ? 'active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => setActiveView(item.id)}
            >
              <Icon size={18} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span className="bottom-nav-badge">{item.badge}</span>
              )}
            </button>
          )
        })}
      </nav>

      <CommandSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        regionId={state.regionId}
        snapshots={snapshots}
        onSelectCommodity={(id) => setDetailId(id)}
        onSelectView={setActiveView}
      />

      <DetailDrawer
        snapshot={activeDetail}
        regionId={state.regionId}
        basketItem={
          activeDetail
            ? state.basket.find((b) => b.commodityId === activeDetail.id)
            : undefined
        }
        isWatched={activeDetail ? state.watchlist.includes(activeDetail.id) : false}
        onClose={() => setDetailId(null)}
        onToggleWatch={handleToggleWatch}
        onUpdateBasket={handleUpdateBasket}
        onCreateAlert={handleCreateAlert}
        onOpenHistory={(id) => {
          setHistorySelectedId(id)
          setActiveView('history')
        }}
      />

      {toast && (
        <div key={toast.id} className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={16} style={{ color: 'var(--amber)', flexShrink: 0 }} />
          <span>{toast.text}</span>
          <span className="toast-bar" aria-hidden="true" />
        </div>
      )}
    </div>
  )
}
