import { BARS_PER_DAY } from '../sim/calendar'
import type { Quote } from '../sim/model'
import { money, change, tone } from './format'

export function SparklineSvg({ q, bars }: { q: Quote; bars: number }) {
  const values = bars ? [q.open, ...q.history.slice(-bars)] : [q.price]
  const span = Math.max(q.open * .001, ...values.map(v => Math.abs(v-q.open))) * 1.12
  const x = (i: number) => 8 + 282*i/BARS_PER_DAY
  const y = (price: number) => 56 - (price-q.open)/span*40
  const points = values.map((p,i) => x(i) + ',' + y(p)).join(' ')
  const last = values.length-1
  return <div className="plot"><header><span>分时走势</span><small>昨收 {money(q.open)}</small></header>
    <svg viewBox="0 0 300 112" preserveAspectRatio="none" role="img" aria-label="当日分时走势，虚线为昨收价" className={tone(change(q))}>
      {[16,36,76,96].map(h => <path key={h} d={'M8 '+h+'H290'} className="chart-grid"/>)}
      {[0,4,8,12,16].map(i => <path key={i} d={'M'+x(i)+' 8v96'} className="chart-grid"/>)}
      <path d="M8 56H290" className="chart-basis"/><polygon points={'8,106 '+points+' '+x(last)+',106'} fill="currentColor" opacity=".12"/>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
      <rect x={x(last)-2} y={y(values[last])-2} width="4" height="4" fill="currentColor"/>
    </svg><footer><span>09:30</span><span>13:00</span><span>15:00</span></footer></div>
}
