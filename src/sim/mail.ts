import { refreshDerivedStats, changeReputation } from './derivedStats'
import { changeFavor, relationship, startingFavor } from './relationships'
import { growth } from '../content/growth'
import { roster, npcById, type NpcTier } from '../content/roster'
import { assets } from '../content/assets'
import { announce, assetById, type Game, type MailItem, type Clue } from './model'
import { forecast, track } from './prices'
import { eligible, train } from './stats'
import { sequence } from './rng'

export function sendMail(g: Game, item: Omit<MailItem, 'id' | 'read' | 'week'>) {
  const mail: MailItem = { ...item, id: 'm' + g.inbox.length, read: false, week: g.week }
  g.inbox.push(mail)
  return mail
}
export function earn(g: Game, amount: number) { g.cash += amount; g.ledger.incidental += amount }
export function unlock(g: Game, id: string) {
  const n = npcById[id]
  if (!n || g.contacts[id] || !eligible(g, n)) return false
  return meetIntroduced(g,id)
}
/** 引荐资格在预约时验证。用餐付款后的资产变化不撤销已获的引荐。 */
export function meetIntroduced(g: Game, id: string) {
  const n=npcById[id]
  if (!n || g.contacts[id]) return false
  g.outing.dinners=g.outing.dinners.filter(d=>d.target!==id)
  delete g.outing.familiar[id]
  g.contacts[id] = 1
  g.favor[id] = startingFavor(g)
  relationship(g, id)
  refreshDerivedStats(g)
  sendMail(g, {
    category: 'npc', npcId: id, assetId: n.companyAssetId, title: n.name + ' · 初次结识', body: n.mailTopic + '。' + n.passiveDesc,
    choices: [{ id: 'study', label: '请教经验', effect: 'training', value: 12 }, { id: 'accept', label: '接受调研委托', effect: 'cash', value: 1200 }]
  })
  return true
}
export function clueMail(g: Game, npcId: string, id: string, weeks: number, title?: string): Clue {
  const n = npcById[npcId], clue = forecast(g, id, weeks)
  g.lastClue = clue
  track(g, clue)
  sendMail(g, {
    category: 'npc', title: title ?? n.mailTopic, body: n.name + '关注' + assetById[id].name + '，至第' + (clue.untilWeek + 1) + '周 ' + clue.keyword,
    npcId, assetId: id, clue, choices: [{ id: 'commission', label: '提交调研纪要', effect: 'cash', value: 800 }, { id: 'credit', label: '联署观点', effect: 'reputation', value: 2 }]
  })
  return clue
}
export function introduction(g: Game, tiers: NpcTier[]) {
  const rng = sequence(g.rng)
  const pool = roster.filter(n => tiers.includes(n.tier))
  const candidates = pool.filter(n => !g.contacts[n.id] && eligible(g, n))
  const list = candidates.length ? candidates : pool
  const n = list[Math.floor(rng.next() * list.length)]
  g.rng = rng.state
  const source = Object.keys(g.contacts)[0]
  sendMail(g, {
    category: 'npc', npcId: n.id, assetId: n.companyAssetId, title: n.name + ' · ' + n.mailTopic,
    body: npcById[source].name + '转来私函。' + n.passiveDesc, choices: [
      ...(candidates.length ? [{ id: 'meet', label: '应邀结识', effect: 'introduce' as const, value: 0, npcId: n.id }] : []),
      { id: 'intel', label: '索取交易线索', effect: 'clue', value: 4 },
    ]
  })
}
export function readMail(g: Game, id: string) {
  const i = g.inbox.findIndex(m => m.id === id)
  if (i >= 0 && !g.inbox[i].read) g.inbox[i] = { ...g.inbox[i], read: true }
}
export function replyMail(g: Game, id: string, choiceId: string) {
  const i = g.inbox.findIndex(m => m.id === id), mail = g.inbox[i]
  const c = mail?.choices?.find(choice => choice.id === choiceId)
  if (!c || mail.reply) return
  switch (c.effect) {
    case 'introduce': if (!unlock(g, c.npcId!)) return announce(g, '当前未满足引荐条件或已结识'); break
    case 'cash': earn(g, c.value); break
    case 'reputation': changeReputation(g, c.value, '来信署名'); break
    case 'training': {
      const key = npcById[mail.npcId!].focusStats[0]
      if (key === 'wealth' || key === 'background') changeFavor(g, mail.npcId!, growth.favor.study)
      else train(g, { [key]: c.value })
      break
    }
    case 'clue': clueMail(g, mail.npcId!, mail.assetId ?? assets[0].id, c.value); break
  }
  g.inbox[i] = { ...mail, read: true, reply: c.id }
}
export type { MailItem, MailChoice } from './model'
