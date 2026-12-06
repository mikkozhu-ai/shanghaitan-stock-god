import { socialRules, passiveValues } from '../content/social'
import type { TrainableStat } from '../content/growth'
import { passiveOwner, type PassiveEffect } from '../content/roster'
import type { LegacyEvent, WorldEvent } from './worldEvents'
import type { DistrictId, FiveStats, Stat } from '../content/places'
import { assets, type Category } from '../content/assets'
import { cards, type CardVerb, type ItemId } from '../content/cards'
import type { OriginId, Avatar } from '../content/origins'
import type { OutingState } from './outingClock'
import type { IntelTopic } from '../content/intelTuning'
import type { HostessTier } from '../content/hostesses'
import type { Period } from './macro'
import { TICKS, type Session, type MarketPhase } from './calendar'

export const assetById = Object.fromEntries(assets.map(a => [a.id, a]))
export const itemById = Object.fromEntries(cards.map(c => [c.id, c])) as Record<ItemId, typeof cards[number]>
export const MAX_CARDS = 3
export const MAX_ITEMS = MAX_CARDS
export { TICKS, DAYS_PER_WEEK, BARS_PER_DAY, BARS_PER_SESSION, BREAK_SECONDS, isMarketOpen } from './calendar'
export type { CardVerb }

export interface ActiveKtvGame {
  kind: 'ktv'
  tier: HostessTier
  hostessId: string
  roundSeeds: [number, number, number, number, number]
  fee: number
}
export interface ActiveTableGame {
  kind: 'table'
  seed: number
  npcIds: string[]
  fee: number
}
export type ActiveMinigame = ActiveKtvGame | ActiveTableGame

export interface PendingOffer {
  source: 'ktv' | 'table'
  outingDetail?: string
  outingLines?: OutingLines
  tier: 1 | 2 | 3 | 4 | 5 | 6
  offers: ItemId[]
  summary: string
  upgradedByR02?: boolean
  floorApplied?: boolean
  unlockedNpcId?: string
  /** 商K 对某位陪侍连赢 5 把解锁限定换装立绘时记录其 ID */
  unlockedAltHostessId?: string
}

