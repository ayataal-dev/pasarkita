import {
  Bell,
  History,
  LayoutDashboard,
  List,
  RefreshCw,
  Settings,
  ShoppingBasket,
  Store,
  TrendingUp,
  X,
} from 'lucide-react'
import type { ViewId } from '../types'
import { usePulseKey } from './Motion'

interface SidebarProps {
  activeView: ViewId
  onSelectView: (view: ViewId) => void
  basketCount: number
  triggeredAlertCount: number
  lastUpdatedLabel: string
  refreshing?: boolean
  onRefresh: () => void
  isOpen: boolean
  onClose: () => void
}

export function Sidebar({
  activeView,
  onSelectView,
  basketCount,
  triggeredAlertCount,
  lastUpdatedLabel,
  refreshing = false,
  onRefresh,
  isOpen,
  onClose,
}: SidebarProps) {
  const basketPop = usePulseKey(basketCount)
  const alertPop = usePulseKey(triggeredAlertCount)

  const mainNav: Array<{
    id: ViewId
    label: string
    icon: typeof LayoutDashboard
    badge?: number
    pulse?: boolean
  }> = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'list', label: 'Daftar harga', icon: List },
    { id: 'markets', label: 'Pasar & toko', icon: Store },
    {
      id: 'basket',
      label: 'Keranjang',
      icon: ShoppingBasket,
      badge: basketCount > 0 ? basketCount : undefined,
      pulse: basketPop,
    },
    { id: 'history', label: 'Riwayat & tren', icon: History },
  ]

  const toolNav: Array<{
    id: ViewId
    label: string
    icon: typeof Bell
    badge?: number
    alert?: boolean
    pulse?: boolean
  }> = [
    {
      id: 'alerts',
      label: 'Peringatan harga',
      icon: Bell,
      badge: triggeredAlertCount > 0 ? triggeredAlertCount : undefined,
      alert: triggeredAlertCount > 0,
      pulse: alertPop,
    },
    { id: 'settings', label: 'Pengaturan', icon: Settings },
  ]

  const go = (id: ViewId) => {
    onSelectView(id)
    onClose()
  }

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`} aria-label="Navigasi utama">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <TrendingUp size={20} strokeWidth={2.6} />
          </span>
          <div className="brand-text">
            <strong>PasarKita</strong>
            <span>Pantauan harga pokok</span>
          </div>
          <button
            type="button"
            className="sidebar-close"
            onClick={onClose}
            aria-label="Tutup menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav>
          <div className="nav-group">
            <span className="nav-heading">Menu Utama</span>
            {mainNav.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${activeView === item.id ? 'active' : ''}`}
                  aria-current={activeView === item.id ? 'page' : undefined}
                  onClick={() => go(item.id)}
                >
                  <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className={`nav-badge ${item.pulse ? 'pop' : ''}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="nav-group">
            <span className="nav-heading">Utilitas</span>
            {toolNav.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${activeView === item.id ? 'active' : ''}`}
                  aria-current={activeView === item.id ? 'page' : undefined}
                  onClick={() => go(item.id)}
                >
                  <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`nav-badge ${item.alert ? 'alert' : ''} ${item.pulse ? 'pop' : ''}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </nav>

        <div className="sidebar-footer">
          <div className="sim-card">
            <div className="sim-card-head">
              <span
                className={`status-dot-wrap ${refreshing ? 'refreshing' : ''}`}
                aria-hidden="true"
              >
                <span className="status-dot" />
              </span>
              <span className="sim-card-title">Mode Simulasi Aktif</span>
            </div>
            <p className="sim-card-desc">
              Snapshot harga lokal terakhir diperbarui pukul {lastUpdatedLabel}.
            </p>
            <button
              type="button"
              className="sim-btn"
              onClick={onRefresh}
              disabled={refreshing}
            >
              <RefreshCw size={14} className={refreshing ? 'spin' : undefined} />
              {refreshing ? 'Memperbarui...' : 'Perbarui Harga'}
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
