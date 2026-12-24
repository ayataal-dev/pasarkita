import { useState } from 'react'
import { Download, RotateCcw } from 'lucide-react'
import { REGIONS } from '../data/marketData'
import type { AppSettings, CompareWindow, RangeDays, RegionId } from '../types'

interface SettingsViewProps {
  regionId: RegionId
  settings: AppSettings
  onChangeRegion: (id: RegionId) => void
  onUpdateSettings: (next: AppSettings) => void
  onExportCsv: () => void
  onResetAll: () => void
}

export function SettingsView({
  regionId,
  settings,
  onChangeRegion,
  onUpdateSettings,
  onExportCsv,
  onResetAll,
}: SettingsViewProps) {
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <div className="view-stack">
      <header className="page-header">
        <div className="page-header-left">
          <h1>Pengaturan aplikasi</h1>
          <p className="page-subtitle">
            Preferensi tersimpan otomatis di peramban Anda. Semua perubahan langsung berlaku pada seluruh halaman.
          </p>
        </div>
      </header>

      <section className="panel" style={{ padding: '20px 24px' }}>
        <div className="settings-row">
          <div>
            <h3>Wilayah & sumber pasar</h3>
            <p>Menentukan daftar pasar tradisional dan indeks harga referensi yang ditampilkan.</p>
          </div>
          <div className="settings-panel">
            <div className="field">
              <label htmlFor="pref-region">Wilayah aktif</label>
              <select
                id="pref-region"
                className="select input-lg"
                value={regionId}
                onChange={(e) => onChangeRegion(e.target.value as RegionId)}
              >
                {REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.markets.map((m) => m.shortName).join(', ')})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="settings-row">
          <div>
            <h3>Tampilan perbandingan harga</h3>
            <p>Pilih rentang grafik default dan jendela waktu perubahan persentase pada KPI serta tabel.</p>
          </div>
          <div className="settings-panel">
            <div className="field">
              <label htmlFor="pref-range">Rentang grafik default</label>
              <select
                id="pref-range"
                className="select input-lg"
                value={settings.defaultRange}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    defaultRange: Number(e.target.value) as RangeDays,
                  })
                }
              >
                <option value={7}>7 hari terakhir</option>
                <option value={14}>14 hari terakhir</option>
                <option value={30}>30 hari terakhir</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="pref-window">Periode perbandingan perubahan</label>
              <select
                id="pref-window"
                className="select input-lg"
                value={settings.compareWindow}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    compareWindow: e.target.value as CompareWindow,
                  })
                }
              >
                <option value="1d">Dibanding kemarin (1H)</option>
                <option value="7d">Dibanding minggu lalu (7H)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="settings-row">
          <div>
            <h3>Ekspor & data lokal</h3>
            <p>Unduh snapshot harga saat ini dalam format CSV atau kembalikan seluruh pengaturan ke awal.</p>
          </div>
          <div className="settings-panel">
            <div className="switch-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>Ekspor data harga</div>
                <div className="muted" style={{ fontSize: 12.5 }}>
                  Format CSV siap dibuka di Excel atau Google Sheets.
                </div>
              </div>
              <button type="button" className="btn" onClick={onExportCsv}>
                <Download size={14} /> Unduh CSV
              </button>
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }} className="switch-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>Reset seluruh data lokal</div>
                <div className="muted" style={{ fontSize: 12.5 }}>
                  Mengembalikan keranjang, pantauan, dan peringatan ke kondisi awal.
                </div>
              </div>
              {confirmReset ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-sm" onClick={() => setConfirmReset(false)}>
                    Batal
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => {
                      onResetAll()
                      setConfirmReset(false)
                    }}
                  >
                    Ya, reset
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setConfirmReset(true)}
                >
                  <RotateCcw size={14} /> Reset data
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
