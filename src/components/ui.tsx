import { useEffect, useRef, type ReactNode } from 'react'
import type { Action, AssetId, Direction, Game } from '../types/game'

export type Dispatch = (action: Action) => void
const currency = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const money = (value: number) => `${value < 0 ? '−' : ''}¥${currency.format(Math.abs(value))}`
export const signed = (value: number) => `${value > 0 ? '+' : ''}${money(value)}`
export const percent = (value: number) => {
  const normalized = Math.abs(value) < 0.00005 ? 0 : value
  return `${normalized > 0 ? '+' : normalized < 0 ? '−' : ''}${(Math.abs(normalized) * 100).toFixed(2)}%`
}
export const tone = (value: number) => value > 0 ? 'up' : value < 0 ? 'down' : 'flat'
export const directionTone = (direction?: Direction) => direction === 'bullish' ? 'up' : direction === 'bearish' ? 'down' : 'flat'
export function weekMove(game: Game, id: AssetId) {
  const quote = game.market[id]
  const reference = game.dayOfWeek === 0 ? quote.history.at(-2) ?? quote.close : quote.close
  return quote.price / reference - 1
}

const icons = {
  market: 'M3 19h18M4 15l5-5 4 3 6-8m-5 0h5v5',
  case: 'M3 7h18v13H3zM8 7V4h8v3M3 12l9 3 9-3m-11 2h4',
  street: 'M3 20h18M5 20V8h5v12m4 0V4h5v16M7 11h1m-1 3h1m8-7h1m-1 3h1m-1 3h1',
  archive: 'M5 3h13v18H5zM8 7h7m-7 4h7m-7 4h4',
  paper: 'M3 4h15v15H5a2 2 0 0 1-2-2zm15 4h3v9a2 2 0 0 1-2 2M6 7h9M6 11h4v4H6zm7 0h2m-2 4h2',
  sound: 'M3 9h4l5-4v14l-5-4H3zm12 0a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12',
  mute: 'M3 9h4l5-4v14l-5-4H3zm12 1 5 5m0-5-5 5',
  right: 'm9 5 7 7-7 7',
  close: 'm6 6 12 12M18 6 6 18',
  award: 'M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 3v6m-4 0h8',
}
export function Icon({ name, size = 20 }: { name: keyof typeof icons; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>
}

export function Modal({ title, children, onClose, variant = '' }: { title: string; children: ReactNode; onClose?: () => void; variant?: string }) {
  const node = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = node.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={node} className={`modal ${variant}`} aria-label={title}
    onCancel={event => { event.preventDefault(); onClose?.() }}
    onClick={event => {
      if (event.target !== event.currentTarget) return
      const bounds = event.currentTarget.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose?.()
    }}>
    {onClose && <button className="icon close" aria-label="关闭" onClick={onClose}><Icon name="close" /></button>}
    {children}
  </dialog>
}

export function Field({ label, value, onChange, max, currency = false }: { label: string; value: string; onChange: (value: string) => void; max: number; currency?: boolean }) {
  return <label className="field"><span>{label}</span><input type="number" inputMode={currency ? 'decimal' : 'numeric'} min={currency ? '.01' : '1'} step={currency ? '.01' : '1'} max={max} value={value}
    onChange={event => onChange(event.target.value)} /></label>
}
