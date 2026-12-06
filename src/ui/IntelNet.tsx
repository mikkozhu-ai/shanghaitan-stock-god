import { useEffect, useState } from 'react'
import { npcById } from '../content/roster'
import { calendarAt } from '../sim/calendar'
import { clock, type ActiveCommission, type Game, type MailItem } from '../sim/model'
import { Empty } from './Empty'
import { faceBoxImgStyle } from './format'
import { IntelBook } from './IntelBook'
import { ListRow } from './ListRow'
import { MailReader } from './Mailbox'
import { PanelShell } from './PanelShell'
import { Statement } from './Statement'
import { Tabs } from './Tabs'
import type { Send } from './Workspace'

export type IntelNetTab = 'signals' | 'letters' | 'news' | 'bills'

function CommissionsStrip({ commissions, week }: { commissions: ActiveCommission[]; week: number }) {
  if (!commissions.length) return null
  return (
    <section className="commissions-strip" aria-label="进行中的人物委托">
      <header className="commissions-head">
        <strong>进行中委托（{commissions.length}/3）</strong>
        <small>按时完成赢取道具卡与人脉奖励</small>
      </header>
      <div className="commissions-grid">
        {commissions.map(c => {
          const n = npcById[c.npcId]
          const left = Math.max(0, c.deadlineWeek - week)
          return (
            <article key={c.id} className="commission-card">
              <div className="commission-top">
                {n && <span className="commission-avatar"><img src={n.portrait} alt={n.name} style={faceBoxImgStyle(n.faceBox)} /></span>}
                <div>
                  <b>{c.title}</b>
                  <small>{n?.name} · 剩 {left} 周 · 奖：{c.rewardLabel}</small>
                </div>
              </div>
              <p>{c.desc}</p>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function MailFolderTab({
  list,
  g,
  send,
  locate,
  selectedId,
  onSelect,
  emptyText,
  commissions,
}: {
  list: MailItem[]
  g: Game
  send: Send
  locate: (id: string) => void
  selectedId?: string
  onSelect: (id: string) => void
  emptyText: string
  commissions?: ActiveCommission[]
}) {
  const mail = list.find(m => m.id === selectedId) ?? list[0]
  useEffect(() => {
    if (mail && !mail.read) send({ type: 'READ_MAIL', mailId: mail.id })
  }, [mail?.id, mail?.read, send])

  return (
    <div className="intel-net-folder">
      {commissions && commissions.length > 0 && <CommissionsStrip commissions={commissions} week={g.week} />}
      <div className="intel-net-split">
        {list.length ? (
          <>
            <section className="panel-list" aria-label="档案列表">
              {list.map(m => (
                <ListRow
                  key={m.id}
                  title={m.title}
                  subtitle={m.npcId ? npcById[m.npcId]?.name : m.category === 'bill' ? '月度结算' : '市场快讯'}
                  selected={m.id === mail?.id}
                  unread={!m.read}
                  info={(m.postedAt ?? calendarAt(m.week, 0)).slice(5, 10)}
                  icon={m.npcId && <img src={npcById[m.npcId].portrait} alt="" style={faceBoxImgStyle(npcById[m.npcId].faceBox)} />}
                  onClick={() => onSelect(m.id)}
                />
              ))}
            </section>
            <section className="panel-detail">
              {mail ? (
                mail.statement ? <Statement key={mail.id} bill={mail.statement} /> :
                  <MailReader cash={g.cash} mail={mail} send={send} locate={locate} now={clock(g)} />
              ) : (
                <Empty kind="mail" text={emptyText} />
              )}
            </section>
          </>
        ) : (
          <section className="panel-detail intel-net-empty-full">
            <Empty kind="mail" text={emptyText} />
          </section>
        )}
      </div>
    </div>
  )
}

function defaultTabFor(g: Game, initialMailId?: string, initialSignalId?: string): IntelNetTab {
  if (initialSignalId) return 'signals'
  if (initialMailId) {
    const m = g.inbox.find(x => x.id === initialMailId)
    if (m?.category === 'npc') return 'letters'
    if (m?.category === 'market') return 'news'
    if (m?.category === 'bill') return 'bills'
  }
  // §1.2 打开时自动跳到有未读内容的页签：来信 → 快讯 → 情报（默认） → 账单
  if (g.inbox.some(m => !m.read && m.category === 'npc')) return 'letters'
  if (g.inbox.some(m => !m.read && m.category === 'market')) return 'news'
  if (g.signals.length > 0) return 'signals'
  if (g.inbox.some(m => !m.read && m.category === 'bill')) return 'bills'
  return 'signals'
}

export function IntelNet({
  g,
  send,
  close,
  locate,
  initialMailId,
  initialSignalId,
}: {
  g: Game
  send: Send
  close: () => void
  locate: (id: string, signalId?: string) => void
  initialMailId?: string
  initialSignalId?: string
}) {
  const [tab, setTab] = useState<IntelNetTab>(() => defaultTabFor(g, initialMailId, initialSignalId))
  const [mailId, setMailId] = useState<string | undefined>(initialMailId)

  useEffect(() => {
    if (initialMailId) {
      setTab(defaultTabFor(g, initialMailId))
      setMailId(initialMailId)
    }
  }, [initialMailId])

  const latest = [...g.inbox].reverse()
  const letters = latest.filter(m => m.category === 'npc')
  const news = latest.filter(m => m.category === 'market')
  const bills = latest.filter(m => m.category === 'bill')

  const unreadLetters = letters.filter(m => !m.read).length
  const unreadNews = news.filter(m => !m.read).length
  const unreadBills = bills.filter(m => !m.read).length

  const privateSignalCount = g.signals.filter(s => s.source !== 'news' && s.source !== 'report').length
  const tabItems = [
    { id: 'signals' as const, label: '情报', count: privateSignalCount || undefined },
    { id: 'letters' as const, label: '来信', count: unreadLetters || undefined },
    { id: 'news' as const, label: '快讯', count: unreadNews || undefined },
    { id: 'bills' as const, label: '账单', count: unreadBills || undefined },
  ]

  function openMailFromBook(id: string) {
    const m = g.inbox.find(x => x.id === id)
    if (!m) return
    setMailId(m.id)
    setTab(m.category === 'npc' ? 'letters' : m.category === 'bill' ? 'bills' : 'news')
  }

  return (
    <PanelShell
      g={g}
      kind="mail"
      title="情报网"
      banner="./art/banners/mail.png"
      close={close}
      tabs={
        <Tabs
          label="情报网分类"
          items={tabItems}
          value={tab}
          change={next => {
            setTab(next)
            const list = next === 'letters' ? letters : next === 'news' ? news : next === 'bills' ? bills : []
            setMailId((list.find(m => !m.read) ?? list[0])?.id)
          }}
        />
      }
    >
      <div className="dossier-paper-decor" aria-hidden="true">
        <span className="dossier-clip" />
        <span className="dossier-stamp">机密档案</span>
      </div>
      {tab === 'signals' && (
        <IntelBook
          g={g}
          initialSignalId={initialSignalId}
          onTrade={(assetId, signalId) => locate(assetId, signalId)}
          onOpenMail={openMailFromBook}
        />
      )}
      {tab === 'letters' && (
        <MailFolderTab
          list={letters}
          g={g}
          send={send}
          locate={id => locate(id)}
          selectedId={mailId}
          onSelect={setMailId}
          emptyText="暂未收到人物来信，去逛逛结识上海滩人脉吧"
          commissions={g.commissions}
        />
      )}
      {tab === 'news' && (
        <MailFolderTab
          list={news}
          g={g}
          send={send}
          locate={id => locate(id)}
          selectedId={mailId}
          onSelect={setMailId}
          emptyText="盘面风平浪静，暂无市场快讯"
        />
      )}
      {tab === 'bills' && (
        <MailFolderTab
          list={bills}
          g={g}
          send={send}
          locate={id => locate(id)}
          selectedId={mailId}
          onSelect={setMailId}
          emptyText="月底结算后，收支账单与宏观月报将归档于此"
        />
      )}
    </PanelShell>
  )
}
