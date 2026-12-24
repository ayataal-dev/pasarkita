import { ANCHOR_DATE, COMMODITIES, HISTORY_DAYS, REGION_MAP } from './marketData'
import type {
  BasketItem,
  CommodityDef,
  CommoditySnapshot,
  DailyPoint,
  PriceAlert,
  RegionId,
} from '../types'

const MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

const MONTHS_ID_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

export function roundRp(n: number): number {
  return Math.max(100, Math.round(n / 100) * 100)
}

export function formatRp(n: number): string {
  const abs = Math.round(Math.abs(n))
  const formatted = abs.toLocaleString('id-ID')
  return n < 0 ? `−Rp${formatted}` : `Rp${formatted}`
}

export function formatRpShort(n: number): string {
  if (Math.abs(n) >= 1_000_000) {
    return `Rp${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })}jt`
  }
  if (Math.abs(n) >= 1_000) {
    const k = n / 1_000
    return `Rp${Number.isInteger(k) ? k : k.toLocaleString('id-ID', { maximumFractionDigits: 1 })}rb`
  }
  return `Rp${n}`
}

export function formatSignedRp(n: number): string {
  if (n === 0) return 'Rp0'
  const sign = n > 0 ? '+' : '−'
  return `${sign}Rp${Math.round(Math.abs(n)).toLocaleString('id-ID')}`
}

export function formatPct(n: number, signed = true): string {
  const fixed = Math.abs(n).toFixed(1).replace('.', ',')
  if (!signed) return `${fixed}%`
  if (Math.abs(n) < 0.05) return '0,0%'
  return `${n > 0 ? '+' : '−'}${fixed}%`
}

export function formatQty(n: number): string {
  return n.toLocaleString('id-ID', { maximumFractionDigits: 2 })
}

export function formatDateLong(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS_ID_LONG[m - 1]} ${y}`
}

export function formatDateShort(iso: string): string {
  const [, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS_ID[m - 1]}`
}

function addDaysIso(iso: string, offset: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + offset))
  return dt.toISOString().slice(0, 10)
}

// Deterministic hash-based pseudo-random in [-1, 1]
function seededNoise(seed: number, step: number): number {
  const x = Math.sin(seed * 127.1 + step * 311.7) * 43758.5453123
  return (x - Math.floor(x)) * 2 - 1
}

// Curated directional curve shape so key commodities show believable dips/rises
function trendCurve(def: CommodityDef, dayIdx: number, total: number): number {
  const t = dayIdx / (total - 1) // 0 (30 days ago) -> 1 (today)
  switch (def.id) {
    case 'cabai-merah':
      // Peaked around 12 days ago, dropped ~11% since then
      return 0.08 * (1 - t) + 0.05 * Math.sin(t * Math.PI * 1.3)
    case 'cabai-rawit':
      // High early month, sharp easing past 10 days
      return 0.095 * (1 - t) + 0.04 * Math.sin(t * Math.PI)
    case 'bawang-merah':
      return 0.065 * (1 - t) + 0.02 * Math.sin(t * Math.PI * 2)
    case 'telur-ayam':
      return 0.048 * (1 - t) + 0.015 * Math.cos(t * Math.PI)
    case 'minyak-goreng':
      return 0.025 * (1 - t)
    case 'daging-ayam':
      return -0.028 * (1 - t) + 0.015 * Math.sin(t * Math.PI * 2.5)
    case 'bawang-putih':
      return -0.02 * (1 - t) + 0.01 * Math.cos(t * Math.PI * 2)
    case 'beras-medium':
      return -0.008 * (1 - t) + 0.004 * Math.sin(t * Math.PI * 2)
    case 'beras-premium':
      return 0.01 * (1 - t)
    case 'gula-pasir':
      return 0.001 * Math.sin(t * Math.PI * 3)
    case 'tepung-terigu':
      return 0.006 * (1 - t)
    case 'kedelai':
      return -0.014 * (1 - t)
    default:
      return 0
  }
}

