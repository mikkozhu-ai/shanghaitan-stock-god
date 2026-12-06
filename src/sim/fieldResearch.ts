import { fieldDirections, readings, type FieldDirection } from '../content/fieldNotes'
import { outingRules as rules } from '../content/outing'
import { TICKS } from './calendar'
import { rumorHash } from './intel/rumor'
import { addSignal } from './intel/signals'
import { exactReturn } from './intel/truth'
import { announce, assetById, clock, type Game } from './model'
import { outingSlot, tradingReason } from './outingClock'
import { finishOuting } from './outingReceipt'
import { range } from './rng'

export const readingFor = (ret: number) => rules.readingCuts.filter(c => ret >= c).length
export function fieldAccuracy(g: Game, d: FieldDirection) {
  const item = g.outing.worn.carry
  const bonus = item === 'case' && ['lujiazui','bund'].includes(d.district) ||
    item === 'loupe' && (d.district === 'wutong' || d.id === 'cards')
  return Math.min(rules.researchCap,rules.research + g.stats.ability * rules.ability) + (bonus ? rules.gearAccuracy : 0)
}
export function observe(g: Game, id: string) {
  if (!outingSlot(g)) return announce(g,tradingReason)
  const d = fieldDirections.find(x => x.id === id)
  if (!d || g.outing.weekly[id] === g.week || g.energy < 1) return announce(g,'方向不可用、本周已看或精力不足')
  const horizon = Math.floor(range(g,rules.horizon[0],rules.horizon[1]+1))
  const assetId = d.assets[(rumorHash(g.seed,id,0,'field','rotation') + g.week) % d.assets.length]
  const truth = exactReturn(g,assetId,horizon)
  const untilWeek = truth.clue.untilWeek + 1
  const actual = readingFor(truth.totalReturn)
  const confidence = fieldAccuracy(g,d)
  let reading = actual
  if (range(g,0,1) >= confidence) {
    const others = readings.map((_,i) => i).filter(i => i !== actual && Math.abs(i - actual) <= 2)
    reading = others[Math.floor(range(g,0,others.length))]
  }
  const quote = assetById[assetId].name + ' · ' + d.notes[reading] + ' ' + readings[reading]
  g.energy--; g.outing.weekly[id] = g.week
  addSignal(g,{ source: 'field', sourceId: id, assetId, reading, confidence, quote, from: clock(g),
    until: untilWeek*TICKS, direction: Math.sign(reading-2) as -1|0|1,
    strength: Math.abs(reading-2) === 2 ? 2 : 1, truth: Math.sign(actual-2) as -1|0|1, timingLabel: '第' + untilWeek + '周末' })
  finishOuting(g,d.district,'field-' + d.district,{title:d.site + ' · 实地调研', energy:-1, cash:0,
    field:{assetId,scene:d.notes[reading],reading,untilWeek}})
}
