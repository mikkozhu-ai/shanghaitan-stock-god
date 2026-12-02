import { equipment, statKeys, type FiveStats } from '../content/places'
import { npcById } from '../content/roster'
import { BARS_PER_DAY, HISTORY_LIMIT } from './calendar'
import { migrateClock } from './migrateClock'
import { maxEnergy } from './stats'
import { assets } from '../content/assets'
import { origins, portraits } from '../content/origins'
import { cards } from '../content/cards'
import { traits } from '../content/events'
import { TOTAL_MONTHS, TOTAL_WEEKS, type Period } from './macro'
import { regimes } from '../content/macro'
import { type Game, type MonthlyStatement, MAX_ITEMS, TICKS, assetById } from './model'
import { netWorth } from './trading'
import { titleFor } from './state'
import type { Card } from './poker'

export const SAVE_KEY = 'shanghaitan-v2-core'
const legacy = ['shanghaitan-landscape-v4', 'shanghaitan-pixel-v3', 'shanghaitan-pixel-v2', 'shanghaitan-2008-v2', 'shanghaitan-1992-v1']
export interface StoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
export interface Result { id: string; name: string; worth: number; title: string }
export interface Archive { game: Game | null; history: Result[]; crt: boolean }
const empty = (): Archive => ({ game: null, history: [], crt: false })
const int = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max
const finite = Number.isFinite
const positive = (n: number) => finite(n) && n > 0
const knownCard = (id: unknown) => cards.some(c => c.id === id)
const playingCard = (c: Card) => int(c.rank, 2, 14) && ['♠', '♥', '♦', '♣'].includes(c.suit)
const resultValid = (r: Result) => r && typeof r.id === 'string' && typeof r.name === 'string' &&
  typeof r.title === 'string' && finite(r.worth)