export interface Financing { amount: number; until: number; relaxedMargin: number }
export interface Protection { price: number; qty: number; rate: number; until: number }
export type CategoryAmounts = Partial<Record<Category, number>>
export interface TradeRecord {
  assetId: string
  assetName: string
  side: Side
  pnl: number
  retPct: number
  holdDays: number
}
export interface Ledger {
  trading: number; incidental: number; services: number; equipment: number; fees: number; poker: number; interest: number
  openingWorth: number; openingStats: FiveStats; openingPrices: Record<string, number>
  yearOpeningWorth: number; yearOpeningStats: FiveStats; yearOpeningPrices: Record<string, number>
  openingUnrealized?: number; hadTrade?: boolean; bigWin?: boolean; forcedCloses?: number
  reputationChanges?: Record<string, number>
  restoredMonth?: true; restoredYear?: true
  realizedByCat: CategoryAmounts
  trades?: TradeRecord[]
}
export interface CategoryPerformance {
  category: Category; label: string; marketReturnPct: number; held: boolean
  realizedPnl: number; unrealizedPnl: number; holdingValue: number
}
export interface StatementHolding {
  id: string; name: string; category: Category; side: Side | 'home'
  holdingValue: number; unrealizedPnl: number; unrealizedPnlPct: number
}
export interface AssetPerformance {
  categories: CategoryPerformance[]; holdings: StatementHolding[]
  totalRealizedPnl: number; totalUnrealizedPnl: number
  partialHistory?: true
}
export interface PersonalSummary {
  income: { allowance: number; salary: number; dividend: number; coupon: number; rent: number; trading: number; incidental: number }
  expenses: { living: number; housing: number; mortgage: number; interest: number; services: number; equipment: number; fees: number; poker: number }
  netCashFlow: number; netWorthChange: number; statGrowth: FiveStats
}
export interface AnnualSummary extends PersonalSummary {
  year: number; monthsCovered: number; assetPerformance: AssetPerformance; annualReturnPct: number
}
export interface MacroReportPeriod {
  regimeId: string
  regimeName: string
  months: number
  ongoing: boolean
}
export interface MacroReport {
  year: number
  month: number
  regimeId: string
  regimeName: string
  feature: string
  categoryReturns: Record<Category, number>
  history: MacroReportPeriod[]
}
export interface MonthlyBattleReport {
  salaryIncome: number
  investmentProfit: number
  investmentReturnPct: number
  cnReturnPct: number
  excessOverCnPct: number
  tradeCount: number
  winCount: number
  winRatePct: number | null
  bestTrade?: TradeRecord
  worstTrade?: TradeRecord
}
export interface MonthlyStatement extends Bill, PersonalSummary {
  lifeReasons?: string[]
  circleTitle?: string
  hadTrade?: boolean
  reputationChanges?: Record<string, number>
  overdraftInterest?: number
  forcedLiquidation?: number
  assetPerformance?: AssetPerformance
  macroReport?: MacroReport
  battleReport?: MonthlyBattleReport
  annual?: AnnualSummary
}
export type SignalSource = 'news' | 'npc' | 'card' | 'report' | 'field' | 'calendar' | 'street'
export type SignalResult = 'hit' | 'miss' | 'flat'
export interface Signal {
  id: string
  source: SignalSource
  sourceId?: string
  topic?: IntelTopic
  assetId: string
  direction: 1 | -1 | 0
  strength: 1 | 2 | 3
  reading?: number
  precise?: number
  confidence: number
  from: number
  until: number
  truth: 1 | -1 | 0
  result?: SignalResult
  quote?: string
  timingLabel?: string
  mailId?: string
  cardName?: string
  cardTier?: number
  startPrice?: number
  actualReturn?: number
  actualPath?: number[]
  playerPnl?: number
  creditWarning?: string
  drawdownBand?: '低' | '中' | '高'
  regimeWind?: '顺风' | '逆风' | '中性'
  calm?: boolean
  proactive?: boolean
  attributedProfit?: number
  trackedSide?: Side
  trackedQty?: number
  trackedEntry?: number
}
export interface NpcRecord { hit: number; total: number }
export interface VenueLog {
  daily: Record<string, number>
  monthly: Record<string, number>
  cityEventDay?: number
  strollCount: number
}
export interface PendingCityEvent {
  eventId: string
  districtId: DistrictId
  dayKey: number
}
export interface PendingInvestment {
  id: string
  name: string
  amount: number
  settleWeek: number
  repayNpcId?: string
  multiplier: number
  winProb: number
  hash: number
}
export interface CityBuffs {
  salaryBonusMonth?: number
  rentDeltaMonth?: number
  rentDelta?: number
  extraEnergyMonth?: number
  gearDiscount?: number
}
export interface OutingLines {
  title: string; energy: number; cash: number
  experience?: string; people?: string; notes?: string[]
  field?: { assetId: string; scene: string; reading: number; untilWeek: number }
}
export interface StrollOutcome {
  lines?: OutingLines
  id: number
  districtId: DistrictId
  venueId: string
  summary: string
  at?: number
  cityEventTriggered?: boolean
}
export interface CloseSummary {
  id: number
  assetId: string
  assetName: string
  side: Side
  holdDays: number
  retPct: number
  pnl: number
  title: string
  bigWin: boolean
}
export interface RevealBanner {
  id: number
  kind: 'hit' | 'trap'
  assetId: string
  assetName: string
  npcId?: string
  leadDays: number
  movePct: number
  pnl: number
  limitState?: 'up' | 'down' | null
}
export interface WorthPoint { week: number; worth: number; milestone?: number; event?: string }
export interface LastMeeting {
  id: number
  npcId: string
  signalId: string
  topic: IntelTopic
  intimacyGain: number
  energySpent: number
}
export interface StatUnlockBanner {
  id: number
  stat: Stat
  threshold: number
  label: string
}
export interface ActiveCommission {
  id: string
  templateId: string
  npcId: string
  title: string
  desc: string
  issuedWeek: number
  deadlineWeek: number
  progress: number
  target: number
  rewardLabel: string
}
export interface Clue { assetId: string; week: number; untilWeek: number; keyword: string; returns: number[]; defaults: number[] }
export interface MailChoice { id: string; label: string; effect: 'cash' | 'reputation' | 'training' | 'clue' | 'introduce' | 'bond' | 'hardship'; value: number; npcId?: string }
export interface MailItem {
  preview?: boolean; postedAt?: string; event?: WorldEvent | LegacyEvent; id: string; week: number
  category: 'market' | 'npc' | 'bill'; title: string; body: string; read: boolean
  assetId?: string; npcId?: string; signalId?: string; reviewNpcId?: string; bondStoryKey?: string; commissionId?: string
  choices?: MailChoice[]; reply?: string; clue?: Clue; statement?: MonthlyStatement
}
export interface MarketEffect {
  budget?: number
  direction?: 1 | -1
  id: string; assetId: string; until: number; rate: number; start: number
}
export interface Profile { name: string; age: number; origin: OriginId; avatar: Avatar }
export interface Quote {
  price: number; open: number; weekOpen: number; history: number[]; steps: number[]
  defaultLoss: number; eventLosses?: Record<number, number>; creditSpread: number; creditShocks?: Record<number, number>; insight: string
  limitState?: 'up' | 'down' | null
  carryShock?: number
}
export type Side = 'long' | 'short'
export type Leverage = 1 | 2 | 3
export interface Position {
  stopUntil?: number; marginSafeUntil?: number
  godMode?: boolean; godQty?: number; godCost?: number
  openedAt?: number; signalId?: string; signalNpcId?: string; peakPct?: number; troughPct?: number
  financing: Financing[]; protection?: Protection; openingFees: number; side: Side; qty: number; entry: number; margin: number; interestBase: number
}
export interface Property { signalId?: string; signalNpcId?: string; openingFees?: number; godMode?: boolean; basis: number; loan: number; principal: number; freeUntil?: number; protection?: Protection }
export interface Bill {
  month: number; salary: number; extra: number; dividend: number; coupon: number; rent: number
  living: number; housing: number; mortgage: number; principal: number; interest: number; net: number
}
export interface News { week: number; text: string }
export interface Relationship {
  visits: number; commission?: boolean; profitSignals?: string[]; helped?: boolean
  recoveryWeek: number; mealWeek?: number; tableWeek?: number; signalMonth?: number; cardWeek?: number
  friendWeek?: number; retryWeek?: number
}
export interface Game {
  pendingLifeEvent: string | null
  lifeChoices: import('./lifeLine').LifeChoice[]
  crew: string[]; crewEditMonth?: number
  relations: Record<string, Relationship>
  socialPrices: Record<string, number[]>; hardship?: { npcId: string; mailId: string }

