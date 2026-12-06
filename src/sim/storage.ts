import { migrateLife, validLife } from './lifeLine'
import { initializeGrowth, refreshDerivedStats } from './derivedStats'
import { xpCost } from './training'
import { growth, trainableStats, circles } from '../content/growth'
import { assets, categories } from '../content/assets'
import { cards, type ItemId } from '../content/cards'
import { cityEventById } from '../content/cityEvents'
import { migrateOuting, validOuting } from './migrateOuting'
import { hostessById } from '../content/hostesses'
import { regimes } from '../content/macro'
import { allAvatars, migrateAvatar, origins, type OriginId } from '../content/origins'
import { districtById, equipment, normalizeDistrict, statKeys, type FiveStats } from '../content/places'
import { migrateSocial, validSocial } from './migrateSocial'
import { npcById } from '../content/roster'
import { statUnlocks } from '../content/statUnlocks'
import { netWorthMilestones } from '../content/tradeTitles'
import { BARS_PER_SESSION, dateAt, HISTORY_LIMIT, sessionAt } from './calendar'
import { initialDividendRates } from './dividends'
import { TOTAL_MONTHS, type Period } from './macro'
import { migrateBulletins, migrateFixedIncome } from './migrateBulletins'
import { migrateClock } from './migrateClock'
import {
  assetById, clock, maxCards, TICKS, weeklyMinigameCap,
  type AssetPerformance, type Game, type MonthlyStatement, type PersonalSummary, type Signal,
} from './model'
import { snapshotPrices } from './performance'
import { titleFor } from './state'
import { maxEnergy } from './stats'
import { netWorth } from './trading'

type LastMeetingV2 = NonNullable<Game['lastMeeting']> & { xpGain?: number }

export const SAVE_KEY = 'shanghaitan-v2-core'
const legacy = ['shanghaitan-landscape-v4', 'shanghaitan-pixel-v3', 'shanghaitan-pixel-v2', 'shanghaitan-2008-v2', 'shanghaitan-1992-v1']
export interface StoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
export interface Result { id: string; name: string; worth: number; title: string }
export interface Archive { game: Game | null; history: Result[]; crt: boolean }
const empty = (): Archive => ({ game: null, history: [], crt: false })
const int = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max
const finite = Number.isFinite
const positive = (n: number) => finite(n) && n > 0
const knownCard = (id: unknown): id is ItemId => cards.some(c => c.id === id)
const resultValid = (r: Result) => r && typeof r.id === 'string' && typeof r.name === 'string' &&
  typeof r.title === 'string' && finite(r.worth)

/** T027 §3.4：旧 72 张卡池中被删除的卡 → 同品质新卡映射表 */
export const legacyCardMap: Record<string, ItemId> = {
  // 旧 v1 杠杆券
  double: 'blockEntry',
  triple: 'rally',
  // 散牌（Tier 1）
  brief: 'gossip',
  chip: 'coffee',
  credit: 'fee',
  frugal: 'coffee',
  morningPaper: 'coffee',
  // 对子（Tier 2）
  borrow: 'blockEntry',
  chill: 'probe',
  notes: 'intro',
  pairTrade: 'put',
  nightShift: 'intro',
  pokerDinner: 'intro',
  // 顺子（Tier 3）
  clo: 'discount',
  snipe: 'ignite',
  artDiscount: 'discount',
  distressedDebt: 'discount',
  cloAudit: 'discount',
  channelCheck: 'eye',
  freightBook: 'ignite',
  fabSchedule: 'eye',
  trialReadout: 'ignite',
  trendRider: 'reverse',
  dayTrade: 'reverse',
  swapDesk: 'discount',
  // 金花（Tier 4）
  coupon: 'down',
  luck: 'letter',
  earningsCall: 'cycle',
  auctionHome: 'down',
  oilDesk: 'limitBoard',
  privateDeposit: 'letter',
  waferOrder: 'limitBoard',
  cardExhibit: 'down',
  gridBot: 'floor',
  marginWaiver: 'floor',
  copyTrade: 'floor',
  // 顺金（Tier 5）
  sedanChair: 'rally',
  northbound: 'rally',
  blackSwan: 'shield',
  cardSharp: 'dividend',
  // 豹子（Tier 6）
  fortune: 'godMode',
  bankerSeat: 'takeover',
  goldSeat: 'vipSeat',
}

