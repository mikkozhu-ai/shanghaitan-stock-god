import { useEffect, useState } from 'react'
import { assets } from '../content/assets'
import type { Game, Leverage } from '../sim/model'
import type { Size } from '../sim/trading'
import type { Command } from '../sim/state'
import { playBgm, muteBgm, hasBgm } from '../audio/bgm'
import { BottomLordDock, LeftTradingDesk, RightMarketGrid, TopBar, type Panel } from './Workspace'
import { Files, PokerTable } from './Files'
import { yuan } from './format'
import { stamp } from '../sim/macro'

export function Terminal({ g, send, home, crt, toggleCrt }: { g: Game; send: (c: Command) => void; home: () => void; crt: boolean; toggleCrt: () => void }) {
  const [a, select] = useState(assets[0])
  const [size, setSize] = useState<Size>(.25)
  const [lev, setLev] = useState<Leverage>(1)
  const [speed, setSpeed] = useState(1)
  const [paused, pause] = useState(false)
  const [panel, open] = useState<Panel>('')
  const [music, setMusic] = useState(false)
  const [audioHint, setAudioHint] = useState(0)
  const [visible, setVisible] = useState(!document.hidden)
  const [toast, setToast] = useState('')
  const [billText, setBillText] = useState('')
  useEffect(() => {
    const update = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange',update)
    return () => { document.removeEventListener('visibilitychange',update); muteBgm() }
  }, [])
  const stopped = !!g.table || !!panel || paused || !visible
  useEffect(() => {
    if (stopped) return
    const timer = window.setInterval(() => send({ type:'tick' }), 1400 / speed)
    return () => window.clearInterval(timer)
  }, [stopped, speed, send])
  useEffect(() => {
    if (!g.notice) return
    setToast(g.notice)
    const timer = window.setTimeout(() => setToast(''), 3000)
    return () => window.clearTimeout(timer)
  }, [g.notice, g.noticeId])
  const lastBill = g.bills.at(-1)
  useEffect(() => {
    if (!lastBill) return
    setBillText(stamp(lastBill.month * 4).slice(0,7) + ' 月结 · 净入账 ' + yuan(lastBill.net))
    const timer = window.setTimeout(() => setBillText(''), 3000)
    return () => window.clearTimeout(timer)
  }, [lastBill])
  useEffect(() => {
    if (!audioHint) return
    const timer = window.setTimeout(() => setAudioHint(0), 3000)
    return () => window.clearTimeout(timer)
  }, [audioHint])
  async function sound() {
    if (music) { muteBgm(); setMusic(false); return }
    const ok = await playBgm()
    setMusic(ok)
    if (!ok) setAudioHint(v => v + 1)
  }
  return <main className={'terminal' + (crt ? ' crt' : '')}>
    <TopBar g={g} speed={speed} setSpeed={() => setSpeed(speed === 4 ? 1 : speed * 2)} paused={paused} pause={() => pause(!paused)} open={open} send={send} sound={sound} music={music}/>
    <div className="mid"><LeftTradingDesk g={g} a={a} size={size} setSize={setSize} lev={lev} setLev={setLev} send={send} open={open}/>
      <RightMarketGrid g={g} asset={a} select={select} open={open}/></div>
    <BottomLordDock g={g} a={a} open={open} send={send} event={() => { send({ type:'event' }); if (g.energy >= 2) open('event') }}/>
    {!panel && !g.table && (audioHint || billText || toast ? <aside className="toast" role="status">{audioHint ? (hasBgm ? '音轨暂不可播放' : '背景音乐尚未装载') : billText || toast}</aside> : null)}
    {g.table && <PokerTable g={g} send={send}/>}
    {panel && <Files g={g} a={a} panel={panel} open={open} crt={crt} toggleCrt={toggleCrt} home={home} send={send}/>}
  </main>
}
