import { useCallback, useEffect, useRef, useState } from 'react'
import { createGame, reduceGame, type Command } from './sim/state'
import { loadArchive, saveArchive, recordGame } from './sim/storage'
import { Entry } from './ui/Entry'
import { Terminal } from './ui/Terminal'
import { Ending } from './ui/Files'

function PortraitGuard() {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog className="orientation" ref={ref} aria-label="请横屏游玩" onCancel={e => e.preventDefault()}>
    <div className="guard"><div className="rotator" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M5 11a7 7 0 1 1 1 6m-4-6 3 3 4-4"/></svg></div><h1>请横屏游玩</h1></div></dialog>
}

function localStore() {
  try { return window.localStorage } catch { return undefined }
}
export default function App() {
  const [archive, setArchive] = useState(() => loadArchive(localStore()))
  const [entered, setEntered] = useState(false)
  const [portrait, setPortrait] = useState(() => matchMedia('(orientation: portrait)').matches)
  const [saved, setSaved] = useState(true)
  useEffect(() => {
    const query = matchMedia('(orientation: portrait)')
    const rotate = () => setPortrait(query.matches)
    query.addEventListener('change', rotate)
    return () => query.removeEventListener('change', rotate)
  }, [])
  useEffect(() => { setSaved(saveArchive(localStore(), archive)) }, [archive])
  const send = useCallback((c: Command) => {
    setArchive(old => old.game ? recordGame(old, reduceGame(old.game, c)) : old)
  }, [])
  const g = archive.game
  return <>{entered && g ? g.ended ? <Ending g={g} home={() => setEntered(false)} /> :
    <Terminal portrait={portrait} g={g} send={send} crt={archive.crt} home={() => setEntered(false)}
      toggleCrt={() => setArchive(old => ({ ...old, crt: !old.crt }))} /> :
    <Entry archive={archive} resume={() => setEntered(true)} enter={p => {
      const g = createGame(p, crypto.getRandomValues(new Uint32Array(1))[0])
      setArchive(old => recordGame(old, g))
      setEntered(true)
    }}/>}
    {portrait && <PortraitGuard/>}
    {!saved && <small className="save-error" role="status">本机存储不可用，进度仅保留在本次会话。</small>}</>
}
