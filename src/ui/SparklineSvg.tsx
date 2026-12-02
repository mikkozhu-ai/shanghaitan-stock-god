import { useId } from 'react'
import { BARS_PER_DAY } from '../sim/calendar'
import type { Quote } from '../sim/model'
import { money, change, tone } from './format'

type SeriesProps = { q: Quote; bars: number; mini?: boolean }

export function PriceTrace({ q, bars, mini = false }: SeriesProps) {
  const fill = useId()
  const values = bars ? [q.open, ...q.history.slice(-bars)] : [q.price]
  const span = Math.max(q.open * .001, ...values.map(v => Math.abs(v - q.open))) * 1.1
  const height = mini ? 18 : 112
  const x = (i: number) => 3 + 294 * i / BARS_PER_DAY
  const y = (price: number) => height / 2 - (price - q.open) / span * (height / 2 - 2)
  const points = values.map((p, i) => x(i) + ',' + y(p)).join(' ')
  const last = values.length - 1
  // Round, non-scaling strokes keep the live marker circular at any aspect ratio.
  const marker = 'M' + x(last) + ' ' + y(values[last]) + 'h.01'
  return <svg viewBox={'0 0 300 ' + height} preserveAspectRatio="none"
    className={(mini ? 'mini-trace ' : 'desk-trace ') + tone(change(q))}
    role={mini ? undefined : 'img'} aria-hidden={mini || undefined}
    aria-label={mini ? undefined : '当日分时走势，虚线为昨收价'}>
    <defs><linearGradient id={fill} x2="0" y2="1" gradientUnits="objectBoundingBox">
      <stop stopColor="currentColor" stopOpacity=".34"/><stop offset="1" stopColor="currentColor" stopOpacity=".025"/>
    </linearGradient></defs>
    {!mini && <g className="chart-grid">{[18,37,75,94].map(h => <path key={h} d={'M3 '+h+'H297'}/>)}
      {[0,4,8,12,16].map(i => <path key={i} d={'M'+x(i)+' 2v108'}/>)}</g>}
    <path d={'M3 '+height/2+'H297'} className="chart-basis"/>
    <polygon points={'3,'+height+' '+points+' '+x(last)+','+height} fill={'url(#'+fill+')'}/>
    <polyline points={points} fill="none" stroke="currentColor" strokeWidth={mini ? 1.35 : 2}
      vectorEffect="non-scaling-stroke" strokeLinejoin="round"/>
    <g stroke="currentColor" strokeLinecap="round"><path d={marker} opacity=".2" strokeWidth={mini ? 5 : 10} vectorEffect="non-scaling-stroke"/>
      <path d={marker} strokeWidth={mini ? 2 : 4} vectorEffect="non-scaling-stroke"/></g>
  </svg>
}

export function SparklineSvg({ q, bars }: SeriesProps) {
  return <div className="plot"><header><span>分时走势</span><small>昨收 {money(q.open)}</small></header>
    <PriceTrace q={q} bars={bars}/>
    <footer><time>09:30</time><time>13:00</time><time>15:00</time></footer></div>
}
