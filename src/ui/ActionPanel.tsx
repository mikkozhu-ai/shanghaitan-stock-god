import { introductionTargets, introductionReason, scheduleOf } from '../sim/introductions'
import { stopLabel } from '../sim/outingClock'
import { venueById } from '../content/places'
import { Dialog } from './Dialog'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { circles } from '../content/growth'
import { beatOf, topicMeta } from '../content/beats'
import { places } from '../content/places'
import { npcById, type NpcTier } from '../content/roster'
import { greetingLines, pickByHash } from '../content/rumorLines'
import { accuracyFor, playerBeatHoldings, rumorHash } from '../sim/intel/rumor'
import { assetById, type Game } from '../sim/model'
import { cardReason, crewCost, favorCap, intimacyHint, mealPrice, mealReason } from '../sim/relationships'
import { socialRules } from '../content/social'
import { passiveStrength } from '../sim/model'
import type { PassiveEffect } from '../content/roster'
import { hasStatUnlock } from '../sim/statUnlocks'
import { Empty } from './Empty'
import { change, percent, tone } from './format'
import { faceBoxImgStyle } from './format'
import { IntelCard } from './IntelCard'
import { ListRow } from './ListRow'
import { PanelShell } from './PanelShell'
import { rankNames } from './Visuals'
import type { Send } from './Workspace'

const tierWeight: Record<NpcTier, number> = { red: 5, gold: 4, purple: 3, blue: 2, normal: 1 }

