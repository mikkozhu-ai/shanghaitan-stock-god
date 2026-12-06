import { passiveValues } from '../content/social'
import { assets } from '../content/assets'
import { passiveStrength, type Game } from './model'
import { weekPlan } from './prices'
import { beginProtection, settleProtection } from './trading'

export function crewEffects(g: Game) {
  return { legal: passiveStrength(g,'legalCover'), auction: passiveStrength(g,'auction'),
    medical: passiveStrength(g,'medicalCover'), credit: passiveStrength(g,'riskIcons') > 0 }
}

// 只重算尚未走过的行情。换人不能取消此前已经承担的损失或改写历史报价。
export function refreshCrewEffects(g: Game, before: ReturnType<typeof crewEffects>) {
  const after = crewEffects(g)
  if (before.legal !== after.legal || before.auction !== after.auction) {
    const from = g.tick + Number(g.closed)
    for (const a of assets) {
      const q = g.quotes[a.id], plan = weekPlan(g,a,g.week,q.weekOpen)
      q.steps = [...q.steps.slice(0,from), ...plan.steps.slice(from)]
      q.creditShocks = { ...Object.fromEntries(Object.entries(q.creditShocks ?? {}).filter(([i]) => +i < from)),
        ...Object.fromEntries(Object.entries(plan.creditShocks).filter(([i]) => +i >= from)) }
    }
  }
  if (before.credit !== after.credit) {
    for (const a of assets.filter(a => a.coupon)) {
      const q = g.quotes[a.id]
      if (!q.insight || q.insight.startsWith('信用评级')) q.insight = after.credit ? '信用评级 ' + a.rating : ''
    }
  }
  if (before.medical !== after.medical) {
    for (const a of assets.filter(a => ['医药医疗','医药'].includes(a.sector))) {
      const p = g.positions[a.id]
      if (p?.side !== 'long' || (p.protection && p.protection.rate > passiveValues.medicalCover)) continue
      settleProtection(g,a.id)
      beginProtection(g,a.id)
    }
  }
}
