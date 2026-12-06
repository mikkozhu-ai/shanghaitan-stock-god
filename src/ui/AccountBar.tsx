import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BGM_ATTENUATION_DB, hasBgm } from '../audio/bgm'
import { getSfxEnabled, subscribeSfx, toggleSfx } from '../audio/sfx'
import { projectBill } from '../sim/billing'
import { BARS_PER_DAY, BARS_PER_SESSION, calendarAt } from '../sim/calendar'
import type { Game } from '../sim/model'
import { netWorth } from '../sim/trading'
import { SAVE_KEY } from '../sim/storage'
import { weekendHeaderFor } from '../sim/weekend'
import { BreakControls } from './BreakControls'
import { percent, tone, yuan } from './format'
import { outingSlot } from '../sim/outingClock'
import { slotNames } from '../content/outing'
import { PixelIcon } from './Visuals'
import type { Panel, Send } from './Workspace'

const snapshotKey = 'shanghaitan-ui-opening-worth'

function DailyReturn({ g, day, worth }: { g: Game; day: string; worth: number }) {
  const [opening] = useState<number | null>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(snapshotKey) ?? 'null')
      if (saved?.day === day && Number.isFinite(saved.worth)) return saved.worth
    } catch { /* The session still works with storage disabled. */ }
    if (g.week === 0 && g.tick < BARS_PER_DAY) return g.startingWorth
    return g.tick % BARS_PER_DAY === 0 ? worth : null
  })
  useEffect(() => {
    if (opening === null) return
    try { window.localStorage.setItem(snapshotKey, JSON.stringify({ day, worth: opening })) } catch { /* Unavailable storage. */ }
  }, [day, opening])
  const value = opening && opening > 0 ? (worth / opening - 1) * 100 : null
  const amount = opening === null ? null : worth - opening
  return <span className="metric daily" title={value === null ? '当日开盘净值未记录' : '相对当日开盘净资产'}><MetricLabel full="今日盈亏" short="盈" />
    <b className={tone(value ?? 0)}>{amount !== null && <span className="pnl-amount">{amount >= 0 ? '+' : '−'}{yuan(Math.round(Math.abs(amount)))} </span>}{value === null ? '—' : percent(value)}</b></span>
}

function MonthlyCashFlow({ g }: { g: Game }) {
  const bill = projectBill(g)
  const net = bill.net
  const incTotal = Object.values(bill.income).reduce((a, b) => a + b, 0)
  const detail = [
    `本月预计收支明细（净现金流 ${net >= 0 ? '+' : '−'}${yuan(Math.round(Math.abs(net)))}）`,
    `收入合计：${yuan(Math.round(incTotal))}（薪资 ${yuan(bill.income.salary)} · 股息/票息/房租 ${yuan(Math.round(bill.income.dividend + bill.income.coupon + bill.income.rent))} · 交易/额外 ${yuan(Math.round(bill.income.trading + bill.income.incidental))}）`,
    `生活费：${yuan(Math.round(bill.expenses.living))} · 房租：${yuan(Math.round(bill.expenses.housing))} · 月供：${yuan(Math.round(bill.expenses.mortgage))}`,
    `利息：${yuan(Math.round(bill.expenses.interest))} · 消费/装备/手续费：${yuan(Math.round(bill.expenses.services + bill.expenses.equipment + bill.expenses.fees + bill.expenses.poker))}`,
  ].join('\n')
  return (
    <span className="metric monthly-net" title={detail} aria-label="月净现金流">
      <MetricLabel full="月净" short="月" />
      <b className={tone(net)}>{net >= 0 ? '+' : '−'}{yuan(Math.round(Math.abs(net)))}</b>
    </span>
  )
}