function useTypewriter(fullText: string, reduced: boolean) {
  const [shown, setShown] = useState(reduced ? fullText.length : 0)
  useEffect(() => {
    if (reduced) {
      setShown(fullText.length)
      return
    }
    setShown(0)
    let raf = 0
    let frame = 0
    let count = 0
    const step = () => {
      frame++
      if (frame % 2 === 0) {
        count++
        setShown(count)
      }
      if (count < fullText.length) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [fullText, reduced])
  return {
    text: fullText.slice(0, shown),
    done: shown >= fullText.length,
    finish: () => setShown(fullText.length),
  }
}

export function ActionPanel({
  g,
  send,
  close,
  goStroll,
  currentAssetId = 'cn1',
  initialNpcId,
  locate = () => {},
  onIntelCollected,
  reduced = false,
}: {
  g: Game
  send: Send
  close: () => void
  goStroll: () => void
  currentAssetId?: string
  initialNpcId?: string
  locate?: (assetId: string, signalId?: string) => void
  openMail?: (mailId: string) => void
  onIntelCollected?: () => void
  reduced?: boolean
}) {
  const [introducing,setIntroducing] = useState(false)
  const [replaceId, setReplaceId] = useState('')
  const [filterByDesk, setFilterByDesk] = useState(false)
  const [pickingTopic, setPickingTopic] = useState<number | null>(null)
  const [activeMeetingId, setActiveMeetingId] = useState<number | null>(null)
  const [flyingCard, setFlyingCard] = useState(false)
  const seenMeetingRef = useRef<number>(g.lastMeeting?.id ?? 0)
  const flyTimerRef = useRef<number | null>(null)

  // T026 §2.1：面板打开时冻结排序，人情变化只改变行样式，绝不重新排序跳走
  const contactKeysSig = Object.keys(g.contacts).sort().join(',')
  const frozenOrder = useMemo(() => {
    return Object.keys(g.contacts)
      .filter(id => npcById[id])
      .sort((a, b) => {
        const ta = tierWeight[npcById[a].tier]
        const tb = tierWeight[npcById[b].tier]
        if (ta !== tb) return tb - ta
        return (g.contacts[b] ?? 0) - (g.contacts[a] ?? 0)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contactKeysSig])

  const contacts = useMemo(
    () => frozenOrder.filter(id => !filterByDesk || beatOf(id).includes(currentAssetId)),
    [frozenOrder, filterByDesk, currentAssetId],
  )

  // §2.1 立即写入 selectedNpcId；仅在外部 initialNpcId 变化时覆盖，避免点击左侧列表被回弹重置
  const [selectedNpcId, setSelectedNpcId] = useState<string>(() => initialNpcId || contacts[0] || '')
  useEffect(() => {
    if (initialNpcId) {
      setFilterByDesk(false)
      setSelectedNpcId(initialNpcId)
    }
  }, [initialNpcId])

  // §2.1 直接读取 reducer 写入的 g.lastMeeting，不再靠猜 signals.length
  useEffect(() => {
    if (g.lastMeeting && g.lastMeeting.id !== seenMeetingRef.current) {
      seenMeetingRef.current = g.lastMeeting.id
      setSelectedNpcId(g.lastMeeting.npcId)
      setActiveMeetingId(g.lastMeeting.id)
      setFlyingCard(false)
    }
  }, [g.lastMeeting])

  useEffect(() => () => {
    if (flyTimerRef.current !== null) window.clearTimeout(flyTimerRef.current)
  }, [])

  const unreadReviews = useMemo(() => {
    const set = new Set<string>()
    for (const m of g.inbox) {
      if (!m.read && m.reviewNpcId) set.add(m.reviewNpcId)
    }
    return set
  }, [g.inbox])

  const activeNpcId = contacts.includes(selectedNpcId) ? selectedNpcId : (contacts[0] ?? '')
  const npc = activeNpcId ? npcById[activeNpcId] : undefined
  const intimacy = npc ? g.contacts[npc.id] ?? 1 : 0
  const full = !g.crew.includes(activeNpcId) && g.crew.length === circles[g.circle].seats
  const outgoing = g.crew.includes(replaceId) ? replaceId : g.crew[0]
  const crewIds = g.crew.includes(activeNpcId) ? g.crew.filter(id => id !== activeNpcId)
    : full ? g.crew.map(id => id === outgoing ? activeNpcId : id) : [...g.crew, activeNpcId]
  const adjustment = crewCost(g, crewIds)
  const favorDots = (id: string) => '●'.repeat(g.favor[id] ?? 0) + '○'.repeat(Math.max(0, favorCap(g) - (g.favor[id] ?? 0)))
  const beat = npc ? beatOf(npc.id) : []
  const heldInBeat = npc ? playerBeatHoldings(g, npc.id) : []
  const rec = npc ? g.npcRecord[npc.id] : undefined

  const deliveredMeeting = activeMeetingId !== null && g.lastMeeting?.id === activeMeetingId && g.lastMeeting.npcId === npc?.id
    ? g.lastMeeting
    : undefined
  const deliveredSignal = deliveredMeeting
    ? g.signals.find(s => s.id === deliveredMeeting.signalId)
    : undefined

  const dialogueText = useMemo(() => {
    if (!npc) return ''
    if (deliveredSignal?.quote) return `“${deliveredSignal.quote}”`
    const h = rumorHash(g.seed, npc.id, g.week, 'greet', beat[0] ?? npc.id)
    return `“${pickByHash(greetingLines[npc.tier], h)}”`
  }, [npc, deliveredSignal, g.seed, g.week, beat])

  const typed = useTypewriter(dialogueText, reduced)

  function dispatchTopic(topicIndex: number, assetId?: string) {
    if (!npc) return
    setSelectedNpcId(npc.id)
    setPickingTopic(null)
    send({ type: 'INTERACT_NPC', npcId: npc.id, topicIndex, assetId })
  }

  function handleTopicClick(topicIndex: number) {
    if (!npc || !g.favor[npc.id]) return
    const meta = topicMeta[topicIndex]
    if (meta.id === 'rumor') {
      dispatchTopic(topicIndex)
      return
    }
    const choices = meta.id === 'risk' ? heldInBeat : beat
    if (choices.length <= 1) {
      dispatchTopic(topicIndex, choices[0])
      return
    }
    setPickingTopic(prev => (prev === topicIndex ? null : topicIndex))
  }

  function handleCollectCard() {
    if (reduced) {
      setActiveMeetingId(null)
      onIntelCollected?.()
      return
    }
    setFlyingCard(true)
    flyTimerRef.current = window.setTimeout(() => {
      setActiveMeetingId(null)
      setFlyingCard(false)
      onIntelCollected?.()
    }, 260)
  }

  const scene = places.find(p => p.name === npc?.district)?.scene ?? places[0].scene
  // CSS 变量里的相对 url() 会按样式表所在目录解析（打包后是 /assets/），所以这里先换成绝对地址
  const sceneUrl = typeof document === 'undefined' ? scene : new URL(scene, document.baseURI).href
  const pickList = pickingTopic === 2 ? heldInBeat : pickingTopic === 0 ? beat : []
  const feedbackLine = deliveredMeeting && npc
    ? [
      deliveredMeeting.energySpent ? `-${deliveredMeeting.energySpent}⚡` : '免精力',
      '人情 −1',
      deliveredMeeting.intimacyGain ? '晋为' + socialRules.levels[intimacy-1] : '',
    ].filter(Boolean).join('　')
    : undefined

  return (
    <PanelShell g={g} kind="action" title="行动" banner={scene} close={close}>
      <nav className="panel-list action-contact-list" aria-label="联络人列表">
        <button
          type="button"
          className="px-raised filter-desk-btn"
          aria-pressed={filterByDesk}
          onClick={() => {
            setFilterByDesk(v => !v)
            setPickingTopic(null)
          }}
        >
          {filterByDesk ? '✓ ' : ''}只看含 {assetById[currentAssetId]?.name}
        </button>
        {contacts.length ? contacts.map(id => {
          const r = npcById[id]
          const lv = g.contacts[id]
          const nr = g.npcRecord[id]
          const hitText = nr && nr.total > 0 ? ` · 命中 ${nr.hit}/${nr.total}` : ''
          return (
            <div key={id} className={`contact-wrap tier-bar-${r.tier}`}>
              <ListRow
                icon={<img src={r.portrait} alt="" style={faceBoxImgStyle(r.faceBox)} />}
                selected={activeNpcId === id}
                unread={unreadReviews.has(id)}
                title={r.name}
                subtitle={`${socialRules.levels[lv-1]} · ${favorDots(id)}${hitText}`}
                info={g.crew.includes(id) ? '班底' : rankNames[r.tier]}
                onClick={() => {
                  setSelectedNpcId(id)
                  setPickingTopic(null)
                  setActiveMeetingId(null)
                }}
              />
            </div>
          )
        }) : (
          <Empty
            kind="meeting"
            text={filterByDesk ? '已结识人物中没有覆盖当前标的的联络人' : '还没有联络人'}
            action={filterByDesk ? '显示全部人物' : '去逛逛'}
            go={filterByDesk ? () => setFilterByDesk(false) : goStroll}
          />
        )}
      </nav>

      {npc ? (
        <article className="panel-detail meeting-v2" style={{ '--meeting-scene': `url("${sceneUrl}")` } as CSSProperties}>
          <div className="meeting-hero">
            <div className="meeting-portrait px-inset">
              <img src={npc.portrait} alt={npc.name} />
            </div>
            <div className="meeting-meta">
              <div className="meeting-name-row">
                <h3>{npc.name}</h3>
                <span className={`npc-tier-badge tier-badge-${npc.tier}`}>{rankNames[npc.tier]}卡</span>
                <small>{npc.role}</small>
              </div>
              <div className="meeting-stats-row">
                <span>亲密 Lv.{intimacy} {'▮'.repeat(intimacy) + '▯'.repeat(5 - intimacy)}</span>
                <span>命中 {rec && rec.total > 0 ? `${rec.hit}/${rec.total}` : '—'}</span>
                <span>{intimacyHint(g, npc.id)} · 人情 {favorDots(npc.id)}</span>
                <span>{npc.passiveDesc}（现在 {Math.round(passiveStrength(g, npc.passiveEffect as PassiveEffect) * 100)}%）</span>
              </div>
              <small className="schedule-line">出没 · {scheduleOf(g,npc.id).map(s=>stopLabel(s)+' '+venueById[s.venueId].name).join(' / ')}</small>
              <div className="meeting-beats" aria-label="人物圈子标的">
                <small>圈子</small>
                {beat.map(id => {
                  const a = assetById[id]
                  if (!a) return null
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`px-raised beat-pill${id === currentAssetId ? ' is-current' : ''}`}
                      onClick={() => locate(id)}
                    >
                      {a.name}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div
            className="dialogue-box"
            role={typed.done ? undefined : 'button'}
            tabIndex={typed.done ? undefined : 0}
            onClick={typed.done ? undefined : typed.finish}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') typed.finish() }}
            title={typed.done ? undefined : '点击立即显示全文'}
          >
            <p>
              {typed.text}
              <span className="dialogue-caret" aria-hidden="true">▌</span>
            </p>
          </div>

          <div className="topic-grid">
            {topicMeta.map((meta, idx) => {
              const locked = intimacy < meta.unlockLevel
              const noHolding = meta.id === 'risk' && !heldInBeat.length
              const noFavor = !g.favor[npc.id]
              const disabled = locked || noHolding || noFavor || g.energy < 1
              const conf = Math.round(accuracyFor(npc.tier, intimacy, meta.id) * 100)
              const sub = locked
                ? `需亲密 Lv.${meta.unlockLevel}`
                : noHolding
                  ? `先在${npc.name}圈子建仓`
                  : noFavor
                    ? '人情不足，可请客或办委托'
                    : `可信度 ${conf}% · ${meta.windowLabel}`
              return (
                <button className="px-raised" key={meta.id} title={sub} aria-pressed={pickingTopic===idx} disabled={disabled} onClick={()=>handleTopicClick(idx)}>
                  <b>{meta.label}</b><small>{locked || noHolding || noFavor ? sub : '1⚡ · 1人情'}</small>
                </button>
              )
            })}
          </div>

          <div className="social-actions">
            <button className="px-raised" disabled={!!mealReason(g,npc.id)} onClick={() => send({type:'TREAT_MEAL',npcId:npc.id})}>
              请客 · 1⚡ · ¥{mealPrice(g,npc.id)}{mealReason(g,npc.id) && <small>{g.phase==='trading'?'收盘后可请':mealReason(g,npc.id)}</small>}</button>
            {npc.unlockedCardId && <button className="px-raised" disabled={!!cardReason(g,npc.id)} onClick={() => send({type:'REQUEST_CARD',npcId:npc.id})}>
              请他出手 · {cardReason(g,npc.id) || '3人情'}</button>}
            {full && <select aria-label="选择换出的班底成员" value={outgoing} onChange={e => setReplaceId(e.target.value)}>
              {g.crew.map(id => <option value={id} key={id}>换出 {npcById[id].name}</option>)}</select>}
            <button className="px-raised" disabled={!!adjustment.reason} onClick={() => send({ type:'SET_CREW',ids:crewIds })}>
              {g.crew.includes(npc.id) ? '移出班底' : '加入班底'} · {adjustment.reason || (adjustment.energy ? adjustment.energy + '⚡ + 1人情' : '免费')}</button>
          </div>
          {intimacy>=3 && <button className="px-raised intro-button" onClick={()=>setIntroducing(true)}>托他引荐 · 2人情</button>}
          {introducing && <Dialog title="托他引荐" close={()=>setIntroducing(false)}>
            {introductionTargets(npc.id).filter(n=>!g.contacts[n.id]).length===0 && <p>这个圈子的人你已经认识了。</p>}
            {introductionTargets(npc.id).filter(n=>!g.contacts[n.id]).map(n=>{
              const reason=introductionReason(g,npc.id,n.id)
              return <button key={n.id} className="px-raised intro-target" disabled={!!reason} onClick={()=>send({type:'INTRODUCE',host:npc.id,npcId:n.id})}>
                {n.name} · {n.role} · {reason || '约饭 · 2人情'}</button>
            })}
          </Dialog>}
          {pickingTopic !== null && pickList.length > 1 && (
            <Dialog title="选择要聊的标的" close={()=>setPickingTopic(null)}><div className="asset-picker">
              <small>选择标的（{topicMeta[pickingTopic].label}）：</small>
              <div className="asset-picker-cards">
                {pickList.map(id => {
                  const a = assetById[id]
                  const pct = change(g.quotes[id])
                  return (
                    <button
                      key={id}
                      type="button"
                      className="px-raised asset-pick-btn"
                      onClick={() => dispatchTopic(pickingTopic, id)}
                    >
                      <b>{a.name}</b>
                      <span className={tone(pct)}>{percent(pct)}</span>
                    </button>
                  )
                })}
              </div>
            </div></Dialog>
          )}

          {deliveredSignal && (
            <IntelCard
              signal={deliveredSignal}
              showMagnitude={hasStatUnlock(g, 'ability', 50)}
              flying={flyingCard}
              feedbackText={feedbackLine}
              onTrade={(assetId, signalId) => locate(assetId, signalId)}
              onCollect={handleCollectCard}
            />
          )}
        </article>
      ) : (
        <Empty kind="meeting" text="选一位联络人开始约见" action="去逛逛" go={goStroll} />
      )}
    </PanelShell>
  )
}