  session: Session; phase: MarketPhase
  /** 默认 206 个月（17 年）；开启 endless 后可无限推进 */
  totalMonths: number
  endless?: boolean
  factorStartWeek?: number
  warnedEvents?: string[]
  weekEvents?: WorldEvent[]
  gatesPassed: string[]; weeklyTraining: Record<TrainableStat, number>; circle: number
  lastExerciseWeek: number; exerciseWeeks: number; winningYears: number; predictionHits: number
  stats: FiveStats; xp: FiveStats; equipment: string[]; contacts: Record<string, number>; favor: Record<string, number>; reputation: number
  inbox: MailItem[]; lastClue: Clue | null; effects: MarketEffect[]; insights: Record<string, { until: number; text: string }>
  signals: Signal[]; npcRecord: Record<string, NpcRecord>
  lastMeeting?: LastMeeting
  unlockedStatTiers?: string[]
  statUnlockBanner?: StatUnlockBanner
  districtVisits?: Record<DistrictId, number>
  visitedVenues?: string[]
  seenCityEvents?: string[]
  commissions?: ActiveCommission[]
  completedCommissions?: number
  bondStoriesSent?: string[]
  storyFlags?: Record<string, boolean>
  achievements?: string[]
  rentDiscountMonths?: number
  rentDiscountAmount?: number
  quarterDiscountUsed?: number
  venueLog: VenueLog; pendingCityEvent: PendingCityEvent | null; pendingInvestments: PendingInvestment[]
  cityBuffs: CityBuffs; lastStroll?: StrollOutcome
  unlockedMilestones: number[]; lastMilestone?: { id: number; amount: number }
  worthHistory: WorthPoint[]
  lastClose?: CloseSummary
  revealBanner?: RevealBanner
  bannerSeenDay?: Record<string, number>
  /** T027：商K 与牌局每周次数、上香保底、进行中的小游戏与待领奖励 */
  ktvLeft: number
  tableLeft: number
  /** 对每位商K陪侍当前连胜把数（达 5 连胜永久解锁该陪侍限定换装立绘） */
  hostessStreaks?: Record<string, number>
  unlockedHostessAlts?: string[]
  hostessAltActive?: Record<string, boolean>
  debtMonths?: number
  sideHustleMonth?: number
  incensePity?: boolean
  activeMinigame: ActiveMinigame | null
  pendingOffer: PendingOffer | null
  pendingCard: ItemId | null; collection: ItemId[]
  pendingStatement: MonthlyStatement | null; ledger: Ledger
  milestones: { fiPeak: number; commodityTrades: number; foreignProfit: number; techProfit: number }; creditRescued: boolean
  seed: number; rng: number; person: Profile; cash: number; startingWorth: number
  week: number; tick: number; closed: boolean; ended: boolean; script: Period[]; quotes: Record<string, Quote>
  dividendRates: Record<string, number>
  positions: Record<string, Position>; homes: Record<string, Property>
  energy: number; outing: OutingState
  inventory: ItemId[]; perks: Partial<Record<ItemId, string>>
  bills: MonthlyStatement[]; news: News[]; notice: string; noticeId: number
}

