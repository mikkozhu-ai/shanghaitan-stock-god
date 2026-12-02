import { assets, categories, type Asset } from '../content/assets'
import type { ItemId } from '../content/cards'
import { regimes } from '../content/macro'
import { periodAt, dateAt } from './macro'
import { hasPassive, announce, assetById, type Game } from './model'
import { addEffect, forecast, recordPrice, track } from './prices'
import { eventsAt } from './worldEvents'
import { beginProtection, buyHome, checkMargins, closePosition, netWorth, profit, settleProtection, trade } from './trading'
import { earn, introduction, sendMail } from './mail'
import { gain, maxEnergy } from './stats'
import { sequence } from './rng'

function invalid(g: Game, message: string) { announce(g, message); return false }
function bind(g: Game, key: ItemId, id: string) {
  if (g.perks[key]) return invalid(g, '同类权益待兑现')
  g.perks[key] = id
  return true
}
function scan(g: Game, id: string, weeks: number, credit = false) {
  const c = forecast(g, id, weeks), pct = c.returns.map(r => r * 100)
  const text = credit ? assetById[id].rating + ' · ' + (c.defaults.length ? '减记周 ' + c.defaults.map(w => w + 1).join('、') : '期内无减记') :
    c.keyword + ' · 周收盘区间 ' + Math.min(...pct).toFixed(2) + '% 至 ' + Math.max(...pct).toFixed(2) + '%'
  track(g, c, text)
  g.lastClue = c
}
function range(g: Game, low: number, high: number) {
  const rng = sequence(g.rng), v = low + rng.next() * (high - low)
  g.rng = rng.state
  return v
}
function cycleReport(g: Game, extended: boolean) {
  const start = g.script.indexOf(periodAt(g.script, g.week))
  const describe = (month: number) => { const d = dateAt(month * 4); return d.year + '年' + d.month + '月' }
  const lines = g.script.slice(start, start + 2).map(p => {
    const r = regimes[p.regime]
    const sorted = (Object.keys(categories) as (keyof typeof categories)[]).sort((a, b) => r.drift[b] - r.drift[a])
    return describe(p.start) + '至' + describe(p.start + p.months - 1) + ' ' + r.name + '，领涨' + categories[sorted[0]] + '，承压' + categories[sorted[4]]
  })
  if (extended) for (let i = 0; i < 4; i++) lines.push(...eventsAt(g.seed, g.week + i).filter(e => e.layer === 'macro').map(e => e.title))
  sendMail(g, { category: 'market', title: '宏观周期天眼', body: lines.join('。') })
  return lines.join('。')
}
export function applyCard(g: Game, key: ItemId, a: Asset): string | boolean {
  const id = a.id, p = g.positions[id], stock = a.category === 'cn' || a.category === 'global'
  const collect = a.category === 'alt' && !a.down, medical = a.sector === '创新医药'
  const requireCredit = () => a.coupon || invalid(g, '请选择固收标的')
  const restricted = () => invalid(g, '该卡不适用于当前标的或持仓')
  switch (key) {
    case 'brief': case 'eye': scan(g, id, key === 'brief' ? 2 : 4); return g.quotes[id].insight
    case 'credit': if (!requireCredit()) return false; scan(g, id, 4, true); return g.quotes[id].insight
    case 'clo': case 'cloAudit': {
      for (const b of assets.filter(b => b.coupon && (key === 'clo' || b.segment.startsWith('CLO')))) scan(g, b.id, 12, true)
      if (key === 'cloAudit') gain(g, 'ability', 2)
      break
    }
    case 'radar': {
      const ranked = assets.filter(b => b.category === a.category).map(b => forecast(g, b.id, 2))
        .sort((x, y) => y.returns.at(-1)! - x.returns.at(-1)!)
      for (const c of ranked.slice(0, 2)) track(g, c, '领涨 ' + c.keyword)
      for (const c of ranked.slice(-2)) track(g, c, '承压 ' + c.keyword)
      break
    }
    case 'cycle': case 'policyMemo': return cycleReport(g, key === 'policyMemo')
    case 'earningsCall': case 'channelCheck': case 'fabSchedule':
      for (const b of assets.filter(b => key === 'earningsCall' ? b.category === 'global' : b.sector === (key === 'channelCheck' ? '白酒消费' : '半导体与AI算力'))) scan(g, b.id, 4)
      if (key !== 'earningsCall') gain(g, key === 'channelCheck' ? 'charm' : 'ability', 2)
      break
    case 'fee': case 'frugal': return bind(g, key, 'global')
    case 'borrow': case 'double': case 'triple': return a.category === 'alt' ? restricted() : bind(g, key, id)
    case 'artDiscount': return collect ? bind(g, key, id) : restricted()
    case 'familyCheque': case 'down': case 'auctionHome': return a.down && !g.homes[id] ? bind(g, key, id) : restricted()
    case 'discount': case 'half': case 'authenticSeal': case 'distressedDebt': {
      if (key === 'half' && a.category !== 'alt' || key === 'authenticSeal' && a.sector !== '高端画作' ||
        key === 'distressedDebt' && a.sector !== '高息信用债与CLO' || key === 'discount' && (a.down || a.coupon)) return restricted()
      const factor = { discount: .85, half: .5, authenticSeal: .8, distressedDebt: .75 }[key]
      const ok = a.down ? buyHome(g, id, false, factor) : trade(g, id, 'long', 1, .25, { factor, units: key === 'discount' ? undefined : 1 })
      if (ok && key === 'distressedDebt') scan(g, id, 4, true)
      return ok
    }
    case 'reverse': {
      if (!p || a.category === 'alt') return restricted()
      // 双腿原子成交，保证金不足时保留原仓位及卡片。
      const next = structuredClone(g)
      closePosition(next, id, false, true)
      const lev = p.entry * p.qty / p.margin
      const leverage = lev <= 1.01 ? 1 : lev <= 2.01 ? 2 : 3
      const qty = Math.min(p.qty, Math.floor(next.cash * leverage / g.quotes[id].price))
      if (!trade(next, id, p.side === 'long' ? 'short' : 'long', leverage, 1, { units: qty, free: true })) return restricted()
      Object.assign(g, next)
      break
    }
    case 'rewind':
      if (!p || profit(p, g.quotes[id].price) >= -.005) return restricted()
      g.cash += p.margin + p.openingFees
      g.ledger.incidental += p.openingFees
      delete g.positions[id]
      scan(g, id, 4)
      break
    case 'coupon': case 'creditLine':
      if (!requireCredit()) return false
      if (key === 'creditLine') scan(g, id, 12, true)
      addEffect(g, 'coupon', id, 12); break
    case 'put': case 'shield': {
      if (key === 'put' && !p && !g.homes[id]) return restricted()
      const ids = key === 'put' ? [id] : [...Object.keys(g.positions), ...Object.keys(g.homes)]
      for (const target of ids) settleProtection(g, target)
      addEffect(g, key, key === 'shield' ? 'global' : id, 4)
      for (const target of ids) beginProtection(g, target)
      break
    }
    case 'floor': if (!p && !g.homes[id]) return restricted(); addEffect(g, key, id, 4); break
    case 'takeover': case 'blockDesk':
      if (!stock) return restricted()
      recordPrice(g.quotes[id], g.quotes[id].price * (1 + range(g, .30, .45)), false)
      checkMargins(g)
      if (key === 'blockDesk') scan(g, id, 2)
      break
    case 'probe': case 'chill': case 'ignite': case 'snipe': case 'rally': case 'shortList': {
      const small = key === 'probe' || key === 'chill', rally = key === 'rally'
      if (!small && !stock && (id !== 'cm4' || key === 'shortList')) return restricted()
      if (key === 'shortList' && !bind(g, 'borrow', id)) return false
      const down = ['chill', 'snipe', 'shortList'].includes(key)
      let flow = small ? range(g, .04, .06) : rally ? range(g, .18, .26) : range(g, .09, .13)
      if (hasPassive(g, 'press') && (key === 'ignite' || key === 'snipe')) flow *= 1.25
      addEffect(g, key, id, rally ? 3 : 2, flow * (down ? -1 : 1)); break
    }
    case 'oilDesk': case 'freightBook': case 'trialReadout':
      if (key === 'oilDesk' && (a.category !== 'comm' || id === 'cm4') || key === 'freightBook' && !['航运周期', '国际能源与工业金属'].includes(a.sector) ||
        key === 'trialReadout' && !medical) return restricted()
      addEffect(g, key, id, 2, .10)
      if (key === 'trialReadout') scan(g, id, 2)
      break
    case 'waferOrder':
      for (const b of assets.filter(b => ['半导体与AI算力', '动力电池与光伏'].includes(b.sector))) addEffect(g, key, b.id, 2, .08)
      break
    case 'coffee': g.energy = Math.min(maxEnergy(g), g.energy + 4); break
    case 'chip': g.nextFreeSwaps++; break
    case 'luck': g.luckyHands = Math.max(2, g.luckyHands); break
    case 'notes': gain(g, 'ability', 6); break
    case 'rebate': earn(g, Math.max(15000, Object.entries(g.positions).reduce((sum, [k, v]) => sum + v.qty * g.quotes[k].price, 0) * .002)); break
    case 'dividend': earn(g, Math.max(250000, netWorth(g) * .03)); break
    case 'privateDeposit': earn(g, Math.max(0, g.cash) * .01); gain(g, 'wealth', 2); break
    case 'cardExhibit': if (!p || a.sector !== '绝版卡牌') return restricted(); earn(g, p.qty * g.quotes[id].price * .02); gain(g, 'background', 2); break
    case 'intro': case 'letter': case 'fortune':
      if (key !== 'letter') {
        const v = key === 'fortune' ? 15 : 5
        g.reputation = Math.min(100, g.reputation + v); gain(g, 'background', v)
      }
      if (key === 'fortune') { gain(g, 'ability', 15); earn(g, 300000) }
      introduction(g, key === 'fortune' ? ['red'] : key === 'letter' ? ['gold', 'purple'] : ['blue', 'purple', 'gold'])
      break
    default: {
      const unknownCard: never = key
      throw new Error('缺少卡牌效果 ' + unknownCard)
    }
  }
  return true
}