export function buildSnapshots(
  regionId: RegionId,
  tickOffset = 0,
): CommoditySnapshot[] {
  const region = REGION_MAP[regionId]
  const markets = region.markets

  return COMMODITIES.map((def) => {
    const history: DailyPoint[] = []

    for (let i = 0; i < HISTORY_DAYS; i++) {
      const date = addDaysIso(ANCHOR_DATE, i - (HISTORY_DAYS - 1))
      const curve = trendCurve(def, i, HISTORY_DAYS)
      const dayOfWeek = new Date(date + 'T00:00:00Z').getUTCDay()
      const weekendBump = dayOfWeek === 0 || dayOfWeek === 6 ? def.volatility * 0.18 : 0
      const baseNoise = seededNoise(def.seed, i) * def.volatility * 0.45
      const isToday = i === HISTORY_DAYS - 1
      const refreshDrift =
        isToday && tickOffset > 0
          ? seededNoise(def.seed + 77, tickOffset) * def.volatility * 0.25
          : 0

      const dayFactor = 1 + curve + weekendBump + baseNoise + refreshDrift
      const prices: Record<string, number> = {}
      let bestPrice = Infinity
      let bestMarketId = markets[0].id
      let sum = 0

      markets.forEach((m, mIdx) => {
        const mNoise = seededNoise(def.seed + mIdx * 31, i + (isToday ? tickOffset : 0)) * def.volatility * 0.16
        const raw = (def.basePrice + def.marketOffsets[mIdx]) * m.priceMultiplier * (dayFactor + mNoise)
        const rounded = roundRp(raw)
        prices[m.id] = rounded
        sum += rounded
        if (rounded < bestPrice) {
          bestPrice = rounded
          bestMarketId = m.id
        }
      })

      history.push({
        date,
        label: formatDateShort(date),
        prices,
        bestPrice,
        bestMarketId,
        avgPrice: roundRp(sum / markets.length),
      })
    }

    const today = history[history.length - 1]
    const yesterday = history[history.length - 2]
    const weekAgo = history[history.length - 8]

    let worstPrice = -Infinity
    let worstMarketId = markets[0].id
    markets.forEach((m) => {
      if (today.prices[m.id] > worstPrice) {
        worstPrice = today.prices[m.id]
        worstMarketId = m.id
      }
    })

    const bestMarket = markets.find((m) => m.id === today.bestMarketId)!
    const worstMarket = markets.find((m) => m.id === worstMarketId)!

    const bestSeries = history.map((d) => d.bestPrice)
    const min30d = Math.min(...bestSeries)
    const max30d = Math.max(...bestSeries)
    const avg30d = roundRp(bestSeries.reduce((a, b) => a + b, 0) / bestSeries.length)

    const change1d = today.bestPrice - yesterday.bestPrice
    const change1dPct = (change1d / yesterday.bestPrice) * 100
    const change7d = today.bestPrice - weekAgo.bestPrice
    const change7dPct = (change7d / weekAgo.bestPrice) * 100
    const vsAvg30d = today.bestPrice - avg30d
    const vsAvg30dPct = (vsAvg30d / avg30d) * 100

    const spread = worstPrice - today.bestPrice
    const spreadPct = worstPrice > 0 ? (spread / worstPrice) * 100 : 0

    let signal: CommoditySnapshot['signal'] = 'neutral'
    let signalReason = 'Harga bergerak di kisaran normal 30 hari terakhir.'

    if (vsAvg30dPct <= -3.5) {
      signal = 'buy'
      signalReason = `${formatPct(Math.abs(vsAvg30dPct), false)} di bawah rata-rata 30 hari (${formatRp(avg30d)}). Waktu baik untuk membeli.`
    } else if (vsAvg30dPct >= 2.0) {
      signal = 'wait'
      signalReason = `${formatPct(vsAvg30dPct, false)} di atas rata-rata 30 hari (${formatRp(avg30d)}). Pertimbangkan beli secukupnya.`
    } else if (spreadPct >= 6) {
      signal = 'buy'
      signalReason = `Selisih antar pasar cukup lebar (${formatRp(spread)}/${def.unit}). Pastikan pilih ${bestMarket.name}.`
    }

    return {
      id: def.id,
      code: def.code,
      name: def.name,
      unit: def.unit,
      category: def.category,
      qtyStep: def.qtyStep,
      trendNote: def.trendNote,
      marketPrices: today.prices,
      bestPrice: today.bestPrice,
      bestMarketId: bestMarket.id,
      bestMarketName: bestMarket.name,
      worstPrice,
      worstMarketId: worstMarket.id,
      worstMarketName: worstMarket.name,
      spread,
      spreadPct,
      prevDayBest: yesterday.bestPrice,
      change1d,
      change1dPct,
      prev7dBest: weekAgo.bestPrice,
      change7d,
      change7dPct,
      avg30d,
      min30d,
      max30d,
      vsAvg30d,
      vsAvg30dPct,
      signal,
      signalReason,
      history,
    }
  })
}

