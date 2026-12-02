import { BARS_PER_DAY } from './calendar'
import { assets, categories } from '../content/assets'
import { origins } from '../content/origins'
import { regimes } from '../content/macro'
import { hasPassive, TICKS, clock, type Game } from './model'
import { periodAt, stamp, TOTAL_WEEKS, dateAt } from './macro'
import { beginProtection, checkMargins, settleProtection, weeklyInterest } from './trading'
import { archiveStatement, settleMonth } from './billing'
import { eventsAt, type WorldEvent } from './worldEvents'
import { forecast, recordPrice, tickPrice, weekPlan } from './prices'
import { clueMail, sendMail } from './mail'
import { sequence } from './rng'
export { recordPrice }
export const outlook = (g: Game, id: string) => forecast(g, id, 1).keyword
function marketMail(g: Game, e: WorldEvent, preview: boolean) {
  const assetId = e.assetId ?? assets.find(a => a.sector === e.sector)?.id
  const scope = e.layer === 'macro' ? '宏观' : e.layer === 'industry' ? '产业' : '公司与单品'
  const pct = (n: number) => (n >= 0 ? '+' : '') + (100 * n).toFixed(1) + '%'
  const moves = e.drift ? Object.entries(categories).map(([k, label]) => label + pct(e.drift![k as keyof typeof categories] * e.impact)).join('、') :
    (e.sector ?? assets.find(a => a.id === assetId)?.name) + pct(e.impact)
  sendMail(g, {
    category: 'market', title: (preview ? '下周前瞻 · ' : '') + e.title, assetId, event: e,
    body: scope + '事件，第' + (e.week + 1) + '周价格漂移 ' + moves + (e.defaultLoss ? '，信用减记 ' + pct(-e.defaultLoss) : '')
  })
}
export function prepareWeek(g: Game) {
  const events = eventsAt(g.seed, g.week)
  const regime = regimes[periodAt(g.script, g.week).regime]
  g.effects = g.effects.filter(e => e.until > clock(g))
  for (const a of assets) {
    const q = g.quotes[a.id]
    q.weekOpen = q.price
    Object.assign(q, weekPlan(g, a, g.week, q.price, events))
    if (g.insights[a.id]?.until <= clock(g)) delete g.insights[a.id]
    q.insight = g.insights[a.id]?.text ?? (hasPassive(g, 'riskIcons') && a.coupon ? '信用评级 ' + a.rating : '')
  }
  for (const e of events) marketMail(g, e, false)
  const wind = assets.filter(a => a.category === origins[g.person.origin].wind)
  const rng = sequence(g.seed ^ Math.imul(g.week + 1, 532373))
  const a = wind[Math.floor(rng.next() * wind.length)]
  if (!g.quotes[a.id].insight) g.quotes[a.id].insight = outlook(g, a.id)
  if (g.week % 4 === 0) sendMail(g, { category: 'market', title: regime.name, body: '本月关注' + a.name + ' · ' + outlook(g, a.id), assetId: a.id })
  const upcoming = eventsAt(g.seed, g.week + 1)
  for (const e of upcoming) marketMail(g, e, true)
  const next = upcoming.find(e => e.assetId)
  if (hasPassive(g, 'macroWatch') && g.script.some(p => p.start * 4 === g.week + 2)) {
    sendMail(g, { category: 'npc', npcId: 'g02', title: '两周后宏观切换', body: regimes[periodAt(g.script, g.week + 2).regime].name })
  }
  const forecasts: [string, string, boolean][] = [
    ['n03', 'cn5', g.week % 4 === 0 && rng.next() < .35], ['b05', 'gl9', g.week % 12 === 0],
    ['b07', 'gl3', g.week % 12 === 10], ['p01', 'gl2', g.week % 12 === 10], ['n10', 'cn8', g.week % 12 === 0],
    ['b04', 'cm2', Math.abs(g.quotes.cm2.steps[0]) > .028 / Math.sqrt(TICKS)], ['n11', 'al9', !!next && next.assetId!.startsWith('al') && next.title.includes('拍')],
  ]
  for (const [npc, id, due] of forecasts) if (g.contacts[npc] && due) clueMail(g, npc, npc === 'n11' ? next!.assetId! : id, 2)
}
function advanceWeek(g: Game) {
  if (g.week === TOTAL_WEEKS - 1) {
    g.ended = true; g.news.push({ week: g.week, text: stamp(g.week) + ' 全市场收盘' }); return
  }
  g.week++; g.tick = 0; g.closed = false; g.rested = false
  if (dateAt(g.week).month === 1 && g.week % 4 === 0) g.person.age++
  prepareWeek(g)
}
export function confirmStatement(g: Game) {
  if (!g.pendingStatement) return
  archiveStatement(g)
  advanceWeek(g)
  if (!g.ended) resetOpen(g)
}
function resetOpen(g: Game) {
  g.closed = false
  for (const q of Object.values(g.quotes)) q.open = q.price
}
export function openNextDay(g: Game) {
  if (!g.closed || g.pendingStatement || g.ended) return
  if (g.tick === TICKS - 1) advanceWeek(g)
  else g.tick++
  resetOpen(g)
}
export function tickMarket(g: Game) {
  if (g.ended || g.table || g.pendingCard || g.pendingStatement) return
  if (g.closed) openNextDay(g)
  const time = clock(g)
  for (const a of assets) {
    const q = g.quotes[a.id], p = g.positions[a.id]
    const holding = p ?? g.homes[a.id]
    if (holding && !holding.protection) beginProtection(g, a.id)
    if (p) {
      g.ledger.interest += weeklyInterest(g, p) / TICKS
    }
    const result = tickPrice(g, a.id, time, q.price, q.weekOpen, q.steps[g.tick], q.defaultLoss, q.creditSpread)
    if (result.loss && p?.side === 'long' && hasPassive(g, 'underwriter') && !g.creditRescued) {
      const payout = q.price * p.qty * result.loss
      g.cash += payout; g.ledger.incidental += payout; g.creditRescued = true
    }
    recordPrice(q, result.price)
    if (result.loss) {
      const title = a.name + ' 发生信用违约减记 ' + Math.round(result.loss * 100) + '%'
      g.news.push({ week: g.week, text: title })
      sendMail(g, { category: 'market', assetId: a.id, title, body: '本周收盘价已计入该笔减记。' })
    }
    if (holding?.protection && time + 1 >= holding.protection.until) settleProtection(g, a.id)
  }
  checkMargins(g)
  if ((g.tick + 1) % BARS_PER_DAY) { g.tick++; return }
  if (g.tick === TICKS - 1 && g.week % 4 === 3) settleMonth(g)
  g.closed = true
}
export function nextDay(g: Game) {
  if (g.ended || g.pendingStatement || g.table || g.pendingCard) return
  while (!g.closed) tickMarket(g)
  openNextDay(g)
}
export function nextMonth(g: Game) {
  if (g.table || g.pendingCard) return
  while (!g.ended && !g.pendingStatement) tickMarket(g)
}
