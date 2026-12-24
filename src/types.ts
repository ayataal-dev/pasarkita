export type Category = 'Sembako' | 'Protein' | 'Bumbu dapur'

export type RegionId = 'jakarta' | 'bandung' | 'surabaya'

export type ViewId =
  | 'overview'
  | 'list'
  | 'markets'
  | 'basket'
  | 'history'
  | 'alerts'
  | 'settings'

export type RangeDays = 7 | 14 | 30

export type CompareWindow = '1d' | '7d'

export interface MarketInfo {
  id: string
  name: string
  shortName: string
  kind: 'Pasar tradisional' | 'Toko daring'
  area: string
  openHours: string
  priceMultiplier: number
}

export interface RegionInfo {
  id: RegionId
  name: string
  province: string
  markets: MarketInfo[]
}

export interface CommodityDef {
  id: string
  code: string
  name: string
  unit: string
  category: Category
  defaultQty: number
  qtyStep: number
  basePrice: number
  marketOffsets: [number, number, number]
  volatility: number
  seed: number
  trendNote: string
}

export interface DailyPoint {
  date: string // YYYY-MM-DD
  label: string // e.g. 22 Des
  prices: Record<string, number> // marketId -> price in Rp (rounded to Rp100)
  bestPrice: number
  bestMarketId: string
  avgPrice: number
}

export interface CommoditySnapshot {
  id: string
  code: string
  name: string
  unit: string
  category: Category
  qtyStep: number
  trendNote: string
  marketPrices: Record<string, number>
  bestPrice: number
  bestMarketId: string
  bestMarketName: string
  worstPrice: number
  worstMarketId: string
  worstMarketName: string
  spread: number
  spreadPct: number
  prevDayBest: number
  change1d: number
  change1dPct: number
  prev7dBest: number
  change7d: number
  change7dPct: number
  avg30d: number
  min30d: number
  max30d: number
  vsAvg30d: number
  vsAvg30dPct: number
  signal: 'buy' | 'wait' | 'neutral'
  signalReason: string
  history: DailyPoint[]
}

export interface BasketItem {
  commodityId: string
  qty: number
  enabled: boolean
}

export interface PriceAlert {
  id: string
  commodityId: string
  targetPrice: number
  active: boolean
  createdAt: string
}

export interface AppSettings {
  defaultRange: RangeDays
  compareWindow: CompareWindow
  showUnitSuffix: boolean
  theme?: 'light' | 'dark'
}

export interface PersistedState {
  regionId: RegionId
  basket: BasketItem[]
  watchlist: string[]
  alerts: PriceAlert[]
  settings: AppSettings
  lastUpdatedIso: string
  tickOffset: number
}
