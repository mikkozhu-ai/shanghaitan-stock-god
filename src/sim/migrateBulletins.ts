import { assets } from '../content/assets'
import { prototypes } from '../content/worldEvents'
import { bulletin } from './market'
import { clock, type Game } from './model'
import { weekPlan } from './prices'
import { maxEnergy } from './stats'
import { activeEvents, eventsAt } from './worldEvents'

// 升级名单时只更换尚待执行的固收定价计划，保留持仓成本、现价和历史账单。
export function migrateFixedIncome(g: Game) {
  const events = activeEvents(g.seed, g.week, g.factorStartWeek)
  for (const a of assets.filter(a => a.category === 'fi')) {
    const q = g.quotes[a.id]
    Object.assign(q, weekPlan(g, a, g.week, q.weekOpen, events))
    delete g.insights[a.id]
    q.insight = ''
  }
  // 房企违约公告的发行人随标的一并迁移；已投递的邮件仍是历史记录。
  g.weekEvents = g.weekEvents?.map(e => e.layer === 'company' && e.number === 41 && e.assetId === 'fi6'
    ? eventsAt(g.seed, e.week).find(now => now.layer === e.layer && now.number === e.number) ?? e
    : e)
}

export function migrateBulletins(g: Game, oldClock: boolean) {
  if (Array.isArray(g.weekEvents) && g.weekEvents.every(e => Number.isSafeInteger(e.triggerTick))) {
    if (g.factorStartWeek === undefined) {
      g.factorStartWeek = g.week + 1
      g.weekEvents = [...g.weekEvents.filter(e => e.week === g.week), ...eventsAt(g.seed, g.week + 1)]
      g.warnedEvents = g.warnedEvents?.filter(key => Number(key.split('/')[0]) === g.week)
    }
    return
  }
  g.factorStartWeek ??= g.week
  const current = eventsAt(g.seed, g.week)
  g.weekEvents = [...current, ...eventsAt(g.seed, g.week + 1)]
  g.warnedEvents = []
  g.energy = Math.min(g.energy, maxEnergy(g))
  const events = activeEvents(g.seed, g.week, g.factorStartWeek)
  // 更早的四柱与单盘存档已经迁移过剩余收益，保留该周的已承诺报价。
  if (!oldClock) for (const a of assets) {
    const q = g.quotes[a.id]
    Object.assign(q, weekPlan(g, a, g.week, q.weekOpen, events))
    if (!g.insights[a.id] && /^看[涨跌]/.test(q.insight)) q.insight = ''
  }
  g.inbox = g.inbox.filter(m => {
    if (m.category !== 'market') return true
    if (m.preview || m.title.startsWith('下周前瞻') || m.body.startsWith('本月关注')) return false
    if (m.title === '宏观周期天眼') { m.category = 'npc'; return true }
    if (m.event && 'number' in m.event) {
      // 已经投递的历史事实按原案例和情景恢复；新版稀疏日历可能在那周没有任何公告。
      const event = m.event
      const scenario = prototypes[event.layer]?.[event.number - 1]?.scenarios[event.variant]
      if (!scenario || event.week > g.week || event.triggerTick >= clock(g)) return false
      const issuer = assets.find(a => a.id === event.assetId)
      event.title = (issuer ? issuer.name + ' · ' : '') + scenario.actual
      event.expectation = '此前市场预期：' + scenario.expected + '。实际：' + scenario.actual + '。'
      Object.assign(m, bulletin(event))
    } else if (m.assetId && m.title.includes('信用违约')) {
      m.title = '【债务公告】' + assets.find(a => a.id === m.assetId)!.name + '确认本金减记'
      m.body = '受托机构已登记本次未兑付本金。'
    } else if (m.event) {
      m.body = '已归档的市场公告。'
    }
    return true
  })
  g.inbox.forEach((m, i) => { m.id = 'm' + i })
}
