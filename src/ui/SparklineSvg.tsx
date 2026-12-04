import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { Category } from '../content/assets'
import { BARS_PER_DAY, BARS_PER_SESSION } from '../sim/calendar'
import type { Quote } from '../sim/model'
import { money, change, tone } from './format'

export interface SparkPreview {
  kind: 'push' | 'guard'
  /** push: 目标方向与单日预计幅度; guard: 保护价格线 */
  direction?: 1 | -1
  guardPrice?: number
  label: string
}

export function SparklineSvg({
  q,
  bars,
  category,
  preview,
  cost,
}: {
  q: Quote
  bars: number
  category: Category
  preview?: SparkPreview | null
  /** 持仓成本价：画一条成本线，超出当日波动范围时贴边显示 */
  cost?: number
}) {
  const plotId = useId()
  const region = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 300, height: 112 })
  useLayoutEffect(() => {
    const el = region.current!
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width: Math.max(1, width), height: Math.max(1, height) })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const labels = category === 'global' ? ['21:30', '00:50', '04:00'] : category === 'comm' ? ['09:30', '21:30', '04:00'] : ['09:30', '13:00', '15:00']
  const values = bars ? [q.open, ...q.history.slice(-bars)] : [q.price]
  const extraPrices = preview?.guardPrice ? [preview.guardPrice] : []
  const high = Math.max(q.open, ...values, ...extraPrices)
  const low = Math.min(q.open, ...values, ...extraPrices)
  const span = Math.max(q.open * .0001, high - q.open, q.open - low)
  const basis = size.height / 2
  const y = (v: number) => basis - (v - q.open) / span * Math.max(0, basis - 5)
  const count = category === 'comm' ? BARS_PER_DAY : BARS_PER_SESSION
  const x = (i: number) => 3 + Math.max(0, size.width - 6) * i / count
  const last = values.length - 1
  const points = values.map((v, i) => x(i) + ',' + y(v)).join(' ')

  // 虚线预演：推类卡显示预计走势斜线，保类卡显示保护底线
  let pushPath = ''
  if (preview?.kind === 'push' && last < count) {
    const dir = preview.direction ?? 1
    const targetPrice = q.price * (1 + dir * 0.03)
    const endY = Math.max(6, Math.min(size.height - 6, y(targetPrice)))
    pushPath = `M${x(last)} ${y(q.price)} L${x(count)} ${endY}`
  }
  const guardY = preview?.kind === 'guard' && preview.guardPrice
    ? Math.max(6, Math.min(size.height - 6, y(preview.guardPrice)))
    : null
  const costY = cost ? Math.max(6, Math.min(size.height - 6, y(cost))) : null

  return (
    <div className="plot px-inset">
      <header>
        <b>分时走势</b>
        <span>{preview ? <em className={'plot-preview-tag ' + preview.kind}>{preview.label}</em> : <>昨收 {money(q.open)}</>}</span>
      </header>
      <div className="range-labels"><span>高 {money(high)}</span><span>低 {money(low)}</span></div>
      <div className={'plot-body ' + tone(change(q))}>
        <div className="plot-canvas" ref={region}>
          <svg viewBox={`0 0 ${size.width} ${size.height}`} role="img" aria-label="当日分时走势，虚线为昨收价">
            {[.1, .3, .7, .9].map(f => <path key={f} d={`M0 ${size.height * f}H${size.width}`} className="chart-grid" />)}
            {[0, 1, 2, 3, 4].map(i => <path key={i} d={`M${x(i * count / 4)} 0v${size.height}`} className="chart-grid" />)}
            <defs>
              <clipPath id={plotId + '-up'}><rect width={size.width} height={basis} /></clipPath>
              <clipPath id={plotId + '-down'}><rect y={basis} width={size.width} height={basis} /></clipPath>
            </defs>
            {(['up', 'down'] as const).map(direction => (
              <g key={direction} className={direction} clipPath={`url(#${plotId}-${direction})`}>
                <polygon points={`${x(0)},${basis} ${points} ${x(last)},${basis}`} fill="currentColor" opacity=".14" />
                <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" />
              </g>
            ))}
            <path d={`M0 ${basis}H${size.width}`} className="chart-basis" />
            {pushPath && (
              <path d={pushPath} fill="none" stroke="#D4AE62" strokeWidth="2" strokeDasharray="4 3" opacity="0.9" />
            )}
            {guardY !== null && (
              <path d={`M0 ${guardY}H${size.width}`} fill="none" stroke="#A8B86A" strokeWidth="1.8" strokeDasharray="4 3" opacity="0.9" />
            )}
            {costY !== null && (
              <g className="chart-cost">
                <path d={`M0 ${costY}H${size.width}`} />
                <text x="4" y={Math.max(12, costY - 4)}>成本 {money(cost!)}</text>
              </g>
            )}
            <rect x={x(last) - 2} y={y(q.price) - 2} width="4" height="4" fill="currentColor" />
          </svg>
        </div>
        <div className="axis-rail">
          <span className="last-price" style={{ top: `clamp(.5rem, ${(100 * y(q.price) / size.height).toFixed(2)}%, calc(100% - .5rem))` }}>{money(q.price)}</span>
        </div>
      </div>
      <footer>{labels.map(label => <span key={label}>{label}</span>)}</footer>
    </div>
  )
}
