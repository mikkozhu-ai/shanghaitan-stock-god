import { LifeHistory } from './LifeHistory'
import { avatarFaceBox, origins } from '../content/origins'
import type { Game } from '../sim/model'
import { calendarAt } from '../sim/calendar'
import { netWorth } from '../sim/trading'
import { cumulativeInvestmentProfit, cumulativeSalaryIncome, titleFor } from '../sim/state'
import { yuan, avatarPath, faceBoxImgStyle, percent, tone } from './format'

export function Ending({ g, home, onContinue }: { g: Game; home: () => void; onContinue?: () => void }) {
  const worth = netWorth(g)
  const salaryTotal = cumulativeSalaryIncome(g)
  const investProfit = cumulativeInvestmentProfit(g)
  const title = titleFor(g)
  const isRichest = title === '沪上首富'
  const rows: { label: string; value: string; cls?: string }[] = [
    { label: '开盘身价', value: yuan(g.startingWorth) },
    { label: '收官净资产', value: yuan(worth) },
    { label: '累计工资收入', value: yuan(Math.round(salaryTotal)) },
    { label: '累计投资收益', value: `${investProfit >= 0 ? '+' : '−'}${yuan(Math.round(Math.abs(investProfit)))}`, cls: tone(investProfit) },
    { label: '总资产回报', value: percent((worth / g.startingWorth - 1) * 100), cls: tone(worth - g.startingWorth) },
    { label: '累计固收票息', value: yuan(Math.round(g.bills.reduce((s, b) => s + b.coupon, 0))) },
  ]
  return (
    <main className="ending">
      <section className={'edition' + (isRichest ? ' is-richest' : '')}>
        <div className="edition-date"><time>{calendarAt(g.week, g.tick, g.closed)}</time></div>
        {isRichest && <p className="richest-banner">【沪上首富 · 亿元传奇特刊】</p>}
        <h1>上海滩股神</h1>
        <div className="edition-lead">
          <span className="face"><img src={avatarPath(g.person.avatar)} alt="" style={faceBoxImgStyle(avatarFaceBox[g.person.avatar])} /></span>
          <div>
            <small>本期人物 · {g.person.name}</small>
            <h2>{title}</h2>
            <p>{origins[g.person.origin].name}出身，累计结算 {g.bills.length} 个月，{g.person.age} 岁{g.endless ? '无尽推进中' : '收官'}。</p>
          </div>
        </div>
        <dl>
          {rows.map(r => (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd className={r.cls}>{r.value}</dd>
            </div>
          ))}
        </dl>
        <LifeHistory g={g} ending />
        <div className="ending-actions">
          {onContinue && (
            <button type="button" className="px-raised entry-cta" onClick={onContinue}>
              继续无限推进（无尽模式）
            </button>
          )}
          <button type="button" className="gold" onClick={home}>返回开屏</button>
        </div>
      </section>
    </main>
  )
}