export function mapLegacyCardId(id: string): ItemId | null {
  if (knownCard(id)) return id
  return legacyCardMap[id] ?? null
}

function validScript(script: Period[]) {
  let month = 0
  if (!Array.isArray(script) || script.length === 0) return false
  for (const p of script) {
    if (p.start !== month || !int(p.months, 1, TOTAL_MONTHS) || !int(p.regime, 0, regimes.length - 1)) return false
    month += p.months
  }
  return month >= TOTAL_MONTHS && month % TOTAL_MONTHS === 0
}
const statsValid = (s: FiveStats, max: number) => statKeys.every(k => int(s[k], 0, max))
const count = (v: number) => int(v, 0, Number.MAX_SAFE_INTEGER)
const asset = (id: string) => Object.hasOwn(assetById, id)
const npc = (id: string) => Object.hasOwn(npcById, id)
function validSignal(s: Signal) {
  return s && typeof s.id === 'string' && ['news', 'npc', 'card', 'report', 'field', 'calendar', 'street'].includes(s.source) &&
    asset(s.assetId) && [-1, 0, 1].includes(s.direction) && [1, 2, 3].includes(s.strength) &&
    finite(s.confidence) && s.confidence >= 0 && s.confidence <= 1 &&
    count(s.from) && count(s.until) && [-1, 0, 1].includes(s.truth) &&
    (s.result === undefined || ['hit', 'miss', 'flat'].includes(s.result))
}
function validPerformance(p: AssetPerformance) {
  return finite(p.totalRealizedPnl) && finite(p.totalUnrealizedPnl) &&
    Array.isArray(p.categories) && p.categories.length === Object.keys(categories).length &&
    new Set(p.categories.map(c => c.category)).size === p.categories.length &&
    p.categories.every(c => Object.hasOwn(categories, c.category) && c.label === categories[c.category] &&
      typeof c.held === 'boolean' && [c.marketReturnPct, c.realizedPnl, c.unrealizedPnl, c.holdingValue].every(finite)) &&
    Array.isArray(p.holdings) && p.holdings.every(h => asset(h.id) && assetById[h.id].category === h.category &&
      typeof h.name === 'string' && ['long', 'short', 'home'].includes(h.side) &&
      [h.holdingValue, h.unrealizedPnl, h.unrealizedPnlPct].every(finite))
}
function validSummary(b: PersonalSummary) {
  return [b.netCashFlow, b.netWorthChange,
    b.income.allowance, b.income.salary, b.income.dividend, b.income.coupon, b.income.rent, b.income.trading, b.income.incidental, b.expenses.living, b.expenses.housing, b.expenses.mortgage,
    b.expenses.interest, b.expenses.services, b.expenses.equipment, b.expenses.fees, b.expenses.poker, ...statKeys.map(k => b.statGrowth[k])].every(finite)
}
function validStatement(b: MonthlyStatement) {
  const d = dateAt(b.month * 4), a = b.annual
  return int(b.month, 0, 100_000) && [b.salary, b.dividend, b.coupon, b.rent, b.extra, b.living, b.housing, b.mortgage,
    b.principal, b.interest, b.net].every(finite) && validSummary(b) &&
    (!b.assetPerformance || validPerformance(b.assetPerformance)) &&
    (!a || (d.month === 12 && d.year === a.year && int(a.monthsCovered, 1, 12) && finite(a.annualReturnPct) &&
      validSummary(a) && validPerformance(a.assetPerformance)))
}
function validMinigame(g: Game) {
  const m = g.activeMinigame
  if (m !== null) {
    if (m.kind === 'ktv') {
      if (!hostessById[m.hostessId] || !Array.isArray(m.roundSeeds) || m.roundSeeds.length !== 5 || !finite(m.fee)) return false
    } else if (m.kind === 'table') {
      if (!int(m.seed, 0, 0xffffffff) || !Array.isArray(m.npcIds) || m.npcIds.length !== 6 || !m.npcIds.every(npc) || !finite(m.fee)) return false
    } else return false
  }
  const o = g.pendingOffer
  if (o !== null) {
    if (!['ktv', 'table'].includes(o.source) || !int(o.tier, 1, 6) || !Array.isArray(o.offers) ||
      o.offers.length < 1 || o.offers.length > 3 || !o.offers.every(knownCard)) return false
  }
  return true
}
function validCore(g: Game) {
  const maxWeek = Math.max(823, g.week + 64)
  const clueValid = (c: NonNullable<Game['lastClue']>) => asset(c.assetId) && int(c.week, 0, maxWeek) && int(c.untilWeek, c.week, maxWeek) &&
    typeof c.keyword === 'string' && c.returns.length === c.untilWeek - c.week + 1 && c.returns.every(finite) && c.defaults.every(w => int(w, c.week, c.untilWeek))
  return validLife(g) && validMinigame(g) && statsValid(g.stats, 100) && trainableStats.every(k => int(g.xp[k], 0, xpCost(g.stats[k])) && count(g.weeklyTraining[k])) &&
    Array.isArray(g.gatesPassed) && g.gatesPassed.every(id => trainableStats.some(k => growth.gates.some(n => id === k + n))) &&
    int(g.lastExerciseWeek, -1, g.week) && g.xp.wealth === 0 && g.xp.background === 0 &&
    int(g.circle, 0, circles.length - 1) && [g.exerciseWeeks, g.winningYears, g.predictionHits].every(count) && int(g.reputation, 0, 100) &&
    Array.isArray(g.equipment) && new Set(g.equipment).size === g.equipment.length && g.equipment.every(id => equipment.some(e => e.id === id)) &&
    Object.keys(g.contacts).length >= 2 && Object.entries(g.contacts).every(([id, lv]) => npc(id) && int(lv, 1, 5)) &&
    validSocial(g) && Array.isArray(g.signals) && g.signals.every(validSignal) &&
    Object.entries(g.npcRecord).every(([id, r]) => npc(id) && count(r.hit) && count(r.total) && r.hit <= r.total) &&
    g.venueLog && typeof g.venueLog === 'object' && count(g.venueLog.strollCount) &&
    (g.pendingCityEvent === null || (Object.hasOwn(cityEventById, g.pendingCityEvent.eventId) && Object.hasOwn(districtById, g.pendingCityEvent.districtId) && count(g.pendingCityEvent.dayKey))) &&
    Array.isArray(g.pendingInvestments) && g.pendingInvestments.every(inv => typeof inv.id === 'string' && positive(inv.amount) && count(inv.settleWeek) && positive(inv.multiplier) && finite(inv.winProb)) &&
    g.cityBuffs && typeof g.cityBuffs === 'object' &&
    int(g.ktvLeft, 0, 10) && int(g.tableLeft, 0, 10) &&
    g.collection.every(knownCard) &&
    (g.pendingCard === null || (knownCard(g.pendingCard) && g.inventory.length === maxCards(g))) &&
    (g.pendingStatement === null || (validStatement(g.pendingStatement) && !g.ended && g.week % 4 === 3 && g.closed && g.tick === TICKS - 1)) &&
    g.bills.every(validStatement) && (g.lastClue === null || clueValid(g.lastClue)) &&
    typeof g.creditRescued === 'boolean' && [g.milestones.fiPeak, g.milestones.foreignProfit, g.milestones.techProfit, g.milestones.commodityTrades].every(finite) &&
    assets.every(a => positive(g.ledger.openingPrices[a.id]) && positive(g.ledger.yearOpeningPrices[a.id])) &&
    Object.entries(g.ledger.realizedByCat).every(([key, value]) => Object.hasOwn(categories, key) && finite(value)) &&
    statsValid(g.ledger.yearOpeningStats, 100) && finite(g.ledger.yearOpeningWorth) &&
    statsValid(g.ledger.openingStats, 100) && [g.ledger.openingWorth, g.ledger.interest, g.ledger.trading, g.ledger.incidental, g.ledger.poker,
      g.ledger.services, g.ledger.equipment, g.ledger.fees].every(finite) &&
    g.effects.every(e => knownCard(e.id) && (asset(e.assetId) || e.assetId === 'global') && count(e.start) && count(e.until) && finite(e.rate) && (e.id !== 'shield' || (finite(e.budget) && e.budget! >= 0))) &&
    Object.entries(g.insights).every(([id, v]) => asset(id) && count(v.until) && typeof v.text === 'string') &&
    g.inbox.every((m, i) => m.id === 'm' + i && int(m.week, 0, g.week) && typeof m.read === 'boolean' && ['market', 'npc', 'bill'].includes(m.category) &&
      typeof m.title === 'string' && typeof m.body === 'string' && (!m.assetId || asset(m.assetId)) && (!m.npcId || npc(m.npcId)) &&
      (!m.clue || clueValid(m.clue)) && (!m.statement || validStatement(m.statement)) &&
      (!m.choices || m.choices.every(c => typeof c.id === 'string' && typeof c.label === 'string' && finite(c.value) &&
        ['cash', 'reputation', 'training', 'clue', 'introduce', 'bond', 'hardship'].includes(c.effect) && (!c.npcId || npc(c.npcId)))))
}
function validClock(g: Game) {
  if (!int(g.week, 0, 400_000) || !int(g.tick, 0, TICKS - 1) || g.session !== sessionAt(g.tick)) return false
  if (g.closed === false) return g.phase === 'trading'
  if (g.closed !== true || (g.tick + 1) % BARS_PER_SESSION !== 0) return false
  if (g.week % 4 === 3 && g.tick === TICKS - 1) return g.phase === 'statement' && (!!g.pendingStatement || g.ended)
  if (g.tick === TICKS - 1) return g.phase === 'weekend' || g.phase === 'breakToDay'
  return g.phase === (g.session === 'day' ? 'breakToNight' : 'breakToDay')
}
function validGame(g: Game | null): boolean {
  try {
    if (!g || !validClock(g) || !validCore(g)) return false
    if (!int(g.seed, 0, 0xffffffff) || !int(g.rng, 0, 0xffffffff) ||
      !finite(g.cash) || !positive(g.startingWorth) ||
      !int(g.energy, 0, maxEnergy(g)) || !validOuting(g) || typeof g.ended !== 'boolean' ||
      typeof g.notice !== 'string' || !int(g.noticeId, 0, Number.MAX_SAFE_INTEGER) ||
      typeof g.person.name !== 'string' || !int(g.person.age, 14, 200) || !Object.hasOwn(origins, g.person.origin) ||
      !allAvatars.includes(g.person.avatar)) return false
    if (!validScript(g.script)) return false
    if (!assets.every(a => {
      const q = g.quotes[a.id]
      return q && positive(q.price) && positive(q.open) && positive(q.weekOpen) && q.history.length > 0 && q.history.length <= HISTORY_LIMIT &&
        q.history.every(positive) && q.steps.length === TICKS && q.steps.every(finite) && finite(q.defaultLoss) && finite(q.creditSpread) && typeof q.insight === 'string'
    })) return false
    if (!Object.entries(g.positions).every(([id, p]) => Object.hasOwn(assetById, id) && !assetById[id].down && ['long', 'short'].includes(p.side) &&
      positive(p.entry) && positive(p.margin) && int(p.qty, 1, Number.MAX_SAFE_INTEGER) && finite(p.interestBase) && p.interestBase >= 0 && finite(p.openingFees) && Array.isArray(p.financing) && p.financing.every(f => [f.amount, f.until, f.relaxedMargin].every(finite)) && (!p.protection || Object.values(p.protection).every(finite)))) return false
    if (!Object.entries(g.homes).every(([id, h]) => assetById[id]?.down && positive(h.basis) &&
      finite(h.loan) && h.loan >= 0 && finite(h.principal) && h.principal >= 0 && (h.freeUntil === undefined || finite(h.freeUntil)))) return false
    if (!Object.entries(g.perks).every(([id, v]) => knownCard(id) && (v === 'global' || Object.hasOwn(assetById, v)))) return false
    if (!g.inventory.every(knownCard) || g.inventory.length > maxCards(g)) return false
    return Array.isArray(g.bills) && g.bills.every(b => int(b.month, 0, 100_000) && [b.salary, b.extra, b.coupon, b.rent, b.living, b.housing,
      b.mortgage, b.principal, b.interest, b.net].every(finite)) && Array.isArray(g.news) && g.news.every(n => int(n.week, 0, g.week) && typeof n.text === 'string')
  } catch { return false }
}
export function saveArchive(store: StoragePort | undefined, archive: Archive) {
  try {
    if (!store) return false
    store.setItem(SAVE_KEY, JSON.stringify({ version: 6, ...archive }))
    return true
  } catch { return false }
}
function restoreIdentity(person: Game['person']) {
  if (!Object.hasOwn(origins, person.origin)) {
    const previous = String(person.origin)
    person.origin = previous === 'KTV男模' ? 'host' :
      (Object.keys(origins) as OriginId[]).find(id => origins[id].name === previous) ?? 'coder'
  }
  person.avatar = migrateAvatar(person.avatar, person.origin)
}
/** T027：旧卡池（72→36）与旧牌局存档迁移 */
export function migrateT027(raw: Record<string, unknown>) {
  const g = raw as unknown as Game & Record<string, unknown>

  // 1. 折算旧换牌燃料：每点 ¥200
  const oldFuel = typeof g.swapFuel === 'number' && finite(g.swapFuel) && g.swapFuel > 0 ? Math.trunc(g.swapFuel) : 0
  if (oldFuel > 0) {
    g.cash += oldFuel * 200
    g.ledger.incidental += oldFuel * 200
  }
  // 2. 删除旧牌局及已下线字段
  delete g.table
  delete g.parkedTable
  delete g.hands
  delete g.swapFuel
  delete g.nextFreeSwaps
  delete g.luckyHands
  delete g.pityHighCards
  delete g.pityNoFlush
  delete g.cardSharpHands
  delete g.permanentPassives
  delete g.bankerPlan
  delete g.pendingBanker

  // 3. 初始化新小游戏字段
  const cap = weeklyMinigameCap(g)
  if (typeof g.ktvLeft !== 'number') g.ktvLeft = cap
  if (typeof g.tableLeft !== 'number') g.tableLeft = cap
  if (g.activeMinigame === undefined) g.activeMinigame = null
  if (g.pendingOffer === undefined) g.pendingOffer = null
  if (g.endless === undefined) g.endless = false

  // 4. 替换所有旧卡 ID
  const mapList = (list: unknown) =>
    Array.isArray(list) ? list.map(id => mapLegacyCardId(String(id))).filter((x): x is ItemId => x !== null) : []

  g.inventory = mapList(g.inventory).slice(0, maxCards(g))
  g.collection = [...new Set(mapList(g.collection))]
  if (g.pendingCard !== null && g.pendingCard !== undefined) {
    const mapped = mapLegacyCardId(String(g.pendingCard))
    g.pendingCard = mapped && g.inventory.length === maxCards(g) ? mapped : null
  } else {
    g.pendingCard = null
  }

  // 5. 迁移 perks（保留有效绑定）
  const nextPerks: Partial<Record<ItemId, string>> = {}
  const perkAllowed = new Set<ItemId>(['fee', 'blockEntry', 'down', 'familyCheque'])
  for (const [k, v] of Object.entries(g.perks ?? {})) {
    const mapped = mapLegacyCardId(k)
    if (mapped && perkAllowed.has(mapped) && typeof v === 'string' && (v === 'global' || asset(v))) {
      nextPerks[mapped] ??= v
    }
  }
  g.perks = nextPerks

  // 6. 迁移进行中的 effects（过滤已下线特效）
  const validEffectIds = new Set<ItemId>(['hype', 'probe', 'ignite', 'limitBoard', 'rally', 'blockDesk', 'shortList', 'put', 'floor', 'shield', 'creditLine', 'vipSeat', 'godMode'])
  g.effects = (g.effects ?? []).flatMap(e => {
    const mapped = mapLegacyCardId(String(e.id))
    if (!mapped || !validEffectIds.has(mapped)) return []
    return [{ id: mapped, assetId: e.assetId, start: e.start, until: e.until, rate: e.rate, budget: e.budget, direction: e.direction }]
  })

  // 7. 清理旧持仓字段
  for (const p of Object.values(g.positions ?? {})) {
    delete (p as unknown as Record<string, unknown>).trendWeek
  }
}

