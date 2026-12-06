import { LifeDialog } from './LifeDialog'
import { circles } from '../content/growth'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BGM_TRACKS, getBgmState, isBgmDistressed, muteBgm, nextBgmTrack, playBgm, setBgmDistressed, subscribeBgm } from '../audio/bgm'
import { playBigWinSfx, playTradeSfx } from '../audio/sfx'
import { assets } from '../content/assets'
import type { ItemId } from '../content/cards'
import { equipment } from '../content/places'
import { npcById } from '../content/roster'
import { BARS_PER_SESSION } from '../sim/calendar'
import { assetById, type CloseSummary, type Game, type RevealBanner, type Signal, type StatUnlockBanner } from '../sim/model'
import { netWorth } from '../sim/trading'
import { weekendHeaderFor } from '../sim/weekend'
import { ActionPanel } from './ActionPanel'
import { CardDialog, QuantReportDialog, ReplaceDialog } from './CardDialogs'
import { CityEventDialog } from './CityEventDialog'
import { Dialog } from './Dialog'
import { CloseSummaryCard, MilestoneCelebration, RevealBannerToast, StatUnlockCelebration } from './FeedbackOverlays'
import { yuan } from './format'
import { Holdings } from './Holdings'
import { IntelNet } from './IntelNet'
import { KtvDiceModal } from './minigames/KtvDiceModal'
import { MengZhaModal } from './minigames/MengZhaModal'
import { PanelFeedback } from './PanelShell'
import { Profile } from './Profile'
import { RewardReveal } from './RewardReveal'
import { Stroll } from './SocialPanels'
import { OutingSummary } from './OutingSummary'
import { MonthlyDialog } from './Statement'
import { BottomLordDock, LeftTradingDesk, RightMarketGrid, TopBar, type Panel, type Send } from './Workspace'

