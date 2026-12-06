import { netWorth } from './trading'
import { lifeLines } from '../content/lifeLines'
import type { LifeEvent, LifeOption } from '../content/lifeLines/types'
import { circles } from '../content/growth'
import { origins } from '../content/origins'
import { roster } from '../content/roster'
import { dateAt } from './calendar'
import { changeReputation } from './derivedStats'
import { earn, meetIntroduced, sendMail } from './mail'
import { report, type Game } from './model'
import { changeFavor } from './relationships'
import { sequence } from './rng'
import { maxEnergy, train } from './stats'

export interface LifeChoice { event: string; option: number; week: number; worth?: number; historical?: boolean; settled?: boolean }
export const pendingLife = (g: Game) => lifeLines[g.person.origin].find(e => e.id === g.pendingLifeEvent)
function eventRng(g: Game, event: LifeEvent) {
  let seed = g.seed
  for (const c of event.id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619)
  return sequence(seed)
}
export function dueWeek(g: Game, e: LifeEvent) {
  if (e.age) {
    const initialAge = g.person.age - (dateAt(g.week).year - dateAt(0).year)
    return Math.max(0, (e.age - initialAge - 1) * 48 + 8)
  }
  return (e.year! * 12 + Math.floor(eventRng(g,e).next() * 25) - 12) * 4
}
export function migrateLife(g: Game) {
  g.pendingLifeEvent = null
  g.lifeChoices = []
  for (const e of lifeLines[g.person.origin]) {
    const week = dueWeek(g,e)
    if (week < g.week || (e.id === 'graduate' && g.person.age >= 22)) {
      g.lifeChoices.push({ event: e.id, week, option: e.choices.length - 1, historical: true })
    }
  }
  if (!g.ended) updateLife(g)
}
export function updateLife(g: Game) {
  for (const e of lifeLines[g.person.origin]) {
    const record = g.lifeChoices.find(c => c.event === e.id)
    if (!record) {
      if (!g.pendingLifeEvent && dueWeek(g,e) <= g.week) g.pendingLifeEvent = e.id
      continue
    }
    if (record.historical || record.settled) continue
    const terms = e.choices[record.option].settlement
    if (!terms || g.week < record.week + terms[0]) continue
    const rng = eventRng(g,e)
    const amount = rng.next() < terms[1] ? Math.round(terms[2] + rng.next() * (terms[3] - terms[2])) : 0
    earn(g,amount)
    record.settled = true
    sendMail(g,{ category:'bill', title:e.title + ' · 到期回执', body:amount ? '本期结算 ' + amount + ' 元。' : '这笔约定到期，本期收支为零。' })
  }
}
export function lifeRequirement(g: Game, o: LifeOption) {
  if (o.reputation && g.reputation < o.reputation) return '声望还差' + (o.reputation - g.reputation)
  if (o.circle && g.circle < o.circle) return '需要' + circles[o.circle].title
  const required = Math.max(o.reserve ?? 0, -(o.cash ?? 0))
  return required > 0 && g.cash < required ? '现金还差' + Math.ceil(required-g.cash) + '元' : ''
}
export function chooseLife(g: Game, index: number) {
  const e = pendingLife(g), o = e?.choices[index]
  if (!e || !o || lifeRequirement(g,o)) return false
  if (o.severance) earn(g,(g.bills.at(-1)?.salary ?? origins[g.person.origin].income) * o.severance)
  if (o.cash) earn(g,o.cash)
  if (o.standing) changeReputation(g,o.standing,e.title)
  if (o.ability || o.charm || o.vitality) train(g,{ ability:o.ability ?? 0, charm:o.charm ?? 0, vitality:o.vitality ?? 0 })
  if (o.crewFavor) for (const id of g.crew) changeFavor(g,id,o.crewFavor)
  if (o.introduction) {
    const strangers = roster.filter(n => ['normal','blue'].includes(n.tier) && !g.contacts[n.id])
    const npc = strangers[Math.floor(eventRng(g,e).next()*strangers.length)]
    if (npc) meetIntroduced(g,npc.id)
  }
  g.lifeChoices.push({ event:e.id, week:g.week, worth:Math.round(netWorth(g)), option:index })
  g.pendingLifeEvent = null
  g.energy = Math.min(g.energy,maxEnergy(g))
  report(g,o.result)
  updateLife(g)
  return true
}
export function quietLife(g: Game) {
  while (g.pendingLifeEvent) {
    const e = pendingLife(g)
    if (!e || !chooseLife(g,e.choices.length-1)) break
  }
}
export function lifeTerms(g: Game) {
  const terms = { salary:1, living:0, recovery:0, capacity:0, income:0, december:0, fixedPay:false, reasons:[] as string[] }
  for (const c of g.lifeChoices ?? []) {
    if (c.historical) continue
    const e = lifeLines[g.person.origin].find(e => e.id === c.event)!
    const o = e.choices[c.option], elapsed = g.week - c.week
    const starts = c.event === 'exam' ? dueWeek(g,lifeLines.prodigy[2]) : c.week + (o.unpaid ?? 0)
    const salaryActive = o.salary !== undefined && g.week >= starts && g.week-starts < (o.salaryWeeks ?? Infinity)
    if (salaryActive) terms.salary *= o.salary!
    if (elapsed < (o.unpaid ?? 0)) terms.salary = 0
    if (elapsed < (o.livingWeeks ?? Infinity)) terms.living += o.living ?? 0
    if (elapsed < (o.recoveryWeeks ?? Infinity)) terms.recovery += o.recovery ?? 0
    terms.capacity += o.capacity ?? 0
    if (elapsed >= (o.incomeDelay ?? 0)) {
      const floor = o.income ?? 0
      terms.income += floor + Math.round(((o.incomeMax ?? floor)-floor)*sequence(g.seed ^ Math.floor(g.week/4)).next())
    }
    terms.income += (o.management ?? 0)*g.reputation
    terms.december += o.december ?? 0
    terms.fixedPay ||= !!o.fixedPay
    if (salaryActive || (o.living && elapsed < (o.livingWeeks ?? Infinity)) || (o.income && elapsed >= (o.incomeDelay ?? 0)) || elapsed < (o.unpaid ?? 0) || o.management || (o.december && dateAt(g.week).month === 12) || o.fixedPay) terms.reasons.push(e.title+'·'+o.label)
  }
  return terms
}

export function validLife(g: Game) {
  const events = lifeLines[g.person.origin]
  if (!Array.isArray(g.lifeChoices) || !events || g.lifeChoices.length > events.length) return false
  const seen = new Set<string>()
  for (const c of g.lifeChoices) {
    const e = events.find(e => e.id === c.event)
    if (!e || seen.has(e.id) || !Number.isInteger(c.option) || !e.choices[c.option] ||
      !Number.isSafeInteger(c.week) || c.week < 0 || c.week > g.week ||
      (c.worth !== undefined && !Number.isFinite(c.worth))) return false
    seen.add(e.id)
  }
  return g.pendingLifeEvent === null || (!!pendingLife(g) && !seen.has(g.pendingLifeEvent))
}
