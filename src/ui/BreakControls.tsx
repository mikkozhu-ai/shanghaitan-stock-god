import { startBreakTimer } from './breakTimer'
import { useEffect, useRef, useState } from 'react'
import { BREAK_SECONDS } from '../sim/calendar'
import type { Send } from './Workspace'

export function BreakControls({ night, stopped, send }: { night: boolean; stopped: boolean; send: Send }) {
  const remaining = useRef(BREAK_SECONDS * 1000)
  const [seconds, setSeconds] = useState(BREAK_SECONDS)
  const label = night ? '夜盘' : '日盘'
  useEffect(() => {
    if (stopped) return
    const pause = startBreakTimer(remaining.current, setSeconds, () => send({ type: 'openSession' }))
    return () => { remaining.current = pause() }
  }, [stopped, send])
  return <><b className="break-badge" role="timer" aria-label={label + '倒计时 ' + seconds + ' 秒'}>休市 {String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')}</b>
    <button className="break-open px-raised" aria-label={'立即开' + label} onClick={() => send({ type: 'openSession' })}>开{label}</button></>
}
