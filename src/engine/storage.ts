
import { assets } from '../data/assets'
import { contacts } from '../data/contacts'
import { achievements, endings } from '../data/endings'
import { TOTAL_WEEKS, TICKS_PER_WEEK } from '../data/eras'
import { eventById } from '../data/events'
import type { AchievementId, Game, Result } from '../types/game'

export const SAVE_KEY = 'shanghaitan-pixel-v3'
const LEGACY_KEYS = ['shanghaitan-1992-v1', 'shanghaitan-2008-v2', 'shanghaitan-pixel-v2']
export type Archive = { game: Game | null; history: Result[]; medals: AchievementId[]; muted: boolean; tutorial: boolean }
export type StoragePort = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>
export const emptyArchive = (): Archive => ({ game: null, history: [], medals: [], muted: false, tutorial: false })

type ObjectValue = Record<string, unknown>
const object = (value: unknown): value is ObjectValue => Boolean(value && typeof value === 'object' && !Array.isArray(value))
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const nonnegative = (value: unknown): value is number => finite(value) && value >= 0
const integer = (value: unknown, min: number, max: number) =>
  finite(value) && Number.isSafeInteger(value) && value >= min && value <= max
const arrayOf = (value: unknown, check: (item: unknown) => boolean): boolean => Array.isArray(value) && value.every(check)
const assetKnown = (value: unknown) => assets.some(asset => asset.id === value)
const directionKnown = (value: unknown) => value === 'bullish' || value === 'bearish' || value === 'neutral'
const medalKnown = (value: unknown): value is AchievementId => achievements.some(item => item.id === value)
const contributionsValid = (value: unknown) => object(value) &&
  ['stocks', 'bonds', 'commodities', 'collectibles', 'property'].every(key => finite(value[key]))

function resultValid(value: unknown): value is Result {
  return object(value) && typeof value.id === 'string' && integer(value.week, 1, TOTAL_WEEKS)
    && endings.some(ending => value.ending === ending.id)
    && finite(value.equity) && nonnegative(value.trades) && arrayOf(value.equityHistory, finite)
    && contributionsValid(value.contributions) && nonnegative(value.coupons) && nonnegative(value.interest)
}

function outlookValid(value: unknown) {
  if (!object(value) || !finite(value.mood) || !finite(value.auctionDraw)) return false
  const signals = value.signals
  return object(signals) && assets.every(asset => finite(signals[asset.id]))
}

