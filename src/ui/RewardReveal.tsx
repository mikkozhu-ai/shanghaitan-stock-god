import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { tiers } from '../content/cards'
import { hostessById } from '../content/hostesses'
import { itemById, maxCards, type Game } from '../sim/model'
import { uiScale } from './scale'
import { CardBack, CardFace } from './Visuals'
import type { Send } from './Workspace'

type Flight = { index: number; style: CSSProperties; full: boolean; phase: 'chosen' | 'flight' }

export function RewardReveal({ g, send, reduced }: { g: Game; send: Send; reduced: boolean }) {
  const offer = g.pendingOffer!
  const [stage, setStage] = useState<'stamp' | 'fan' | 'flip' | 'ready'>('stamp')
  const [flight, setFlight] = useState<Flight | null>(null)
  const locked = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (stage === 'ready') return
    const next = stage === 'stamp' ? (reduced ? 'flip' : 'fan') : stage === 'fan' ? 'flip' : 'ready'
    const timeout = setTimeout(() => setStage(next), reduced ? 20 : stage === 'stamp' ? 280 : stage === 'fan' ? 360 : 540)
    return () => clearTimeout(timeout)
  }, [stage, reduced])

  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!g.pendingCard) { setFlight(null); locked.current = false }
  }, [g.pendingCard])

  function pick(index: number, button: HTMLButtonElement) {
    if (locked.current || stage !== 'ready') return
    locked.current = true
    // 整屏缩放时视觉坐标要换算回本地 CSS 像素
    const scale = uiScale()
    const local = (r: DOMRect) => ({ left: r.left / scale, top: r.top / scale, width: r.width / scale, height: r.height / scale })
    const source = local(button.querySelector('.card-face')!.getBoundingClientRect())
    const centerX = (innerWidth / scale - source.width) / 2
    const centerY = (innerHeight / scale - source.height) / 2
    const full = g.inventory.length >= maxCards(g)
    const slotRect = document.querySelector('[data-slot="' + g.inventory.length + '"]')?.getBoundingClientRect()
    const slot = slotRect && local(slotRect)
    const tier = itemById[offer.offers[index]].tier
    const style = {
      left: source.left,
      top: source.top,
      width: source.width,
      height: source.height,
      '--cx': centerX - source.left + 'px',
      '--cy': centerY - source.top + 'px',
      '--dx': slot ? slot.left + (slot.width - source.width) / 2 - source.left + 'px' : '0px',
      '--dy': slot ? slot.top + (slot.height - source.height) / 2 - source.top + 'px' : '0px',
      '--scale': slot ? Math.min(slot.height / source.height, slot.width / source.width) : 1,
      '--choose-ms': (tier >= 5 ? 800 : 320) + 'ms',
    } as CSSProperties
    const next: Flight = { index, style, full, phase: 'chosen' }
    setFlight(next)
    timer.current = setTimeout(() => {
      setFlight({ ...next, phase: 'flight' })
      timer.current = setTimeout(() => {
        send({ type: 'collect', index })
        if (!full) { setFlight(null); locked.current = false }
      }, reduced ? 20 : full ? 200 : 400)
    }, reduced ? 0 : tier >= 5 ? 800 : 320)
  }

  const chosen = flight && offer.offers[flight.index]
  const mid = (offer.offers.length - 1) / 2

  return (
    <div className="mg-backdrop reward-backdrop" role="dialog" aria-modal="true" aria-label="行动卡结算">
      <div className="reward px-frame" data-stage={stage} data-choosing={!!flight} data-reduced={reduced}>
        <strong role="status" className={'rank-stamp tier-' + offer.tier}>{tiers[offer.tier - 1]}</strong>
        <p className="reward-summary">
          {offer.summary}
          {offer.floorApplied && ' · 保底生效'}
          {offer.upgradedByR02 && ' · 陆沉舟升档 +1'}
        </p>
        {offer.unlockedAltHostessId && hostessById[offer.unlockedAltHostessId] && (
          <p className="reward-alt-unlock">
            ★ 5 连胜达成！已解锁【{hostessById[offer.unlockedAltHostessId].name}】限定礼服立绘
          </p>
        )}
        <h3>{offer.offers.length} 张行动卡选 1 张</h3>
        <div className="reward-options">
          {offer.offers.map((id, i) => {
            const c = itemById[id]
            return (
              <button
                key={id}
                type="button"
                className={'reward-option tier-' + c.tier}
                disabled={stage !== 'ready' || !!flight}
                aria-label={c.name + ' · ' + c.desc}
                title={c.desc}
                data-rare={c.tier >= 4}
                data-effect={flight ? (flight.index === i ? 'source' : 'fall') : ''}
                style={{ '--i': i, '--fan-x': (mid - i) * 105 + '%', '--angle': (mid - i) * 10 + 'deg' } as CSSProperties}
                onClick={e => pick(i, e.currentTarget)}
              >
                <span className="turn-card"><CardBack tier={c.tier} /><CardFace id={id} /></span>
              </button>
            )
          })}
        </div>
        {flight && chosen && (
          <div aria-hidden="true" className={'reward-overlay tier-' + itemById[chosen].tier} data-phase={flight.phase} data-full={flight.full}>
            <div className="flight-card" style={flight.style}>
              <span className="rays">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ rotate: i * 45 + 'deg' }} />)}</span>
              <CardFace id={chosen} />
            </div>
            {itemById[chosen].tier >= 5 && flight.phase === 'chosen' && <strong className="rare-name">{itemById[chosen].name}</strong>}
            {flight.full && flight.phase === 'flight' && <b className="replace-hint">替换</b>}
          </div>
        )}
      </div>
    </div>
  )
}
