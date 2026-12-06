import { roster, npcById, type NpcTier } from '../content/roster'
import { assets } from '../content/assets'
import { renderMailTemplate, systemMailById } from '../content/mailTemplates'
import { announce, assetById, type Game, type MailItem, type Clue } from './model'
import { forecast, track } from './prices'
import { eligible, gain, train } from './stats'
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
  g.contacts[id] = 1
  const tpl = systemMailById.firstMeet
  const vars = { npcName: n.name, mailTopic: n.mailTopic, passiveDesc: n.passiveDesc }
  sendMail(g, {
    category: 'npc', npcId: id, assetId: n.companyAssetId,
    title: renderMailTemplate(tpl.titleTemplate, vars),
    body: renderMailTemplate(tpl.bodyTemplate, vars),
    choices: tpl.choices.map(c => ({ id: c.id, label: c.label, effect: c.effect, value: c.value })),
  })
  return true
}
export function clueMail(g: Game, npcId: string, id: string, weeks: number, title?: string): Clue {
  const n = npcById[npcId], clue = forecast(g, id, weeks)
  g.lastClue = clue
  track(g, clue)
  const tpl = systemMailById.clueReport
  const vars = {
    npcName: n.name,
    mailTopic: n.mailTopic,
    assetName: assetById[id].name,
    untilWeek: clue.untilWeek + 1,
    keyword: clue.keyword,
  }
  sendMail(g, {
    category: 'npc',
    title: title ?? renderMailTemplate(tpl.titleTemplate, vars),
    body: renderMailTemplate(tpl.bodyTemplate, vars),
    npcId, assetId: id, clue,
    choices: tpl.choices.map(c => ({ id: c.id, label: c.label, effect: c.effect, value: c.value })),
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
  const tpl = systemMailById.introLetter
  const vars = {
    npcName: n.name,
    sourceName: npcById[source].name,
    mailTopic: n.mailTopic,
    passiveDesc: n.passiveDesc,
  }
  sendMail(g, {
    category: 'npc', npcId: n.id, assetId: n.companyAssetId,
    title: renderMailTemplate(tpl.titleTemplate, vars),
    body: renderMailTemplate(tpl.bodyTemplate, vars),
    choices: tpl.choices
      .filter(c => !c.requireCandidate || candidates.length > 0)
      .map(c => ({
        id: c.id,
        label: c.label,
        effect: c.effect,
        value: c.value,
        ...(c.effect === 'introduce' ? { npcId: n.id } : {}),
      })),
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
    case 'reputation': g.reputation = Math.min(100, g.reputation + c.value); gain(g, 'background', c.value); break
    case 'training': train(g, { [npcById[mail.npcId!].focusStats[0]]: c.value }); break
    case 'clue': clueMail(g, mail.npcId!, mail.assetId ?? assets[0].id, c.value); break
  }
  g.inbox[i] = { ...mail, read: true, reply: c.id }
}
export type { MailItem, MailChoice } from './model'
