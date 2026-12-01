import { useEffect, useRef, useState } from 'react'
import { play } from './audio/sfx'
import { EndingScreen } from './components/EndingScreen'
import { EventModal, LotteryModal } from './components/EventModal'
import { HuangheTab } from './components/HuangheTab'
import { MarketTab } from './components/MarketTab'
import { NewspaperModal } from './components/NewspaperModal'
import { OnboardingModal } from './components/OnboardingModal'
import { PortfolioTab } from './components/PortfolioTab'
import { ProfileTab } from './components/ProfileTab'
import { StartScreen } from './components/StartScreen'
import { ToastLayer } from './components/ToastLayer'
import { TopHud } from './components/TopHud'
import { TradeSheet } from './components/TradeSheet'
import { Icon, Modal } from './components/ui'
import { newGame, reduceGame } from './engine/gameReducer'
import { loadArchive, recordGame, saveArchive, type Archive } from './engine/storage'
import type { Action, StockId } from './types/game'

const tabs = [
  { id:'market', title:'行情', icon:'market' },
  { id:'portfolio', title:'持仓', icon:'case' },
  { id:'huanghe', title:'黄河路', icon:'street' },
  { id:'profile', title:'档案', icon:'archive' },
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
  const [sheet, setSheet] = useState<StockId | null>(null)
  const [paper, setPaper] = useState(false)
  const [help, setHelp] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [manualCopy, setManualCopy] = useState('')
  const [toast, setToast] = useState('')
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const main = useRef<HTMLElement>(null)
  const game = archive.game

  function update(next: Archive) {
    live.current = next
    setArchive(next)
    saveArchive(getStorage(), next)
  }

  function notify(text: string) {
    clearTimeout(toastTimer.current)
    setToast(text)
    toastTimer.current = setTimeout(() => setToast(''), 3200)
  }

  useEffect(() => () => clearTimeout(toastTimer.current), [])
  useEffect(() => { if (main.current) main.current.scrollTop = 0 }, [screen, tab, game?.day])

  function dispatch(action: Action) {
    const original = live.current.game
    if (!original) return
    const outcome = reduceGame(original, action)
    if (outcome.game !== original) update(recordGame(live.current, outcome.game))
    if (outcome.message) notify(outcome.message)
    if (action.type === 'advance' && outcome.game !== original && outcome.sound === 'win') void play('bell', live.current.muted)
    if (outcome.sound) void play(outcome.sound, live.current.muted)
  }

  function start() {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]
    update(recordGame(live.current, newGame(seed, `1992-${Date.now()}-${seed}`)))
    setConfirm(false); setTab('market'); setScreen('play'); setSheet(null); setPaper(false)
    setHelp(!live.current.tutorial)
    setToast('')
  }

  function continueGame() {
    setTab('market')
    setScreen('play')
    setHelp(Boolean(game && !game.result && !archive.tutorial && game.day === 1))
  }

  function closeHelp() {
    setHelp(false)
    if (!live.current.tutorial) update({ ...live.current, tutorial: true })
  }

  function openPaper() {
    dispatch({ type:'read' })
    setPaper(true)
    void play('paper', live.current.muted)
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      notify('战绩已复制')
    } catch {
      setManualCopy(text)
    }
  }

  return <div className="desk">
    <div className="desk-rule" aria-hidden="true" />
    <div className="desk-plaque desk-left" aria-hidden="true"><div>滬</div><span>上海证券营业部</span><i /></div>
    <div className="desk-plaque desk-right" aria-hidden="true"><div>市</div><span>西康路 · 黄河路</span><i /></div>
    <div className="terminal">
      {screen === 'start' && <StartScreen game={game} onContinue={continueGame} onStart={() => game && !game.result ? setConfirm(true) : start()} onArchive={() => setScreen('archive')} />}
      {screen === 'archive' && <main ref={main} className="main archive-main"><ProfileTab archive={archive} onHome={() => setScreen('start')} /></main>}
      {screen === 'play' && game && (game.result
        ? <EndingScreen result={game.result} onRestart={start} onHome={() => setScreen('start')} onCopy={text => void copy(text)} />
        : <>
          <TopHud game={game} muted={archive.muted} onMute={() => update({ ...live.current, muted: !live.current.muted })} onHelp={() => setHelp(true)} onPaper={openPaper} onTickets={() => setTab('portfolio')} />
          <main ref={main} className="main" id="play-content">
            {tab === 'market' && <MarketTab game={game} onTrade={setSheet} onTickets={() => setTab('portfolio')} />}
            {tab === 'portfolio' && <PortfolioTab game={game} dispatch={dispatch} onTrade={setSheet} />}
            {tab === 'huanghe' && <HuangheTab game={game} dispatch={dispatch} onFinancing={() => setTab('portfolio')} />}
            {tab === 'profile' && <ProfileTab archive={archive} game={game} onRestart={() => setConfirm(true)} />}
          </main>
          <footer className="bottom">
            <button className="gold advance" onClick={() => dispatch({type:'advance'})}>
              <Icon name={game.day === 30 ? 'award' : 'bell'} /><span>{game.day === 30 ? '终局收盘 · 揭晓封神榜' : `敲钟收盘 · 进入第 ${game.day + 1} 日`}</span><Icon name="right" size={16} />
            </button>
            <nav aria-label="游戏页面" className="tabs">{tabs.map(item => <button key={item.id} aria-current={item.id === tab ? 'page' : undefined} onClick={() => setTab(item.id)}><Icon name={item.icon} size={19} /><span>{item.title}</span></button>)}</nav>
          </footer>
          {sheet && <TradeSheet game={game} id={sheet} onClose={() => { setSheet(null); setToast("") }} dispatch={dispatch} toast={toast} />}
          {help && <OnboardingModal onDone={closeHelp} onPaper={() => { closeHelp(); openPaper() }} />}
          {paper && <NewspaperModal game={game} onClose={() => setPaper(false)} />}
          {game.lottery ? <LotteryModal lottery={game.lottery} onClose={() => dispatch({type:'dismissLottery'})} /> : <EventModal game={game} dispatch={dispatch} />}
        </>)}
      {confirm && <Modal title="确认重新开局" onClose={() => setConfirm(false)}><h2>另起一本账？</h2><p>开始新局将覆盖当前交易进度，已经收录的战绩和徽章会保留。</p><div className="split"><button className="outline" onClick={() => setConfirm(false)}>继续当前局</button><button className="gold" onClick={start}>确认开新局</button></div></Modal>}
      {manualCopy && <Modal title="复制战绩" onClose={() => setManualCopy('')}><h2>复制战绩</h2><textarea aria-label="战绩文案" readOnly value={manualCopy} onFocus={event => event.currentTarget.select()} /><p>长按文字或用键盘复制。</p></Modal>}
      {!sheet && <ToastLayer text={toast} />}
    </div>
  </div>
}