function validScript(script: Period[]) {
  let month = 0
  if (!Array.isArray(script)) return false
  for (const p of script) {
    if (p.start !== month || !int(p.months, 1, TOTAL_MONTHS - month) || !int(p.regime, 0, regimes.length - 1)) return false
    month += p.months
  }
  return month === TOTAL_MONTHS
}
const statsValid = (s: FiveStats, max: number) => statKeys.every(k => int(s[k], 0, max))
const count = (v: number) => int(v, 0, Number.MAX_SAFE_INTEGER)
const asset = (id: string) => Object.hasOwn(assetById, id)
const npc = (id: string) => Object.hasOwn(npcById, id)
function validStatement(b: MonthlyStatement) {
  return int(b.month, 0, 205) && [b.salary, b.coupon, b.rent, b.extra, b.living, b.housing, b.mortgage, b.principal, b.interest, b.net, b.netCashFlow, b.netWorthChange,
  b.income.salary, b.income.coupon, b.income.rent, b.income.trading, b.income.incidental, b.expenses.living, b.expenses.housing, b.expenses.mortgage,
  b.expenses.interest, b.expenses.services, b.expenses.equipment, b.expenses.fees, b.expenses.poker, ...statKeys.map(k => b.statGrowth[k])].every(finite)
}
function validCore(g: Game) {
  const clueValid = (c: NonNullable<Game['lastClue']>) => asset(c.assetId) && int(c.week, 0, 823) && int(c.untilWeek, c.week, 823) &&
    typeof c.keyword === 'string' && c.returns.length === c.untilWeek - c.week + 1 && c.returns.every(finite) && c.defaults.every(w => int(w, c.week, c.untilWeek))
  return statsValid(g.stats, 100) && statsValid(g.xp, 9) && int(g.reputation, 0, 100) &&
    Array.isArray(g.equipment) && new Set(g.equipment).size === g.equipment.length && g.equipment.every(id => equipment.some(e => e.id === id)) &&
    Object.keys(g.contacts).length >= 2 && Object.entries(g.contacts).every(([id, lv]) => npc(id) && int(lv, 1, 5)) &&
    [g.swapFuel, g.nextFreeSwaps, g.luckyHands].every(count) && g.collection.every(knownCard) &&
    (g.pendingCard === null || (knownCard(g.pendingCard) && g.inventory.length === MAX_ITEMS && !g.table)) &&
    (g.pendingStatement === null || (validStatement(g.pendingStatement) && !g.ended && g.week % 4 === 3 && g.closed && g.tick === TICKS - 1)) &&
    g.bills.every(validStatement) && (g.lastClue === null || clueValid(g.lastClue)) &&
    typeof g.creditRescued === 'boolean' && [g.milestones.fiPeak, g.milestones.foreignProfit, g.milestones.techProfit, g.milestones.commodityTrades].every(finite) &&
    statsValid(g.ledger.openingStats, 100) && [g.ledger.openingWorth, g.ledger.interest, g.ledger.trading, g.ledger.incidental, g.ledger.poker,
    g.ledger.services, g.ledger.equipment, g.ledger.fees].every(finite) &&
    g.effects.every(e => knownCard(e.id) && (asset(e.assetId) || e.assetId === 'global') && count(e.start) && count(e.until) && finite(e.rate)) &&
    Object.entries(g.insights).every(([id, v]) => asset(id) && count(v.until) && typeof v.text === 'string') &&
    g.inbox.every((m, i) => m.id === 'm' + i && int(m.week, 0, g.week) && typeof m.read === 'boolean' && ['market', 'npc', 'bill'].includes(m.category) &&
      typeof m.title === 'string' && typeof m.body === 'string' && (!m.assetId || asset(m.assetId)) && (!m.npcId || npc(m.npcId)) &&
      (!m.clue || clueValid(m.clue)) && (!m.statement || validStatement(m.statement)) &&
      (!m.choices || m.choices.every(c => typeof c.id === 'string' && typeof c.label === 'string' && finite(c.value) &&
        ['cash', 'reputation', 'training', 'clue', 'introduce'].includes(c.effect) && (!c.npcId || npc(c.npcId)))))
}
function validGame(g: Game | null): boolean {
  try {
    if (!g || !validCore(g)) return false
    if (!g || !int(g.seed, 0, 0xffffffff) || !int(g.rng, 0, 0xffffffff) ||
      !int(g.week, 0, TOTAL_WEEKS - 1) || !int(g.tick, 0, TICKS - 1) || typeof g.closed !== 'boolean' || (g.closed && (g.tick + 1) % BARS_PER_DAY !== 0) || !finite(g.cash) || !positive(g.startingWorth) ||
      !int(g.energy, 0, maxEnergy(g)) || !int(g.hands, 0, 3) || typeof g.rested !== 'boolean' || typeof g.ended !== 'boolean' ||
      typeof g.notice !== 'string' || !int(g.noticeId, 0, Number.MAX_SAFE_INTEGER) ||
      typeof g.person.name !== 'string' || !int(g.person.age, 18, 120) || !Object.hasOwn(origins, g.person.origin) ||
      !portraits.some(p => p.id === g.person.avatar)) return false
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
    if (!g.inventory.every(knownCard) || g.inventory.length > MAX_ITEMS || !g.traits.every(t => Object.hasOwn(traits, t))) return false
    if (g.table) {
      const t = g.table
      const all = [...t.hand, ...t.remaining]
      if (t.hand.length !== 3 || !all.every(playingCard) || new Set(all.map(c => c.suit + c.rank)).size !== all.length ||
        !int(t.swaps, 0, Number.MAX_SAFE_INTEGER) || !int(t.freeSwaps, 0, t.swaps) || typeof t.lucky !== 'boolean' || ![0, 3].includes(t.offers.length) || !t.offers.every(knownCard)) return false
    } else if (g.table !== null) return false
    return Array.isArray(g.bills) && g.bills.every(b => int(b.month, 0, 205) && [b.salary, b.extra, b.coupon, b.rent, b.living, b.housing,
    b.mortgage, b.principal, b.interest, b.net].every(finite)) && Array.isArray(g.news) && g.news.every(n => int(n.week, 0, g.week) && typeof n.text === 'string')
  } catch { return false }
}
export function saveArchive(store: StoragePort | undefined, archive: Archive) {
  try {
    if (!store) return false
    store.setItem(SAVE_KEY, JSON.stringify({ version: 2, ...archive }))
    return true
  } catch { return false }
}
export function loadArchive(store?: StoragePort): Archive {
  const archive = empty()
  if (!store) return archive
  try {
    const data = JSON.parse(store.getItem(SAVE_KEY) ?? 'null')
    if (data?.version === 2) {
      try { migrateClock(data.game) } catch { data.game = null }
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
