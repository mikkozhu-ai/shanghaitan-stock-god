
import { useCallback, useEffect, useRef, useState } from 'react'
import { play, unlockAudio } from './audio/sfx'
import { EndingScreen } from './components/EndingScreen'
import { EventModal } from './components/EventModal'
import { MarketTab, type RegionFilter } from './components/MarketTab'
import { NewsTab, type NewsFilter } from './components/NewsTab'
import { PortfolioTab } from './components/PortfolioTab'
import { ProfileTab } from './components/ProfileTab'
import { StartScreen } from './components/StartScreen'
import { ToastLayer } from './components/ToastLayer'
import { TopHud } from './components/TopHud'
import { TradeSheet } from './components/TradeSheet'
import { Icon, Modal, signed, tone } from './components/ui'
import { newGame, reduceGame } from './engine/gameReducer'
import { loadArchive, recordGame, saveArchive, type Archive } from './engine/storage'
import type { Action, AssetCategory, AssetId, WeeklyReport } from './types/game'

const tabs = [
  { id: 'market', title: '交易', icon: 'market' },
  { id: 'news', title: '快讯', icon: 'paper' },
  { id: 'portfolio', title: '持仓', icon: 'case' },
  { id: 'profile', title: '浦江圈', icon: 'street' },
] as const
type Tab = typeof tabs[number]['id']

function getStorage() {
  try { return window.localStorage } catch { return undefined }
}