export function Terminal({ g, send, home, crt, toggleCrt, portrait = false }: { g: Game; send: Send; home: () => void; crt: boolean; toggleCrt: () => void; portrait?: boolean }) {
  const sessionKey = g.week + '/' + Math.floor(g.tick / BARS_PER_SESSION)
  const [selection, setSelection] = useState({ sessionKey: '', asset: assets[0] })
  const asset = selection.sessionKey === sessionKey ? selection.asset : assets.find(a => a.category === (g.session === 'day' ? 'cn' : 'global'))!
  const select = (a: typeof asset) => {
    setSelection({ sessionKey, asset: a })
    if (g.commissions?.length) send({ type: 'INSPECT_ASSET', assetId: a.id })
  }
  const [speed, setSpeed] = useState(1), [paused, pause] = useState(false)
  const [panel, open] = useState<Panel>(''), [slot, setSlot] = useState<number | null>(null)
  const [ktvPickerOpen, setKtvPickerOpen] = useState(false)
  const [seenOuting,setSeenOuting] = useState(g.pendingCityEvent ? -1 : g.lastStroll?.id ?? -1)
  const [mailTargetId, setMailTargetId] = useState<string | undefined>(undefined)
  const [highlightSignalId, setHighlightSignalId] = useState<string | undefined>(undefined)
  const [intelPulse, setIntelPulse] = useState(0)
  const [quantWatch, setQuantWatch] = useState<{ cardId: ItemId; prevNoticeId: number; prevSignals: number } | null>(null)
  const [quantReport, setQuantReport] = useState<{ cardId: ItemId; signals: Signal[]; summary: string } | null>(null)
  const [activeBanner, setActiveBanner] = useState<RevealBanner | null>(null)
  const [activeClose, setActiveClose] = useState<CloseSummary | null>(null)
  const [activeMilestone, setActiveMilestone] = useState<number | null>(null)
  const [activeStatUnlock, setActiveStatUnlock] = useState<StatUnlockBanner | null>(null)
  const seenFeedback = useRef({
    banner: g.revealBanner?.id ?? 0,
    close: g.lastClose?.id ?? 0,
    milestone: g.lastMilestone?.id ?? 0,
    statUnlock: g.statUnlockBanner?.id ?? 0,
  })

  const bgm = useSyncExternalStore(subscribeBgm, getBgmState, getBgmState)
  const music = bgm.status !== 'paused'
  const bgmDistressed = isBgmDistressed(g.cash, netWorth(g), g.debtMonths ?? 0)
  useEffect(() => {
    setBgmDistressed(bgmDistressed)
  }, [bgmDistressed])
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden)
  const [toast, setToast] = useState(g.notice), [result, setResult] = useState<{ message: string } | null>(null)
  const [received, setReceived] = useState<{ slot: number; sequence: number }>()
  const [systemMotion, system] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [motion, setMotion] = useState(() => { try { return localStorage.getItem('shgs.reduce-motion') === 'true' } catch { return false } })
  const reduced = motion || systemMotion
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => system(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  const previous = useRef(g)
  useEffect(() => {
    const old = previous.current
    previous.current = g
    if (g.activeMinigame) setKtvPickerOpen(false)
    const npc = Object.keys(g.contacts).find(id => !old.contacts[id])
    const gear = equipment.find(e => g.equipment.includes(e.id) && !old.equipment.includes(e.id))
    const mail = g.inbox.at(-1)
    const message = [g.circle > old.circle && '圈层晋升 · ' + circles[g.circle].title, npc && '结识 ' + npcById[npc].name, gear && '永久装备 · ' + gear.name,
      mail?.clue && mail.id !== old.inbox.at(-1)?.id && '取得线索 · ' + mail.clue.keyword].filter(Boolean).join('　')
    if (message && !g.pendingOffer && g.lastStroll?.id === old.lastStroll?.id) setResult({ message })
  }, [g])

  useEffect(() => {
    if (g.revealBanner && g.revealBanner.id !== seenFeedback.current.banner) {
      seenFeedback.current.banner = g.revealBanner.id
      setActiveBanner(g.revealBanner)
      if (g.revealBanner.kind === 'hit') playBigWinSfx()
    }
  }, [g.revealBanner])
  useEffect(() => {
    if (!activeBanner) return
    const t = window.setTimeout(() => setActiveBanner(null), 2500)
    return () => window.clearTimeout(t)
  }, [activeBanner])

  useEffect(() => {
    if (g.lastClose && g.lastClose.id !== seenFeedback.current.close) {
      seenFeedback.current.close = g.lastClose.id
      setActiveClose(g.lastClose)
      if (g.lastClose.bigWin) playBigWinSfx()
      else playTradeSfx()
    }
  }, [g.lastClose])
  useEffect(() => {
    if (!activeClose) return
    const t = window.setTimeout(() => setActiveClose(null), 1500)
    return () => window.clearTimeout(t)
  }, [activeClose])

  useEffect(() => {
    if (g.lastMilestone && g.lastMilestone.id !== seenFeedback.current.milestone) {
      seenFeedback.current.milestone = g.lastMilestone.id
      setActiveMilestone(g.lastMilestone.amount)
      playBigWinSfx()
    }
  }, [g.lastMilestone])
  useEffect(() => {
    if (activeMilestone === null) return
    const t = window.setTimeout(() => setActiveMilestone(null), 1500)
    return () => window.clearTimeout(t)
  }, [activeMilestone])

  useEffect(() => {
    if (g.statUnlockBanner && g.statUnlockBanner.id !== seenFeedback.current.statUnlock) {
      seenFeedback.current.statUnlock = g.statUnlockBanner.id
      setActiveStatUnlock(g.statUnlockBanner)
      playBigWinSfx()
    }
  }, [g.statUnlockBanner])
  useEffect(() => {
    if (!activeStatUnlock) return
    const t = window.setTimeout(() => setActiveStatUnlock(null), 1500)
    return () => window.clearTimeout(t)
  }, [activeStatUnlock])

  useEffect(() => {
    if (!quantWatch || g.noticeId === quantWatch.prevNoticeId) return
    const added = g.signals.slice(quantWatch.prevSignals).filter(s => s.source === 'card')
    if (added.length || g.notice.includes('：') || g.notice.includes('·')) {
      setQuantReport({ cardId: quantWatch.cardId, signals: added, summary: g.notice })
    }
    setQuantWatch(null)
  }, [g.noticeId, g.notice, g.signals, quantWatch])
  useEffect(() => {
    if (!highlightSignalId) return
    const timer = window.setTimeout(() => setHighlightSignalId(undefined), 1600)
    return () => window.clearTimeout(timer)
  }, [highlightSignalId])
  useEffect(() => {
    if (!result) return
    const timer = setTimeout(() => setResult(null), 2500)
    return () => clearTimeout(timer)
  }, [result])
  useEffect(() => {
    const update = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])

  const minigameActive = ktvPickerOpen || !!g.activeMinigame || !!g.pendingOffer
  const last = g.lastStroll
  const externalReceipt = panel !== 'stroll' && last && last.id !== seenOuting && (last.venueId.startsWith('meal-') || ['ktvClub','cardRoom'].includes(last.venueId))
  const stopped = !!externalReceipt || paused || !visible || portrait || !!panel || slot !== null || !!quantReport || minigameActive || !!g.pendingCard || !!g.pendingStatement || !!g.pendingCityEvent || !!g.pendingLifeEvent
  useEffect(() => {
    if (stopped || g.closed) return
    const timer = window.setTimeout(() => send({ type: 'tick' }), 500 / speed)
    return () => window.clearTimeout(timer)
  }, [stopped, speed, g.week, g.tick, g.closed, send])
  useEffect(() => {
    setToast(g.lastStroll && (g.noticeId === g.lastStroll.id || g.lastStroll.summary.endsWith(g.notice)) ? '' : g.notice)
    const timer = window.setTimeout(() => setToast(''), 2400)
    return () => window.clearTimeout(timer)
  }, [g.noticeId, g.notice, g.lastStroll])

  function sound() {
    if (music) muteBgm()
    else void playBgm()
  }
  function close() {
    setResult(null)
    open('')
  }
  function navigate(next: Panel) {
    setResult(null)
    setMailTargetId(undefined)
    setSlot(null)
    if (panel === next) { close(); return }
    open(next)
  }
  function locateAsset(id: string, signalId?: string) {
    if (assetById[id]) select(assetById[id])
    if (signalId) setHighlightSignalId(signalId)
    close()
  }
  function openSpecificMail(mailId: string) {
    setMailTargetId(mailId)
    open('mail')
  }
  function inspect(i: number) {
    if (panel) close()
    setSlot(cur => cur === i ? null : i)
  }
  const sendWithSfx: Send = cmd => {
    if (cmd.type === 'trade' || cmd.type === 'buyHome' || cmd.type === 'mortgage' || cmd.type === 'sellHome') {
      playTradeSfx()
    }
    send(cmd)
  }
  const panelOpen = !!externalReceipt || !!panel || slot !== null || !!quantReport || minigameActive || !!g.pendingStatement || !!g.pendingCard || !!g.pendingCityEvent || !!g.pendingLifeEvent
  const isWeekend = g.phase === 'weekend'
  const wkHead = isWeekend ? weekendHeaderFor(g.seed, g.week) : null
  const targetingCardId = slot !== null ? g.inventory[slot] : undefined

  useEffect(() => {
    if (!isWeekend || g.energy > 0 || panelOpen || activeStatUnlock || activeMilestone !== null) return
    const t = window.setTimeout(() => send({ type: 'startNextWeek' }), 650)
    return () => window.clearTimeout(t)
  }, [isWeekend, g.energy, panelOpen, activeStatUnlock, activeMilestone, send])

  return (
    <main data-theme="heat" data-reduced={reduced} className={'terminal' + (crt ? ' crt' : '') + (isWeekend ? ' is-weekend' : '')}>
      <TopBar
        stopped={stopped} g={g} speed={speed} setSpeed={setSpeed} paused={paused} pause={() => pause(!paused)} open={navigate} send={sendWithSfx}
        panelOpen={panelOpen} home={home} crt={crt} toggleCrt={toggleCrt} reduced={reduced}
        toggleMotion={() => {
          setMotion(!motion)
          try { localStorage.setItem('shgs.reduce-motion', String(!motion)) } catch { /* ignore */ }
        }}
        sound={sound} music={music} trackTitle={BGM_TRACKS[bgm.index].title} nextTrack={nextBgmTrack}
      />
      <div className="mid">
        <div className={'market-workspace' + (isWeekend && !panel ? ' is-dimmed' : '')} inert={!!panel || minigameActive}>
          <LeftTradingDesk g={g} a={asset} send={sendWithSfx} highlightSignalId={highlightSignalId} onOpenMail={openSpecificMail} />
          <RightMarketGrid g={g} asset={asset} select={select} targetingCardId={targetingCardId} />
        </div>
        {isWeekend && !panel && (
          <aside className="weekend-ribbon px-frame" aria-label="周末模式">
            <div>
              <strong>周末休市 · {wkHead?.districtName}（{wkHead?.weather}）</strong>
              <small>精力已回复 · 在城市日历安排行程，或去静安寺商K、外滩牌局</small>
            </div>
            <div className="weekend-ribbon-actions">
              <button type="button" className="px-raised" onClick={() => open('stroll')}>去逛逛</button>
              <button type="button" className="px-raised" onClick={() => open('action')}>去约见</button>
              <button type="button" className="px-raised entry-cta" onClick={() => send({ type: 'startNextWeek' })}>开始新的一周</button>
            </div>
          </aside>
        )}
        {!panel && activeBanner && <RevealBannerToast banner={activeBanner} onDismiss={() => setActiveBanner(null)} />}
        {activeClose && <CloseSummaryCard summary={activeClose} onDismiss={() => setActiveClose(null)} />}
        <PanelFeedback.Provider value={{ toast: panel === 'stroll' || externalReceipt ? '' : toast, result: result?.message ?? '', dismiss: () => setResult(null) }}>
          {panel === 'stroll' && (
            <Stroll
              g={g}
              send={sendWithSfx}
              close={close}
              onOpenKtv={() => { close(); setKtvPickerOpen(true) }}
            />
          )}
          {panel === 'action' && (
            <ActionPanel
              g={g} send={sendWithSfx} close={close} goStroll={() => open('stroll')}
              currentAssetId={asset.id} locate={locateAsset} openMail={openSpecificMail}
              onIntelCollected={() => setIntelPulse(p => p + 1)} reduced={reduced}
            />
          )}
          {panel === 'mail' && <IntelNet g={g} send={sendWithSfx} close={close} locate={(id, sig) => locateAsset(id, sig)} initialMailId={mailTargetId} />}
          {panel === 'profile' && <Profile send={sendWithSfx} g={g} close={close} goStroll={() => open('stroll')} />}
        </PanelFeedback.Provider>
      </div>
      <BottomLordDock g={g} open={navigate} panel={panel} card={inspect} received={received} intelPulse={intelPulse} />
      {!panelOpen && toast && !activeClose && <aside className="toast" role="status">{toast}</aside>}
      {activeMilestone !== null && <MilestoneCelebration amount={activeMilestone} onDismiss={() => setActiveMilestone(null)} />}
      {activeStatUnlock && <StatUnlockCelebration unlock={activeStatUnlock} onDismiss={() => setActiveStatUnlock(null)} />}
      {panel === 'positions' && <Holdings g={g} send={sendWithSfx} close={close} locate={a => { select(a); close() }} />}
      {panel === 'retire' && (
        <Dialog title="提前退休" close={close}>
          <p>退休净资产 <strong>{yuan(netWorth(g) - g.ledger.interest)}</strong>。{g.ledger.interest > 0 ? '已计入本月融资融券息。' : ''}确认后归档本局战绩。</p>
          <div className="decision">
            <button onClick={close}>继续交易</button>
            <button className="gold" onClick={() => send({ type: 'retire' })}>确认退休</button>
          </div>
        </Dialog>
      )}
      {slot !== null && g.inventory[slot] && (
        <CardDialog
          g={g}
          slot={slot}
          target={asset.id}
          send={sendWithSfx}
          close={() => setSlot(null)}
          onUseInsight={cardId => setQuantWatch({ cardId, prevNoticeId: g.noticeId, prevSignals: g.signals.length })}
        />
      )}
      {quantReport && <QuantReportDialog cardId={quantReport.cardId} signals={quantReport.signals} summary={quantReport.summary} close={() => setQuantReport(null)} />}
      {(ktvPickerOpen || g.activeMinigame?.kind === 'ktv') && (
        <KtvDiceModal g={g} send={sendWithSfx} close={() => setKtvPickerOpen(false)} reduced={reduced} />
      )}
      {g.activeMinigame?.kind === 'table' && (
        <MengZhaModal g={g} send={sendWithSfx} reduced={reduced} />
      )}
      {g.pendingOffer && <RewardReveal g={g} send={sendWithSfx} reduced={reduced} />}
      {externalReceipt && !g.pendingCard && <OutingSummary g={g} send={sendWithSfx} place={last.venueId} receipt={last} close={()=>setSeenOuting(last.id)}/>}
      {g.pendingCard && (
        <ReplaceDialog
          g={g}
          send={cmd => {
            if (cmd.type === 'REPLACE_CARD' && cmd.slot !== null) setReceived({ slot: cmd.slot, sequence: g.noticeId })
            send(cmd)
          }}
        />
      )}
      {g.pendingLifeEvent && <LifeDialog g={g} send={sendWithSfx} />}
      {g.pendingCityEvent && !g.pendingLifeEvent && !externalReceipt && !g.pendingCard && panel !== 'stroll' && <CityEventDialog g={g} send={sendWithSfx} />}
      {g.pendingStatement && !g.pendingLifeEvent && (
        <MonthlyDialog
          bill={g.pendingStatement}
          g={g}
          onSideHustle={hustleId => send({ type: 'SIDE_HUSTLE', hustleId })}
          confirm={() => send({ type: 'CONFIRM_STATEMENT' })}
        />
      )}
    </main>
  )
}
