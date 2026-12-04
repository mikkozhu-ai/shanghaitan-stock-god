import { categories, type Category } from '../content/assets'

export type Session = 'day' | 'night'
export type MarketPhase = 'trading' | 'breakToNight' | 'breakToDay' | 'weekend' | 'statement'
export const BREAK_SECONDS = 30
export const BARS_PER_SESSION = 16
export const DAYS_PER_WEEK = 5
export const BARS_PER_DAY = 2 * BARS_PER_SESSION
export const TICKS = DAYS_PER_WEEK * BARS_PER_DAY
export const HISTORY_LIMIT = 48
export function dateAt(week: number) {
  const absolute = 2008 * 12 + 10 + Math.floor(week / 4)
  return { year: Math.floor(absolute / 12), month: absolute % 12 + 1, w: week % 4 + 1 }
}

export const sessionAt = (tick: number): Session => tick % BARS_PER_DAY < BARS_PER_SESSION ? 'day' : 'night'
export const isMarketOpen = (category: Category, session: Session) =>
  category === 'comm' || (session === 'night' ? category === 'global' : category !== 'global')
export const activeBars = (category: Category) => category === 'comm' ? TICKS : TICKS / 2

export function marketClosure(category: Category, state: { session: Session; phase: MarketPhase }) {
  if (state.phase === 'trading' && isMarketOpen(category, state.session)) return ''
  if (state.phase === 'weekend') return categories[category] + '休市 · 周末休市'
  const night = category === 'global' || (category === 'comm' && state.phase === 'breakToNight')
  return categories[category] + '休市 · ' + (night ? '夜盘 21:30 开盘' : '日盘 09:30 开盘')
}

const weekdays = '日一二三四五六'
const pad = (value: number) => String(value).padStart(2, '0')

// 每个自然月取前 20 个工作日，每五个交易日组成一个模拟周。UTC 日期不受设备时区影响。
export function calendarAt(week: number, tick: number, closed = false) {
  const { year, month, w } = dateAt(week)
  const ordinal = (w - 1) * DAYS_PER_WEEK + Math.floor(tick / BARS_PER_DAY)
  const first = new Date(Date.UTC(year, month - 1, 1))
  const startDay = first.getUTCDay()
  const firstBusinessDay = startDay === 6 ? 3 : startDay === 0 ? 2 : 1
  first.setUTCDate(firstBusinessDay)
  const weekends = Math.floor((first.getUTCDay() - 1 + ordinal) / DAYS_PER_WEEK)
  first.setUTCDate(firstBusinessDay + ordinal + weekends * 2)
  const bar = tick % BARS_PER_SESSION
  const minutes = sessionAt(tick) === 'night' ? (closed ? 28 * 60 : 1290 + bar * 25) :
    closed ? 900 : bar < 8 ? 570 + bar * 15 : 780 + (bar - 8) * 15
  if (minutes >= 1440) first.setUTCDate(first.getUTCDate() + 1)
  const weekday = first.getUTCDay()
  return first.getUTCFullYear() + '.' + pad(first.getUTCMonth() + 1) + '.' + pad(first.getUTCDate()) +
    ' 周' + weekdays[weekday] + ' ' + pad(Math.floor(minutes / 60) % 24) + ':' + pad(minutes % 60)
}