export interface BasketMarketTotal {
  marketId: string
  marketName: string
  shortName: string
  kind: string
  total: number
  winsCount: number
  diffFromBest: number
}

export interface BasketHistoryPoint {
  date: string
  label: string
  bestTotal: number
  singleWorstTotal: number
  marketTotals: Record<string, number>
}

export interface BasketAnalytics {
  enabledItems: Array<{
    item: BasketItem
    snapshot: CommoditySnapshot
    bestLineTotal: number
    worstLineTotal: number
    prev1dLineTotal: number
    prev7dLineTotal: number
    lineSaving: number
  }>
  itemCount: number
  bestTotal: number
  worstSingleMarketTotal: number
  bestSingleMarketTotal: number
  bestSingleMarket: BasketMarketTotal
  worstSingleMarket: BasketMarketTotal
  splitSavingsVsWorst: number
  splitSavingsVsBestSingle: number
  prev1dTotal: number
  change1d: number
  change1dPct: number
  prev7dTotal: number
  change7d: number
  change7dPct: number
  marketTotals: BasketMarketTotal[]
  history: BasketHistoryPoint[]
  avg30dTotal: number
}

export function computeBasketAnalytics(
  regionId: RegionId,
  snapshots: CommoditySnapshot[],
  basket: BasketItem[],
): BasketAnalytics {
  const region = REGION_MAP[regionId]
  const markets = region.markets
  const snapMap = new Map(snapshots.map((s) => [s.id, s]))

  const enabledItems = basket
    .filter((b) => b.enabled && b.qty > 0 && snapMap.has(b.commodityId))
    .map((item) => {
      const snapshot = snapMap.get(item.commodityId)!
      const bestLineTotal = Math.round(snapshot.bestPrice * item.qty)
      const worstLineTotal = Math.round(snapshot.worstPrice * item.qty)
      const prev1dLineTotal = Math.round(snapshot.prevDayBest * item.qty)
      const prev7dLineTotal = Math.round(snapshot.prev7dBest * item.qty)
      return {
        item,
        snapshot,
        bestLineTotal,
        worstLineTotal,
        prev1dLineTotal,
        prev7dLineTotal,
        lineSaving: worstLineTotal - bestLineTotal,
      }
    })

  // Sum rounded line totals so KPI ALWAYS reconciles digit-for-digit with table rows
  const bestTotal = enabledItems.reduce((acc, row) => acc + row.bestLineTotal, 0)
  const prev1dTotal = enabledItems.reduce((acc, row) => acc + row.prev1dLineTotal, 0)
  const prev7dTotal = enabledItems.reduce((acc, row) => acc + row.prev7dLineTotal, 0)

  const marketTotalsRaw: BasketMarketTotal[] = markets.map((m) => {
    const total = enabledItems.reduce(
      (acc, row) => acc + Math.round(row.snapshot.marketPrices[m.id] * row.item.qty),
      0,
    )
    const winsCount = enabledItems.filter(
      (row) => row.snapshot.bestMarketId === m.id,
    ).length
    return {
      marketId: m.id,
      marketName: m.name,
      shortName: m.shortName,
      kind: m.kind,
      total,
      winsCount,
      diffFromBest: total - bestTotal,
    }
  })

  const sortedMarkets = marketTotalsRaw.slice().sort((a, b) => a.total - b.total)
  const bestSingleMarket = sortedMarkets[0]
  const worstSingleMarket = sortedMarkets[sortedMarkets.length - 1]

  const change1d = bestTotal - prev1dTotal
  const change1dPct = prev1dTotal > 0 ? (change1d / prev1dTotal) * 100 : 0
  const change7d = bestTotal - prev7dTotal
  const change7dPct = prev7dTotal > 0 ? (change7d / prev7dTotal) * 100 : 0

  // Build 30-day basket history reconciled directly from each commodity's daily history
  const history: BasketHistoryPoint[] = []
  for (let dIdx = 0; dIdx < HISTORY_DAYS; dIdx++) {
    const sampleDay = snapshots[0].history[dIdx]
    const marketTotals: Record<string, number> = {}
    let dayBest = 0
    markets.forEach((m) => {
      marketTotals[m.id] = 0
    })

    enabledItems.forEach(({ item, snapshot }) => {
      const pt = snapshot.history[dIdx]
      dayBest += Math.round(pt.bestPrice * item.qty)
      markets.forEach((m) => {
        marketTotals[m.id] += Math.round(pt.prices[m.id] * item.qty)
      })
    })

    const singleWorstTotal =
      markets.length > 0 ? Math.max(...markets.map((m) => marketTotals[m.id])) : 0

    history.push({
      date: sampleDay.date,
      label: sampleDay.label,
      bestTotal: dayBest,
      singleWorstTotal,
      marketTotals,
    })
  }

  const avg30dTotal =
    history.length > 0
      ? Math.round(history.reduce((s, d) => s + d.bestTotal, 0) / history.length)
      : 0

  return {
    enabledItems,
    itemCount: enabledItems.length,
    bestTotal,
    worstSingleMarketTotal: worstSingleMarket?.total ?? 0,
    bestSingleMarketTotal: bestSingleMarket?.total ?? 0,
    bestSingleMarket,
    worstSingleMarket,
    splitSavingsVsWorst: (worstSingleMarket?.total ?? 0) - bestTotal,
    splitSavingsVsBestSingle: (bestSingleMarket?.total ?? 0) - bestTotal,
    prev1dTotal,
    change1d,
    change1dPct,
    prev7dTotal,
    change7d,
    change7dPct,
    marketTotals: marketTotalsRaw,
    history,
    avg30dTotal,
  }
}