function migrateSignals(g: Game) {
  g.npcRecord ??= {}
  if (Array.isArray(g.signals)) return
  const now = clock(g)
  g.signals = Object.entries(g.insights ?? {}).flatMap(([id, v], i) => {
    if (!asset(id) || !count(v.until) || typeof v.text !== 'string') return []
    const dir: 1 | -1 | 0 = v.text.includes('跌') || v.text.includes('▼') || v.text.includes('承压') || v.text.includes('做空')
      ? -1
      : v.text.includes('涨') || v.text.includes('▲') || v.text.includes('做多') || v.text.includes('+')
        ? 1
        : 0
    return [{
      id: `mig_${i}_${id}`,
      source: 'card' as const,
      sourceId: 'gossip',
      cardName: '历史研报',
      cardTier: 1,
      assetId: id,
      direction: dir,
      strength: 1 as const,
      confidence: 1,
      from: Math.min(now, v.until),
      until: v.until,
      truth: dir,
      quote: v.text,
      startPrice: g.quotes[id]?.price ?? 0,
      result: v.until <= now ? 'hit' as const : undefined,
    }]
  })
}
function migrateStroll(g: Game) {
  g.venueLog ??= { daily: {}, monthly: {}, strollCount: 0 }
  g.venueLog.daily ??= {}
  g.venueLog.monthly ??= {}
  g.venueLog.strollCount ??= 0
  if (g.pendingCityEvent) {
    g.pendingCityEvent.districtId = normalizeDistrict(g.pendingCityEvent.districtId)
    if (!Object.hasOwn(cityEventById, g.pendingCityEvent.eventId)) g.pendingCityEvent = null
  } else {
    g.pendingCityEvent = null
  }
  g.pendingInvestments ??= []
  g.cityBuffs ??= {}
  if (g.lastStroll) g.lastStroll.districtId = normalizeDistrict(g.lastStroll.districtId)
  g.totalMonths ??= TOTAL_MONTHS
  g.unlockedMilestones ??= netWorthMilestones.filter(m => m.amount <= Math.max(g.startingWorth, netWorth(g))).map(m => m.amount)
  g.worthHistory ??= [{ week: 0, worth: Math.round(g.startingWorth) }, { week: g.week, worth: Math.round(netWorth(g)) }]
  g.bannerSeenDay ??= {}
  g.ledger.trades ??= []
  g.unlockedStatTiers ??= statUnlocks.filter(u => g.stats[u.stat] >= u.threshold).map(u => u.id)
  g.districtVisits = { bund: 0, lujiazui: 0, jingan: 0, wutong: 0, zhangjiang: 0, qiantan: 0, ...(g.districtVisits ?? {}) }
  g.visitedVenues ??= []
  g.seenCityEvents ??= []
  g.commissions ??= []
  g.completedCommissions ??= 0
  g.bondStoriesSent ??= []
  g.storyFlags ??= {}
  g.achievements ??= []
  if (g.closed && g.tick === TICKS - 1 && g.week % 4 !== 3 && g.phase === 'breakToDay') {
    g.phase = 'weekend'
  }
}
export function loadArchive(store?: StoragePort): Archive {
  const archive = empty()
  if (!store) return archive
  try {
    const data = JSON.parse(store.getItem(SAVE_KEY) ?? 'null')
    if (data?.version === 2 || data?.version === 3 || data?.version === 4 || data?.version === 5 || data?.version === 6) {
      try {
        if (data.game?.person) restoreIdentity(data.game.person)
        const oldClock = data.game && !data.game.phase
        migrateClock(data.game)
        const g: Game | null = data.game
        if (g) {
          migrateBulletins(g, oldClock)
          if (g.dividendRates === undefined) migrateFixedIncome(g)
          g.dividendRates = initialDividendRates(g.dividendRates)
          if (data.version < 6) migrateLife(g)
          migrateSignals(g)
          migrateStroll(g)
          if (data.version < 5) migrateOuting(g)
          g.outing.familiar ??= {}
          if (data.version === 2) {
            initializeGrowth(g)
            if (g.lastMeeting) delete (g.lastMeeting as LastMeetingV2).xpGain
            if (g.pendingStatement) g.pendingStatement.circleTitle = circles[g.circle].title
            // 旧档中达标但尚未登记的档位也要保留。
            for (const u of statUnlocks) if (g.stats[u.stat] >= u.threshold && !g.unlockedStatTiers!.includes(u.id)) g.unlockedStatTiers!.push(u.id)
          }
          if (data.version < 4) migrateSocial(g)
          refreshDerivedStats(g, true)
          g.energy = Math.min(g.energy, maxEnergy(g))
          migrateT027(g as unknown as Record<string, unknown>)
          const shield = g.effects.find(e => e.id === 'shield')
          if (shield && shield.budget === undefined) {
            shield.budget = Math.max(0, netWorth(g) * .2)
            for (const h of [...Object.values(g.positions), ...Object.values(g.homes)]) {
              if (h.protection?.rate === 1) h.protection.rate = .6
            }
          }
          const l = g.ledger
          if (!l.openingPrices || !l.realizedByCat) l.restoredMonth = true
          if (!l.yearOpeningPrices || l.yearOpeningWorth == null || !l.yearOpeningStats) l.restoredYear = true
          if (data.version === 2) {
            l.openingUnrealized ??= g.bills.at(-1)?.assetPerformance?.totalUnrealizedPnl ?? 0
            l.hadTrade ??= !!(l.trades?.length || l.fees)
            for (const bill of g.bills) bill.hadTrade ??= !!(bill.battleReport?.tradeCount || bill.expenses.fees)
          }
          l.openingPrices ??= snapshotPrices(g.quotes)
          l.yearOpeningPrices ??= snapshotPrices(g.quotes)
          l.yearOpeningWorth ??= netWorth(g)
          l.yearOpeningStats ??= { ...g.stats }
          l.realizedByCat ??= {}
          for (const bill of [...g.bills, g.pendingStatement, ...g.inbox.map(m => m.statement)]) {
            if (bill) {
              bill.dividend ??= 0
              bill.income.dividend ??= 0
              bill.income.allowance ??= 0
              if (bill.annual) bill.annual.income.allowance ??= 0
              if (bill.annual) bill.annual.income.dividend ??= 0
            }
          }
        }
      } catch { data.game = null }
      archive.game = validGame(data.game) ? data.game : null
      archive.history = Array.isArray(data.history) ? data.history.filter(resultValid) : []
      archive.crt = data.crt === true
    }
  } catch { /* 无效档案仍可重新开局 */ }
  const oldTitles: Record<string, string> = { legend: '陆家嘴股神', tycoon: '外滩大鳄', elite: '浦江新贵', steady: '稳健理财家', rookie: '沪上小散', bust: '外滩吹风人' }
  for (const key of legacy) {
    try {
      const raw = store.getItem(key)
      if (!raw) continue
      let old
      try { old = JSON.parse(raw) } catch { old = null }
      if (key === 'shanghaitan-landscape-v4' && Array.isArray(old?.history)) {
        for (const r of old.history) if (resultValid(r) && !archive.history.some(h => h.id === r.id)) archive.history.push(r)
      }
      const records = old?.archive?.history
      if (Array.isArray(records)) for (const r of records) {
        if (r && typeof r.id === 'string' && finite(r.equity) && Object.hasOwn(oldTitles, r.ending) && !archive.history.some(h => h.id === r.id))
          archive.history.push({ id: r.id, name: '往届操盘手', worth: r.equity, title: oldTitles[r.ending] })
      }
      if (saveArchive(store, archive)) store.removeItem(key)
    } catch { /* 存储受限时保留原档 */ }
  }
  return archive
}
export function recordGame(archive: Archive, game: Game): Archive {
  const id = 'v2-' + game.seed
  const result = game.ended && !archive.history.some(r => r.id === id)
    ? [{ id, name: game.person.name, worth: netWorth(game), title: titleFor(game) }] : []
  return { ...archive, game, history: [...result, ...archive.history] }
}
