import { hardshipFor } from '../content/hardships'
import { npcById, roster } from '../content/roster'
import { socialRules as rules } from '../content/social'
import { sendMail } from './mail'
import { announce, report, type Game } from './model'
import { changeFavor, favorCap, recordRelationship, relationship } from './relationships'
import { sequence } from './rng'

export function hardshipWeek(g: Game) {
  const drops = new Set<string>()
  for (const id of new Set(roster.map(n => n.companyAssetId).filter((id): id is string => !!id))) {
    const prices = g.socialPrices[id] ?? []
    const price = g.quotes[id].price
    if (prices.length === rules.marketWeeks && price < prices[0] * (1 - rules.drop)) drops.add(id)
    g.socialPrices[id] = [...prices, price].slice(-rules.marketWeeks)
  }
  if (g.hardship) return
  const eligible = Object.keys(g.contacts).filter(id => {
    const r = g.relations[id]
    return g.contacts[id] === 4 && r?.friendWeek !== undefined && g.week >= Math.max(r.friendWeek + rules.hardshipWait, r.retryWeek ?? 0)
  })
  const rng = sequence(g.rng)
  const id = eligible.find(id => drops.has(npcById[id].companyAssetId!)) ?? eligible.find(() => rng.next() < rules.weeklyChance)
  g.rng = rng.state
  if (!id) return
  const n = npcById[id], amount = rules.hardship[n.tier]
  const group = hardshipFor(id)
  const mail = sendMail(g, { category: 'npc', npcId: id, title: n.name + ' · ' + group.title,
    body: group.body + '需 ¥' + amount.toLocaleString('zh-CN') + '。十周后结算。全垫有八成机会收回本金和一成利息，其余情况退半。垫一半原数退还。',
    choices: [{ id: 'full', label: group.full, effect: 'hardship', value: amount },
      { id: 'half', label: group.half, effect: 'hardship', value: amount / 2 },
      { id: 'decline', label: '婉拒', effect: 'hardship', value: 0 }] })
  g.hardship = { npcId: id, mailId: mail.id }
}
export function resolveHardship(g: Game, mailId: string, choiceId: string) {
  const h = g.hardship
  if (!h || h.mailId !== mailId) return false
  const index = g.inbox.findIndex(m => m.id === mailId)
  const mail = g.inbox[index], choice = mail?.choices?.find(c => c.id === choiceId && c.effect === 'hardship')
  if (!choice || mail.reply) return false
  if (choice.value > g.cash && choice.value > 0) { announce(g, '现金不足'); return false }
  const id = h.npcId, full = choiceId === 'full'
  if (choice.value) {
    const rng = sequence(g.rng)
    g.pendingInvestments.push({ id: 'loan_' + mailId, name: npcById[id].name, amount: choice.value,
      settleWeek: g.week + rules.repaymentWeeks, repayNpcId: id, multiplier: full ? rules.goodReturn : 1,
      winProb: full ? rules.repayChance : 1, hash: Math.floor(rng.next() * 0xffffffff) })
    g.rng = rng.state
    g.cash -= choice.value
    g.ledger.services += choice.value
  }
  if (full) {
    recordRelationship(g, id, 'helped')
    changeFavor(g, id, favorCap(g))
  } else {
    const half = choiceId === 'half'
    changeFavor(g, id, half ? 2 : -1)
    relationship(g, id).retryWeek = g.week + (half ? rules.halfWait : rules.declineWait)
  }
  g.inbox[index] = { ...mail, read: true, reply: choiceId }
  delete g.hardship
  report(g, npcById[id].name + ' · ' + choice.label + ' · ' + rules.levels[g.contacts[id] - 1] + ' · 人情 ' + g.favor[id])
  return true
}