export function maxCards(g: Pick<Game, 'unlockedMilestones' | 'unlockedStatTiers'> & { stats?: Pick<FiveStats, 'wealth'> }) {
  const milestoneBonus = g.unlockedMilestones?.includes(1_000_000) ? 1 : 0
  const wealthBonus = (g.stats?.wealth ?? 0) >= 75 || g.unlockedStatTiers?.includes('wl_75') ? 1 : 0
  return MAX_CARDS + milestoneBonus + wealthBonus
}
export function weeklyMinigameCap(g: Pick<Game, 'unlockedMilestones'>): number {
  return 2 + Number(g.unlockedMilestones?.includes(5_000_000))
}
export const clock = (g: Pick<Game, 'week' | 'tick'>) => g.week * TICKS + g.tick
type CrewState = Pick<Game, 'crew' | 'contacts'>
export const hasPassive = (g: CrewState, p: PassiveEffect) => g.crew.includes(passiveOwner[p]) && !!g.contacts[passiveOwner[p]]
export function passiveStrength(g: CrewState, p: PassiveEffect) {
  return hasPassive(g, p) ? socialRules.strength[g.contacts[passiveOwner[p]] - 1] : 0
}
export const passiveAmount = (g: CrewState, p: PassiveEffect, key: keyof typeof passiveValues = p) =>
  passiveStrength(g, p) * passiveValues[key]
export const active = (g: Game, id: ItemId, assetId: string, time = clock(g)) =>
  g.effects.some(e => e.id === id && (e.assetId === assetId || e.assetId === 'global') && e.start <= time && e.until > time)
export function announce(g: Game, text: string) { g.notice = text; g.noticeId++ }
export function report(g: Game, text: string) { announce(g, text); g.news.push({ week: g.week, text }) }
