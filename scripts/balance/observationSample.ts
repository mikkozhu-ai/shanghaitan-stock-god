import { fieldDirections } from '../../src/content/fieldNotes'
import { observe } from '../../src/sim/fieldResearch'
import { confirmStatement, openNextSession, tickMarket } from '../../src/sim/market'
import { createGame } from '../../src/sim/state'

// 同种子、同一观察现场和随机抽样，仅改变能力。到期逐条读取市场引擎的实际复盘。
export function observationSample(ability: number) {
  const results = new Map<string,boolean>()
  for (const seed of [7,19,41]) {
    const g = createGame({origin:'coder',name:'测',age:27,avatar:'coder_m'},seed)
    let last = -1
    while (g.week < 24) {
      if (g.pendingStatement) confirmStatement(g)
      else if (g.closed) {
        if (g.phase === 'breakToNight' && g.week < 15 && last !== g.week) {
          last = g.week
          const dir = fieldDirections[(seed + g.week) % fieldDirections.length]
          g.rng = Math.imul((g.week + 1) * seed, 0x9e3779b1) >>> 0
          g.stats.ability = ability
          observe(g, dir.id)
          g.pendingCityEvent = null
        }
        openNextSession(g)
      } else {
        tickMarket(g)
        for (const s of g.signals) if (s.source==='field' && s.result) results.set(seed+'-'+s.id,s.result==='hit')
      }
    }
  }
  const hits = [...results.values()].filter(Boolean).length
  return { hits, total:results.size, rate:hits/results.size }
}