function gameValid(value: unknown): value is Game {
  if (!object(value) || typeof value.id !== 'string' || !integer(value.week, 1, TOTAL_WEEKS)
    || !integer(value.dayOfWeek, 0, value.result ? TICKS_PER_WEEK : TICKS_PER_WEEK - 1)) return false
  const { market, positions, contacts: levels } = value
  if (!object(market) || !object(positions) || !object(levels)) return false
  const marketValid = assets.every(({ id }) => {
    const quote = market[id]
    return object(quote) && finite(quote.price) && quote.price > 0 && finite(quote.close) && quote.close > 0
      && finite(quote.tickChange) && Array.isArray(quote.history) && quote.history.length > 0 && quote.history.length <= 20
      && quote.history.every(price => finite(price) && price > 0)
  })
  return marketValid && Object.entries(positions).every(([id, position]) =>
    assetKnown(id) && object(position) && integer(position.units, 1, Number.MAX_SAFE_INTEGER) && nonnegative(position.basis))
    && contacts.every(({ id }) => integer(levels[id], 1, 5))
    && [value.rng, value.intelRng, value.cash, value.debt, value.auctionBoost, value.nextAuctionBoost,
      value.reputation, value.trades, value.coupons, value.interest].every(nonnegative)
    && outlookValid(value.outlook) && outlookValid(value.nextOutlook) && integer(value.points, 0, 3)
    && contributionsValid(value.realized) && typeof value.usedLeverage === 'boolean'
    && arrayOf(value.catalysts, item => object(item) && assetKnown(item.assetId) && finite(item.pct))
    && arrayOf(value.news, item => object(item) && typeof item.id === 'string' && typeof item.title === 'string'
      && typeof item.time === 'string' && integer(item.week, 1, TOTAL_WEEKS) && integer(item.dayOfWeek, 1, TICKS_PER_WEEK)
      && ['stocks', 'bonds', 'commodities', 'collectibles', 'property', 'macro'].includes(String(item.category))
      && ['宏观', '传闻', '利好', '利空'].includes(String(item.kind))
      && directionKnown(item.direction)
      && (item.assetId === undefined || assetKnown(item.assetId)))
    && arrayOf(value.reports, item => object(item) && integer(item.week, 1, TOTAL_WEEKS)
      && finite(item.equity) && finite(item.change) && nonnegative(item.coupons) && nonnegative(item.interest))
    && arrayOf(value.intel, item => object(item) && nonnegative(item.id) && typeof item.text === 'string'
      && contacts.some(contact => contact.id === item.contact) && integer(item.week, 1, TOTAL_WEEKS)
      && (item.badge === undefined || typeof item.badge === 'string')
      && (item.direction === undefined || directionKnown(item.direction))
      && (item.assetId === undefined || assetKnown(item.assetId)))
    && Array.isArray(value.equityHistory) && value.equityHistory.length > 0 && value.equityHistory.every(finite)
    && arrayOf(value.achievements, medalKnown)
    && arrayOf(value.eventDeck, item => typeof item === 'string' && eventById.has(item))
    && (value.event === null || (typeof value.event === 'string' && eventById.has(value.event)))
    && (value.result === null || resultValid(value.result))
    && (value.playerName === undefined || typeof value.playerName === 'string')
    && (value.age === undefined || integer(value.age,18,120))
    && (value.origin === undefined || ['heir','coder','broker','host'].includes(String(value.origin)))
    && (value.avatar === undefined || /^avatar_(heir|coder|broker|host|female_pro|female_collector)\.jpg$/.test(String(value.avatar)))
    && (value.pokerChances === undefined || integer(value.pokerChances,0,3))
    && (value.hand === undefined || (Array.isArray(value.hand) && value.hand.length <= 3 && value.hand.every(card => object(card) && integer(card.rank,2,14) && ['♠','♥','♣','♦'].includes(String(card.suit)))))
    && (value.properties === undefined || (Array.isArray(value.properties) && value.properties.every(item => object(item) && ['SHP01','SHP02','SHP03'].includes(String(item.id)) && ['loan','basis','value'].every(key => nonnegative(item[key])))))
    && (value.monthlyReports === undefined || (Array.isArray(value.monthlyReports) && value.monthlyReports.every(item => object(item) && integer(item.month,0,205) && ['income','expenses','net'].every(key => finite(item[key])))))
}

export function loadArchive(storage?: StoragePort): Archive {
  try { LEGACY_KEYS.forEach(key => storage?.removeItem?.(key)) } catch { /* Unavailable storage must not prevent loading. */ }
  try {
    const raw = storage?.getItem(SAVE_KEY)
    if (!raw) return emptyArchive()
    const { version, archive } = JSON.parse(raw)
    if (version !== 3 || !object(archive) || !Array.isArray(archive.history) || !Array.isArray(archive.medals)) return emptyArchive()
    return {
      game: gameValid(archive.game) ? archive.game : null, history: archive.history.filter(resultValid),
      medals: archive.medals.filter(medalKnown), muted: Boolean(archive.muted), tutorial: Boolean(archive.tutorial),
    }
  } catch {
    return emptyArchive()
  }
}

export function recordGame(archive: Archive, game: Game): Archive {
  const result = game.result
  const history = result && !archive.history.some(item => item.id === result.id) ? [result, ...archive.history] : archive.history
  return { ...archive, game, history, medals: [...new Set([...archive.medals, ...game.achievements])] }
}

export function saveArchive(storage: StoragePort | undefined, archive: Archive) {
  try { storage?.setItem(SAVE_KEY, JSON.stringify({ version: 3, archive })) } catch { /* Private mode or quota. */ }
}
