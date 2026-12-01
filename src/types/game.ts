
export type AssetCategory = 'stocks' | 'bonds' | 'commodities' | 'collectibles' | 'property'
export type OriginId = 'heir' | 'coder' | 'broker' | 'host'
export type PropertyId = 'SHP01' | 'SHP02' | 'SHP03'
export type PropertyHolding = { id: PropertyId; loan: number; basis: number; value: number }
export type PokerActionCard = { id: string; title: string; tag: string; desc: string; kind: 'cash' | 'catalyst' | 'macro' | 'tradingDiscount' | 'financingDiscount'; assetId?: AssetId; amount?: number }
export type StockRegion = 'cn_stock' | 'global_stock'
export type AssetId =
  | 'maoyun' | 'ningneng' | 'zhaoshang' | 'yixie' | 'qingguo' | 'qie' | 'dianju' | 'yingsuan'
  | 'cn10y' | 'treasury_short' | 'gold' | 'copper' | 'oil' | 'crypto'
  | 'painting' | 'porcelain' | 'watch' | 'liquor'
export type ContactId = 'laolu' | 'lin' | 'zhang' | 'shen'
export type Direction = 'bullish' | 'bearish' | 'neutral'
export type Catalyst = { assetId: AssetId; pct: number }
export type Outlook = {
  mood: number
  signals: Record<AssetId, number>
  auctionDraw: number
}
export type Quote = {
  price: number
  close: number
  tickChange: number
  history: number[]
}
export type Position = { units: number; basis: number }
export type Bulletin = {
  id: string
  week: number
  dayOfWeek: number
  time: string
  category: AssetCategory | 'macro'
  kind: '宏观' | '传闻' | '利好' | '利空'
  title: string
  direction: Direction
  assetId?: AssetId
}
export type WeeklyReport = {
  week: number
  equity: number
  change: number
  coupons: number
  interest: number
}
export type Intel = {
  id: number
  week: number
  contact: ContactId
  text: string
  assetId?: AssetId
  badge?: string
  direction?: Direction
}
export type EndingId = 'legend' | 'tycoon' | 'elite' | 'steady' | 'rookie' | 'bust'
export type AchievementId = 'diversified' | 'coupons' | 'crypto' | 'collector' | 'debtfree' | 'social' | 'million' | 'legend'
export type Contributions = Record<AssetCategory, number>
export type Result = {
  id: string
  week: number
  ending: EndingId
  equity: number
  trades: number
  equityHistory: number[]
  contributions: Contributions
  coupons: number
  interest: number
  playerName?: string
  age?: number
  origin?: OriginId
  avatar?: string
}
export type Game = {
  id: string
  rng: number
  intelRng: number
  week: number
  dayOfWeek: number
  cash: number
  debt: number
  market: Record<AssetId, Quote>
  positions: Partial<Record<AssetId, Position>>
  outlook: Outlook
  nextOutlook: Outlook
  catalysts: Catalyst[]
  auctionBoost: number
  nextAuctionBoost: number
  news: Bulletin[]
  reports: WeeklyReport[]
  points: number
  contacts: Record<ContactId, number>
  intel: Intel[]
  reputation: number
  eventDeck: string[]
  event: string | null
  trades: number
  realized: Contributions
  coupons: number
  interest: number
  usedLeverage: boolean
  equityHistory: number[]
  achievements: AchievementId[]
  result: Result | null
  playerName?: string
  age?: number
  origin?: OriginId
  avatar?: string
  macroScript?: import('../engine/macro').MacroRegime[]
  pokerChances?: number
  hand?: import('../engine/poker').Card[]
  handExchanges?: number
  selectedCard?: number
  actionCards?: PokerActionCard[]
  properties?: PropertyHolding[]
  propertyPrices?: Record<PropertyId, number>
  monthlyReports?: { month: number; income: number; expenses: number; net: number }[]
  interestDiscount?: number
  tradingDiscount?: number
}
export type Action =
  | { type: 'trade'; assetId: AssetId; side: 'buy' | 'sell'; lots: number }
  | { type: 'borrow' | 'repay'; amount: number }
  | { type: 'visit'; contact: ContactId }
  | { type: 'choose'; choice: number }
  | { type: 'TICK_LIVE' | 'SETTLE_WEEK' }
  | { type: 'START_NEW_GAME'; seed: number; playerName: string; age: number; origin: OriginId; avatar: string }
  | { type: 'OPEN_POKER' } | { type: 'EXCHANGE_CARD'; index: number } | { type: 'SHOW_POKER' } | { type: 'TAKE_ACTION'; index: number }
  | { type: 'SELECT_CARD'; index: number }
  | { type: 'BUY_PROPERTY'; property: PropertyId; mortgage: boolean } | { type: 'SELL_PROPERTY'; property: PropertyId }
export type Outcome = { game: Game; message?: string; sound?: 'buy' | 'sell' | 'bell' | 'paper' | 'alarm' }