export function getTriggeredAlerts(
  alerts: PriceAlert[],
  snapshots: CommoditySnapshot[],
): Array<{ alert: PriceAlert; snapshot: CommoditySnapshot; triggered: boolean; gap: number }> {
  const map = new Map(snapshots.map((s) => [s.id, s]))
  return alerts
    .filter((a) => map.has(a.commodityId))
    .map((alert) => {
      const snapshot = map.get(alert.commodityId)!
      const triggered = alert.active && snapshot.bestPrice <= alert.targetPrice
      return {
        alert,
        snapshot,
        triggered,
        gap: snapshot.bestPrice - alert.targetPrice,
      }
    })
}

export function buildCsv(
  regionId: RegionId,
  snapshots: CommoditySnapshot[],
): string {
  const region = REGION_MAP[regionId]
  const [m1, m2, m3] = region.markets
  const header = [
    'Kode',
    'Komoditas',
    'Kategori',
    'Satuan',
    m1.name,
    m2.name,
    m3.name,
    'Harga Terbaik',
    'Pasar Terbaik',
    'Selisih Pasar',
    'Perubahan 1H (%)',
    'Perubahan 7H (%)',
    'Rata-rata 30H',
    'Vs Rata-rata 30H (%)',
    'Sinyal',
  ]
  const rows = snapshots.map((s) => [
    s.code,
    `"${s.name}"`,
    `"${s.category}"`,
    s.unit,
    s.marketPrices[m1.id],
    s.marketPrices[m2.id],
    s.marketPrices[m3.id],
    s.bestPrice,
    `"${s.bestMarketName}"`,
    s.spread,
    s.change1dPct.toFixed(1),
    s.change7dPct.toFixed(1),
    s.avg30d,
    s.vsAvg30dPct.toFixed(1),
    s.signal === 'buy' ? 'Beli sekarang' : s.signal === 'wait' ? 'Tunggu' : 'Stabil',
  ])
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
}
