import { findBondStory } from '../content/bonds'
import { assets } from '../content/assets'
import { applies } from '../sim/worldEvents'
import { useEffect, useState } from 'react'
import { npcById } from '../content/roster'
import { newsParts } from '../sim/intel/newsCopy'
import { assetById, clock, type Game, type MailChoice, type MailItem } from '../sim/model'
import { stamp } from '../sim/macro'
import { calendarAt } from '../sim/calendar'
import { faceBoxImgStyle, yuan } from './format'
import type { Send } from './Workspace'
import { PanelShell } from './PanelShell'
import { ListRow } from './ListRow'
import { Empty } from './Empty'
import { Tabs } from './Tabs'
import { Statement } from './Statement'
import { statNames } from './Visuals'

const folders = { market: '市场与事件', npc: '人物往来', bill: '月度账单' }
function MailTargets({ mail, locate }: { mail: MailItem; locate: (id: string) => void }) {
  const related = mail.event ? assets.filter(a => applies(mail.event!, a)) : mail.assetId ? [assetById[mail.assetId]] : []
  const [id, setId] = useState(mail.assetId ?? related[0]?.id)
  if (!related.length) return null
  return <div className="mail-targets">{related.length > 1 && <select aria-label="关联标的" value={id} onChange={e => setId(e.target.value)}>
    {related.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}
    <button className="px-raised" onClick={() => locate(id)}>去交易{related.length === 1 ? ' · ' + related[0].name : ''}</button></div>
}
function sender(mail: MailItem) {
  return mail.npcId ? npcById[mail.npcId].name : folders[mail.category]
}
function choiceEffectHint(c: MailChoice, mail: MailItem): string {
  switch (c.effect) {
    case 'training': {
      const stat = mail.npcId ? npcById[mail.npcId]?.focusStats[0] : undefined
      if (stat === 'wealth' || stat === 'background') return '人情 +1'
      return `${stat ? statNames[stat] : '属性'}经验 +${c.value}`
    }
    case 'bond': {
      const [id,level] = (mail.bondStoryKey ?? '').split(':')
      const choice = findBondStory(id,Number(level))?.choices.find(o=>o.id===c.id)
      if (!choice) return ''
      return [choice.cashDelta && '现金 '+yuan(choice.cashDelta), choice.reputation && '声望 +'+choice.reputation,
        choice.favor && '人情 +'+choice.favor, choice.stat && statNames[choice.stat]+'经验 +'+choice.statXp].filter(Boolean).join(' · ')
    }
    case 'hardship': return c.value ? '垫付 ' + yuan(c.value) : '人情 −1'
    case 'cash':
      return `立得现金 ${yuan(c.value)}`
    case 'reputation':
      return `声望 +${c.value}`
    case 'introduce':
      return c.npcId && npcById[c.npcId] ? `结识 ${npcById[c.npcId].name}` : '结识新人物'
    case 'clue':
      return '获得 1 条交易线索'
    default:
      return ''
  }
}
export function MailReader({
  mail,
  send,
  locate,
  now, cash,
}: {
  mail: MailItem
  send: Send
  locate: (id: string) => void
  cash?: number
  now?: number
}) {
  const worldEvent = mail.event && 'number' in mail.event ? mail.event : undefined
  const parts = worldEvent ? newsParts(worldEvent, now ?? worldEvent.triggerTick) : undefined

  return <article className="mail-reader">
    <small>{mail.postedAt ?? stamp(mail.week)}　{sender(mail)}</small>
    <h3>{mail.title}</h3>
    {parts ? (
      <dl className="news-structured px-inset">
        <div>
          <dt>预期</dt>
          <dd>{parts.expected}</dd>
        </div>
        <div className="news-actual-row">
          <dt>实际</dt>
          <dd><b>{parts.actual}</b></dd>
        </div>
        {parts.transmission && (
          <div>
            <dt>传导</dt>
            <dd>{parts.transmission}</dd>
          </div>
        )}
        <div>
          <dt>影响</dt>
          <dd className="news-impacts">
            {parts.impacts.map((item, i) => (
              <span key={i} className={`news-impact-chip ${item.direction > 0 ? 'up' : 'down'}`}>
                {item.label} <b>{item.arrows}</b>
              </span>
            ))}
          </dd>
        </div>
        <div>
          <dt>节奏</dt>
          <dd className={parts.finished ? 'news-done' : 'news-live'}>{parts.digestionText}</dd>
        </div>
      </dl>
    ) : (
      <p className="mail-body-text">{mail.body}</p>
    )}
    <MailTargets key={mail.id} mail={mail} locate={locate} />
    {mail.choices && mail.choices.length > 0 && (
      <div className="mail-choices-box">
        <small className="mail-choices-hint">
          {mail.reply
            ? '已回复此来信'
            : mail.choices.length > 1
              ? '回信选择（任选一项，点击立即获得对应收益，不消耗精力）：'
              : '回信互动（点击立即获得对应收益，不消耗精力）：'}
        </small>
        <div className="mail-choices-row">
          {mail.choices.map(c => (
            <button
              key={c.id}
              className="px-raised mail-choice-btn"
              disabled={!!mail.reply || (c.effect === 'hardship' && c.value > 0 && c.value > (cash ?? 0))}
              onClick={() => send({ type: 'REPLY_MAIL', mailId: mail.id, choiceId: c.id })}
            >
              <b>{mail.reply === c.id ? '✓ ' : ''}{c.effect === 'bond' ? c.label.split('（')[0] : c.label}</b>
              <small>{choiceEffectHint(c, mail)}</small>
            </button>
          ))}
        </div>
      </div>
    )}
  </article>
}
export function Mailbox({
  g,
  send,
  close,
  locate,
  initialMailId,
}: {
  g: Game
  send: Send
  close: () => void
  locate: (id: string) => void
  initialMailId?: string
}) {
  const latest = [...g.inbox].reverse()
  const target = initialMailId ? g.inbox.find(m => m.id === initialMailId) : undefined
  const first = target ?? latest.find(m => !m.read) ?? latest[0]
  const [folder, setFolder] = useState<MailItem['category']>(first?.category ?? 'market')
  const [id, select] = useState<string | undefined>(first?.id)
  useEffect(() => {
    if (target) {
      setFolder(target.category)
      select(target.id)
    }
  }, [initialMailId])
  const list = latest.filter(m => m.category === folder)
  const mail = list.find(m => m.id === id) ?? list[0]
  useEffect(() => {
    if (mail && !mail.read) send({ type: 'READ_MAIL', mailId: mail.id })
  }, [mail?.id, mail?.read, send])
  const items = (Object.keys(folders) as (keyof typeof folders)[]).map(k => ({ id: k, label: folders[k], count: latest.filter(m => m.category === k && !m.read).length }))
  return <PanelShell g={g} kind="mail" title="邮箱" close={close} banner="./art/banners/mail.png"
    tabs={<Tabs label="邮件文件夹" items={items} value={folder} change={k => {
      setFolder(k); select((latest.find(m => m.category === k && !m.read) ?? latest.find(m => m.category === k))?.id)
    }} />}>
    <section className="panel-list">{list.map(m => <ListRow key={m.id} title={m.title} subtitle={sender(m)} selected={m.id === mail?.id} unread={!m.read}
      info={(m.postedAt ?? calendarAt(m.week, 0)).slice(5, 10)} icon={m.npcId && <img src={npcById[m.npcId].portrait} alt="" style={faceBoxImgStyle(npcById[m.npcId].faceBox)} />} onClick={() => select(m.id)} />)}</section>
    <section className="panel-detail">{mail ? mail.statement ? <Statement key={mail.id} bill={mail.statement} /> :
      <MailReader cash={g.cash} mail={mail} send={send} locate={locate} now={clock(g)} /> : <Empty text="这里还没有来信" />}</section>
  </PanelShell>
}
