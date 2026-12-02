import { dateAt } from '../sim/macro'
import type { MonthlyStatement } from '../sim/model'
import { statKeys } from '../content/places'
import { statNames } from './Visuals'
import { yuan, tone } from './format'
import { Dialog } from './Dialog'

const income = {salary:'薪资',coupon:'固收息',rent:'房租收入',trading:'交易盈亏',incidental:'额外收入'}
const expenses = {living:'生活费',housing:'房租',mortgage:'月供',interest:'融资融券息',services:'消费',equipment:'装备',fees:'手续费',poker:'牌局'}
function Lines<T extends string>({ names, values }: { names:Record<T,string>; values:Record<T,number> }) {
  return <dl className="ledger">{(Object.keys(names) as T[]).map(k => <div key={k}><dt>{names[k]}</dt><dd>{yuan(values[k])}</dd></div>)}</dl>
}
export function Statement({ bill:b }: { bill:MonthlyStatement }) {
  return <div className="statement"><div className="flows"><section><h3>本月收入流</h3><Lines names={income} values={b.income}/></section>
    <section><h3>本月支出流</h3><Lines names={expenses} values={b.expenses}/></section></div>
    <div className="totals total"><div><small>本月净现金流</small><b className={tone(b.netCashFlow)}>{yuan(b.netCashFlow)}</b></div>
    <div><small>净资产变动</small><b className={tone(b.netWorthChange)}>{yuan(b.netWorthChange)}</b></div></div>
    <p className="growth">五维成长　{statKeys.map(k => <span key={k}>{statNames[k]} +{b.statGrowth[k]} </span>)}</p></div>
}
export function MonthlyDialog({ bill, confirm }: {bill:MonthlyStatement; confirm:()=>void}) {
  const d=dateAt(bill.month*4)
  return <Dialog title={d.year+'年'+d.month+'月 · 月度收支结算单'}><Statement bill={bill}/><button className="gold confirm" onClick={confirm}>确认账单 · 进入下月</button></Dialog>
}
