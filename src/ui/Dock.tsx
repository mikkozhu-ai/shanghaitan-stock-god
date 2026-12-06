import { outingSlot } from '../sim/outingClock'
import { circles } from '../content/growth'
import { useEffect, useRef, useState } from 'react'
import { avatarFaceBox, origins } from '../content/origins'
import { itemById, maxCards, type Game } from '../sim/model'
import { maxEnergy } from '../sim/stats'
import { avatarPath, faceBoxImgStyle } from './format'
import { CardFace, PixelIcon } from './Visuals'
import type { Panel } from './Workspace'

const buttons = [
  ['action', '行动', 1],
  ['stroll', '逛逛', 1],
  ['mail', '情报网', 0],
  ['profile', '人物', 0],
] as const

function useSeen(key: string, count: number, viewing: boolean) {
  const [seen, setSeen] = useState(() => { try { return Number(window.localStorage.getItem(key)) || 0 } catch { return 0 } })
  useEffect(() => {
    if (!viewing) return
    setSeen(count)
    try { localStorage.setItem(key, String(count)) } catch { /* Memory-only session. */ }
  }, [key, count, viewing])
  return !viewing && count > seen
}

export function BottomLordDock({
  g,
  open,
  card,
  panel = '',
  received,
  intelPulse = 0,
}: {
  g: Game
  open: (p: Panel) => void
  card: (slot: number) => void
  panel?: Panel
  received?: { slot: number; sequence: number }
  intelPulse?: number
}) {
  const newContact = useSeen('shgs.seen.contacts', Object.keys(g.contacts).length, panel === 'action')
  const directoryTotal = g.collection.length + Object.keys(g.contacts).length + (g.achievements?.length ?? 0) + (g.seenCityEvents?.length ?? 0)
  const newDirectory = useSeen('shgs.seen.directory', directoryTotal, panel === 'profile')
  const [seenSignals, setSeenSignals] = useState(() => {
    try { return Number(window.localStorage.getItem('shgs.seen.signals')) || 0 } catch { return 0 }
  })
  useEffect(() => {
    if (panel !== 'mail') return
    setSeenSignals(g.signals.length)
    try { localStorage.setItem('shgs.seen.signals', String(g.signals.length)) } catch { /* ignore */ }
  }, [panel, g.signals.length])
  const newSignals = Math.max(0, g.signals.length - seenSignals)
  const [hoverCost, setHoverCost] = useState(0)
  const [fresh, setFresh] = useState<number | null>(null)
  const [pulseMail, setPulseMail] = useState(false)
  const before = useRef(g.inventory)
  const previousReceipt = useRef(received)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (!intelPulse) return
    setPulseMail(true)
    const t = window.setTimeout(() => setPulseMail(false), 650)
    return () => window.clearTimeout(t)
  }, [intelPulse])

  useEffect(() => {
    const removed = g.inventory.length < before.current.length
    const added = g.inventory.length > before.current.length
    const replacement = received !== previousReceipt.current
    previousReceipt.current = received
    before.current = g.inventory
    if (removed) { clearTimeout(timer.current); setFresh(null); return }
    if (!added && !replacement) return
    clearTimeout(timer.current)
    setFresh(replacement && received ? received.slot : g.inventory.length - 1)
    timer.current = setTimeout(() => setFresh(null), 1500)
  }, [g.inventory, received])
  useEffect(() => () => clearTimeout(timer.current), [])

  const unread = g.inbox.filter(m => !m.read).length + newSignals
  const max = maxEnergy(g)
  const lit = Math.min(10, Math.max(0, Math.round((10 * g.energy) / Math.max(1, max))))
  const previewCount = hoverCost > 0 ? Math.max(1, Math.min(10, Math.round((10 * hoverCost) / Math.max(1, max)))) : 0
  const insufficient = hoverCost > g.energy

  return (
    <footer className="dock">
      {/* 左：工牌（我是谁 22%） */}
      <button
        type="button"
        className="lord-badge px-raised"
        aria-label={`人物工牌 · ${g.person.name}`}
        aria-pressed={panel === 'profile'}
        onClick={() => open('profile')}
      >
        <span className="face px-inset">
          <img src={avatarPath(g.person.avatar)} alt="主角" style={faceBoxImgStyle(avatarFaceBox[g.person.avatar])} />
        </span>
        <span className="lord-info">
          <span className="lord-name">
            <strong>{g.person.name}</strong>
            <small>{g.person.age}岁</small>
          </span>
          <small className="lord-sub">{origins[g.person.origin].name} · {circles[g.circle].title} · 声望 {g.reputation}</small>
        </span>
      </button>

      {/* 中：行动台（我能做什么 50%） */}
      <div className="dock-mid">
        <div
          className={'dock-energy' + (insufficient ? ' is-short' : '')}
          aria-label={`精力 ${g.energy}/${max}`}
        >
          <span className="energy-label">精力 ⚡</span>
          <span className="energy-bar" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => {
              const isLit = i < lit
              let preview: 'drain' | 'short' | undefined
              if (previewCount > 0) {
                if (insufficient) {
                  if (i < previewCount) preview = 'short'
                } else if (i >= lit - previewCount && i < lit) {
                  preview = 'drain'
                }
              }
              return <i key={i} data-lit={isLit} data-preview={preview} />
            })}
          </span>
          <b className="energy-num">{g.energy}/{max}</b>
        </div>

        <nav className="actions" aria-label="主公行动">
          {buttons.map(([id, label, cost]) => {
            const lack = cost > 0 && g.energy < cost
            return (
              <button
                key={id}
                type="button"
                className={'px-raised' + (id === 'mail' && pulseMail ? ' intel-pulse' : '')}
                title={label}
                aria-label={label}
                aria-pressed={id === panel}
                onMouseEnter={() => setHoverCost(cost)}
                onMouseLeave={() => setHoverCost(0)}
                onFocus={() => setHoverCost(cost)}
                onBlur={() => setHoverCost(0)}
                onPointerDown={() => setHoverCost(cost)}
                onPointerUp={() => setHoverCost(0)}
                onClick={() => open(id)}
              >
                <PixelIcon name={id} />
                <span className="action-copy">
                  <b>{label}</b>
                  {cost > 0 && <small className={lack ? 'up' : ''}>{cost}⚡</small>}
                </span>
                {id === 'stroll' && outingSlot(g) && <i className="outing-dot" aria-label="休市可出门"/>}
                {id === 'mail' && unread > 0 && <sup className="unread">{unread}</sup>}
                {((id === 'action' && newContact) || (id === 'profile' && newDirectory)) && (
                  <i className="new-dot" aria-label="新收录" />
                )}
              </button>
            )
          })}
        </nav>
      </div>

      {/* 右：手牌（我手里有什么 28%，里程碑/财力可扩至 4~5 张） */}
      <section className={'hand-zone' + (maxCards(g) >= 4 ? ' four-cards' : '')} data-full={!!g.pendingCard} aria-label="行动卡物品栏">
        <div className="hand-fan">
          {Array.from({ length: maxCards(g) }, (_, i) => {
            const id = g.inventory[i]
            return (
              <div
                key={i}
                data-slot={i}
                data-new={fresh === i}
                className={'hand-slot slot ' + (id ? 'occupied tier-' + itemById[id].tier : 'vacant')}
              >
                {id ? (
                  <button
                    type="button"
                    className="hand-card-btn"
                    aria-label={itemById[id].name}
                    onClick={() => { if (fresh === i) setFresh(null); card(i) }}
                  >
                    <CardFace id={id} />
                    <span className="hand-tip">{itemById[id].name}</span>
                  </button>
                ) : (
                  <span className="hand-ghost" aria-hidden="true" />
                )}
                {fresh === i && (
                  <>
                    <b className="new-tag">NEW</b>
                    <span className="slot-sparks" aria-hidden="true" />
                  </>
                )}
              </div>
            )
          })}
        </div>
        {g.inventory.length === 0 && (
          <button
            type="button"
            className="hand-empty-cta"
            onClick={() => open('stroll')}
          >
            逛逛拿卡 →
          </button>
        )}
      </section>
    </footer>
  )
}