export default function App() {
  const [archive, setArchive] = useState(() => loadArchive(getStorage()))
  const live = useRef(archive)
  const [screen, setScreen] = useState<'start' | 'play' | 'archive'>('start')
  const [tab, setTab] = useState<Tab>('market')
  const [category, setCategory] = useState<AssetCategory>('stocks')
  const [region, setRegion] = useState<RegionFilter>('all')
  const [filter, setFilter] = useState<NewsFilter>('all')
  const [sheet, setSheet] = useState<AssetId | null>(null)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState<1 | 2>(1)
  const [help, setHelp] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [manualCopy, setManualCopy] = useState('')
  const [toast, setToast] = useState('')
  const [report, setReport] = useState<WeeklyReport | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const reportTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const main = useRef<HTMLElement>(null)
  const game = archive.game
  const running = Boolean(screen === 'play' && game && !game.result && playing && !game.event && !sheet && !help && !confirm)

  const update = useCallback((next: Archive) => {
    live.current = next
    setArchive(next)
    saveArchive(getStorage(), next)
  }, [])

  const notify = useCallback((message: string) => {
    clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = setTimeout(() => setToast(''), 3200)
  }, [])

  const dispatch = useCallback((action: Action) => {
    const original = live.current.game
    if (!original) return
    const outcome = reduceGame(original, action)
    if (outcome.game !== original) update(recordGame(live.current, outcome.game))
    if (outcome.game.reports.length > original.reports.length) {
      clearTimeout(reportTimer.current)
      setReport(outcome.game.reports[0])
      reportTimer.current = setTimeout(() => setReport(null), 3000)
    }
    if (outcome.message) notify(outcome.message)
    if (outcome.sound) void play(outcome.sound, live.current.muted)
  }, [notify, update])

  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => dispatch({ type: 'TICK_LIVE' }), 2800 / speed)
    return () => clearTimeout(timer)
  }, [dispatch, running, speed, game?.week, game?.dayOfWeek])

  useEffect(() => () => {
    clearTimeout(toastTimer.current)
    clearTimeout(reportTimer.current)
  }, [])

  useEffect(() => { if (main.current) main.current.scrollTop = 0 }, [screen, tab, category, region, filter])

  function clearNotices() {
    clearTimeout(toastTimer.current)
    clearTimeout(reportTimer.current)
    setToast('')
    setReport(null)
  }

  function begin(fromSave: boolean) {
    if (!live.current.muted) void unlockAudio()
    if (!fromSave) {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0]
      update(recordGame(live.current, newGame(seed, `2008-${Date.now()}-${seed}`)))
    }
    clearNotices()
    setConfirm(false)
    setSheet(null)
    setTab('market')
    setCategory('stocks')
    setRegion('all')
    setFilter('all')
    setSpeed(1)
    setPlaying(true)
    setHelp(!live.current.tutorial && !live.current.game?.result && !live.current.game?.event)
    setScreen('play')
  }

  function closeHelp() {
    update({ ...live.current, tutorial: true })
    setHelp(false)
  }

  function home() {
    clearNotices()
    setScreen('start')
  }

  async function copy(message: string) {
    try {
      await navigator.clipboard.writeText(message)
      notify('战绩已复制')
    } catch {
      setManualCopy(message)
    }
  }

  const banner = report && <aside key={report.week} className={`week-banner ${game?.result ? 'final-banner' : ''}`} role="status">
    <span>第 {report.week} 周 · 周五收盘</span><b className={tone(report.change)}>{signed(report.change)}</b>
    {report.coupons > 0 && <small>国债派息 {signed(report.coupons)}</small>}
  </aside>

  return <div className="desk">
    <div className="terminal">
      {screen === 'start' && <StartScreen game={game} onContinue={() => begin(true)}
        onStart={() => game && !game.result ? setConfirm(true) : begin(false)} onArchive={() => setScreen('archive')} />}
      {screen === 'archive' && <main ref={main} className="main archive-main"><ProfileTab archive={archive} onHome={home} /></main>}
      {screen === 'play' && game && (game.result
        ? <><EndingScreen result={game.result} onRestart={() => begin(false)} onHome={home} onCopy={copy} />{banner}</>
        : <>
          <TopHud game={game} running={running} speed={speed} muted={archive.muted} onPlay={() => setPlaying(!playing)}
            onSpeed={() => setSpeed(speed === 1 ? 2 : 1)} onSkip={() => dispatch({ type: 'SETTLE_WEEK' })}
            onMute={() => { if (archive.muted) void unlockAudio(); update({ ...live.current, muted: !archive.muted }) }} />
          <main ref={main} className="main" id="play-content">
            {tab === 'market' && <MarketTab game={game} category={category} region={region} onCategory={setCategory}
              onRegion={setRegion} onTrade={setSheet} onNews={() => { setFilter('all'); setTab('news') }} />}
            {tab === 'news' && <NewsTab game={game} running={running} filter={filter} onFilter={setFilter} onTrade={setSheet} />}
            {tab === 'portfolio' && <PortfolioTab game={game} dispatch={dispatch} />}
            {tab === 'profile' && <ProfileTab archive={archive} game={game} dispatch={dispatch} onRestart={() => setConfirm(true)} />}
          </main>
          {banner}
          <nav className="bottom tabs" aria-label="游戏页面">{tabs.map(item => <button key={item.id}
            aria-current={item.id === tab ? 'page' : undefined} onClick={() => setTab(item.id)}>
            <Icon name={item.icon} size={19} /><span>{item.title}</span>
          </button>)}</nav>
          {sheet && <TradeSheet game={game} id={sheet} dispatch={dispatch} toast={toast} onClose={() => { setSheet(null); setToast('') }} />}
          {help && <Modal title="开盘指引" onClose={closeHelp}>
            <p className="eyebrow">2008 年 11 月 · 陆家嘴</p><h2>第一周，即将开盘</h2>
            <p className="event-body">用 ¥100,000 配置四类资产。消息随盘面自动更新，周五收盘。交易时行情会暂停，顶部可以随时调整时间。</p>
            <button className="gold full" onClick={closeHelp}>进入交易台</button>
          </Modal>}
          {game.event && <EventModal game={game} dispatch={dispatch} />}
        </>)}
      {confirm && <Modal title="确认重新开局" onClose={() => setConfirm(false)}>
        <h2>重新开局？</h2><p className="event-body">新局将覆盖当前交易进度，已收录的历史战绩和徽章会保留。</p>
        <div className="split"><button className="outline" onClick={() => setConfirm(false)}>继续当前局</button>
          <button className="gold" onClick={() => begin(false)}>确认开新局</button></div>
      </Modal>}
      {manualCopy && <Modal title="复制战绩" onClose={() => setManualCopy('')}><h2>复制战绩</h2>
        <p className="event-body">长按文字或使用键盘复制。</p>
        <textarea aria-label="战绩文案" readOnly value={manualCopy} onFocus={event => event.currentTarget.select()} />
      </Modal>}
      {!sheet && <ToastLayer text={toast} />}
    </div>
  </div>
}