function MetricLabel({ full, short }: { full: string; short: string }) {
  return <small><span className="wide-label">{full}</span><span className="short-label">{short}</span></small>
}
function exportSave(g: Game, crt = false) {
  let saved: string | null = null
  try { saved = window.localStorage.getItem(SAVE_KEY) } catch { /* Export the in-memory game if storage is unavailable. */ }
  saved ??= JSON.stringify({ version: 2, game: g, crt, history: [] })
  const url = URL.createObjectURL(new Blob([saved], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = '上海滩股神.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function TopBar({ g, speed, setSpeed, paused, stopped = paused, pause, send, open, music, sound, trackTitle, nextTrack, panelOpen = false, home, crt, toggleCrt, reduced, toggleMotion }: {
  panelOpen?: boolean; home?: () => void; crt?: boolean; toggleCrt?: () => void; reduced?: boolean; toggleMotion?: () => void
  g: Game; speed: number; setSpeed: (v: number) => void; paused: boolean; stopped?: boolean; pause: () => void
  send: Send; open: (p: Panel) => void; music: boolean; sound: () => void; trackTitle: string; nextTrack: () => void
}) {
  const settings = useRef<HTMLDetailsElement>(null)
  const [expanded, setExpanded] = useState(false)
  const sfxOn = useSyncExternalStore(subscribeSfx, getSfxEnabled, getSfxEnabled)
  const flatAccount = Object.keys(g.positions).length === 0 && Object.keys(g.homes).length === 0
  useEffect(() => {
    if (!expanded) return
    const outside = (e: PointerEvent) => {
      if (settings.current && !settings.current.contains(e.target as Node)) settings.current.open = false
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [expanded])
  const trackInfo = trackTitle + ' · ' + BGM_ATTENUATION_DB + ' dB'
  const day = [g.seed, g.week, Math.floor(g.tick / BARS_PER_DAY)].join('/')
  const worth = netWorth(g)
  const stamp = calendarAt(g.week, g.tick, g.closed), date = stamp.slice(0, -6), time = stamp.slice(-5)
  const slot = outingSlot(g)
  const resting = g.phase === 'breakToNight' || g.phase === 'breakToDay'
  const isWeekend = g.phase === 'weekend'
  const wkHead = isWeekend ? weekendHeaderFor(g.seed, g.week) : null
  return <header className="topbar">
    <div className="brand"><PixelIcon name="skyline" /><h1>上海滩股神</h1></div>
    <div className="session">
      <span data-night={g.session === 'night'} data-weekend={isWeekend}>
        {panelOpen && slot ? '休市' : isWeekend ? `周末 · ${wkHead?.districtName}` : g.session === 'night' ? '夜盘' : '日盘'}
      </span>
      <time title={stamp}>
        <span className="wide-label">{isWeekend ? wkHead?.weather : date}</span>
        <span className="short-label">{isWeekend ? '周末' : date.slice(5)}</span>
      </time>
    </div>
    <div className="clock px-inset"><button className="px-raised play" onClick={pause} aria-label={paused ? '播放' : '暂停'}><PixelIcon name={paused ? 'play' : 'pause'} /></button>
      <div className="clock-screen">{panelOpen && <b className="paused-label">{slot ? '休市 · ' + slotNames[slot] : 'Ⅱ 行情暂停中'}</b>}
        {isWeekend ? (
          <button type="button" className="px-raised entry-cta start-week-btn" hidden={panelOpen} onClick={() => send({ type: 'startNextWeek' })}>
            开始新的一周
          </button>
        ) : resting ? <span hidden={panelOpen}><BreakControls key={g.week + '/' + g.tick} night={g.phase === 'breakToNight'} stopped={stopped} send={send} /></span> :
          !panelOpen && <><time>{time}</time><span className="session-progress"><i style={{ width: 100 * (g.tick % BARS_PER_SESSION) / BARS_PER_SESSION + '%' }} /></span></>}</div>
      {[1, 2, 4].map(v => <button className="px-raised speed-btn" key={v} aria-pressed={speed === v} onClick={() => setSpeed(v)}>{v}x</button>)}
      {/* 紧凑布局（手机横屏）把三个速度键并成一个循环键，腾出触控空间 */}
      <button type="button" className="px-raised speed-cycle" aria-label={'行情速度 ' + speed + ' 倍，点击切换'}
        onClick={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1)}>{speed}x</button>
      <details className="skip"><summary className="px-raised" aria-label="跳转交易日">⏭▾</summary><div className="settings-menu">
        {(['nextDay', 'month'] as const).map((type, i) => <button className="px-raised" key={type} disabled={panelOpen} onClick={e => {
          e.currentTarget.closest('details')!.open = false; send({ type })
        }}>{i ? '跳到月底' : '下一交易日'}</button>)}</div></details>
      {flatAccount && !panelOpen && (
        <button type="button" className="px-raised jump-event-btn" title="空仓快进到下一条新闻或传闻" onClick={() => send({ type: 'jumpEvent' })}>
          ⏭<span className="wide-label"> 下个事件</span><span className="short-label">事件</span>
        </button>
      )}</div>
    <div className="account">
      <button className="metric worth px-raised" onClick={() => open('positions')} title="查看持仓总览"><MetricLabel full="净资产" short="净" /><b>{yuan(worth)}</b></button>
      <DailyReturn key={day} day={day} worth={worth} g={g} />
      <span className="metric cash"><MetricLabel full="现金" short="现" /><b>{yuan(g.cash)}</b></span>
      <MonthlyCashFlow g={g} />
    </div>
    <details className="settings" ref={settings} onToggle={e => setExpanded(e.currentTarget.open)} onKeyDown={e => {
      if (e.key === 'Escape' && settings.current) { settings.current.open = false; settings.current.querySelector('summary')?.focus() }
    }}>
      <summary className="px-raised" aria-label="设置" title="设置"><PixelIcon name="gear" /></summary>
      <div className="settings-menu"><button className="px-raised" disabled={!hasBgm} onClick={sound} aria-label="背景音乐" aria-pressed={music} title={trackInfo}>
        <PixelIcon name={music ? 'music' : 'mute'} />BGM {music ? '开' : '关'}</button>
        <button className="px-raised" disabled={!hasBgm} onClick={nextTrack} aria-label={'下一首，当前曲目 ' + trackTitle} title={'下一首 · ' + trackInfo}>
          <PixelIcon name="next" />下一首</button><small>{trackTitle}</small>
        <button className="px-raised" onClick={toggleSfx} aria-pressed={sfxOn}>成交/大赚音效 {sfxOn ? '开' : '关'}</button>
        <button className="px-raised" onClick={toggleCrt} aria-pressed={crt}>CRT 扫描线</button>
        <button className="px-raised" onClick={toggleMotion} aria-pressed={reduced}>减少动画</button><button className="px-raised" onClick={() => exportSave(g, crt)}>导出存档</button>
        <button className="px-raised" onClick={home}>返回开屏</button>
        <button className="px-raised" onClick={() => { if (settings.current) settings.current.open = false; open('retire') }}>退休</button></div>
    </details>
  </header>
}
