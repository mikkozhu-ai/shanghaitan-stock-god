import { useState } from 'react'
import { categories, type Category } from '../content/assets'
import { SIDE_HUSTLES, type SideHustleId } from '../content/career'
import { sideHustlePay } from '../sim/billing'
import { dateAt } from '../sim/macro'
import type { AssetPerformance, Game, MacroReport, MonthlyBattleReport, MonthlyStatement } from '../sim/model'
import { statKeys } from '../content/places'
import { statNames } from './Visuals'
import { percent, yuan, tone } from './format'
import { Dialog } from './Dialog'

const income = { allowance: '家里给的生活费', salary: '薪资', dividend: '股票股息', coupon: '固收票息', rent: '房租收入', trading: '交易盈亏', incidental: '额外收入' }
const expenses = { living: '生活费', housing: '房租', mortgage: '月供', interest: '融资融券息及补偿', services: '消费', equipment: '装备', fees: '手续费', poker: '商K与牌局' }
const directions = { long: '多', short: '空', home: '房产' }

function Lines<T extends string>({ names, values }: { names: Record<T, string>; values: Record<T, number> }) {
  return <dl>{(Object.keys(names) as T[]).filter(k => k !== 'allowance' || values[k]).map(k =>
    <div key={k}><dt>{names[k]}</dt><dd>{yuan(values[k])}</dd></div>)}</dl>
}
function Metric({ label, value, pct = false }: { label: string; value: number; pct?: boolean }) {
  return <div><small>{label}</small><b className={tone(value)}>{pct ? percent(value) : yuan(value)}</b></div>
}
function MacroReportView({ report }: { report: MacroReport }) {
  return (
    <section className="report-panel macro-report px-inset" aria-label="宏观月报">
      <h3>{report.year} 年 {report.month} 月 · 宏观月报</h3>
      <dl className="macro-report-dl">
        <div>
          <dt>上月所处周期</dt>
          <dd><strong>{report.regimeName}</strong></dd>
        </div>
        <div>
          <dt>特征</dt>
          <dd>{report.feature}</dd>
        </div>
        <div>
          <dt>上月各大类表现</dt>
          <dd className="macro-cat-row">
            {(Object.keys(categories) as Category[]).map(cat => {
              const v = report.categoryReturns[cat] ?? 0
              return (
                <span key={cat} className="macro-cat-chip">
                  <small>{categories[cat]}</small>
                  <b className={tone(v)}>{percent(v)}</b>
                </span>
              )
            })}
          </dd>
        </div>
        <div>
          <dt>本局已经历的周期</dt>
          <dd className="macro-timeline">
            {report.history.map((h, i) => (
              <span key={i}>
                {i > 0 && <em aria-hidden="true"> → </em>}
                {h.regimeName}（{h.ongoing ? '进行中' : `${h.months} 个月`}）
              </span>
            ))}
          </dd>
        </div>
      </dl>
    </section>
  )
}
function BattleReportBar({ report }: { report: MonthlyBattleReport }) {
  const excessSign = report.excessOverCnPct >= 0 ? '跑赢内股 +' : '跑输内股 '
  return (
    <section className="battle-report px-inset" aria-label="月度战报">
      <div><small>工资收入</small><b>{yuan(Math.round(report.salaryIncome))}</b></div>
      <div><small>本月投资收益</small><b className={tone(report.investmentProfit)}>{yuan(Math.round(report.investmentProfit))}</b></div>
      <div><small>对比内股大盘</small><b className={tone(report.excessOverCnPct)}>{excessSign}{Math.abs(report.excessOverCnPct).toFixed(1)}%</b></div>
      <div><small>平仓胜率</small><b>{report.winRatePct !== null ? `${report.winRatePct}% (${report.winCount}/${report.tradeCount})` : '本月无平仓'}</b></div>
      {report.bestTrade && (
        <div><small>本月最佳</small><b className={tone(report.bestTrade.pnl)}>{report.bestTrade.assetName} {yuan(Math.round(report.bestTrade.pnl))}</b></div>
      )}
      {report.worstTrade && report.worstTrade !== report.bestTrade && (
        <div><small>本月最惨</small><b className={tone(report.worstTrade.pnl)}>{report.worstTrade.assetName} {yuan(Math.round(report.worstTrade.pnl))}</b></div>
      )}
    </section>
  )
}
function Performance({ data, period }: { data?: AssetPerformance; period: string }) {
  return <section className="report-panel"><h3>资产表现结算 {data?.partialHistory &&
    <small>旧档续算 · 分类仅含已记录数据</small>}</h3>
    {data ? <>
      <div className="report-kpis">
        <Metric label="已实现盈亏 · 落袋" value={data.totalRealizedPnl} />
        <Metric label="持仓浮动盈亏 · 账面" value={data.totalUnrealizedPnl} />
      </div>
      <table className="report-market"><thead><tr><th scope="col">资产大类</th><th scope="col">{period}回报</th>
        <th scope="col">已实现盈亏</th><th scope="col">持仓浮盈亏</th></tr></thead>
        <tbody>{data.categories.map(row => <tr key={row.category}>
          <th scope="row">{row.label}{row.held && <span className="held-mark" title="期末持仓或期内参与交易、分配">持有</span>}</th>
          <td className={tone(row.marketReturnPct)}>{percent(row.marketReturnPct)}</td>
          <td className={tone(row.realizedPnl)}>{yuan(row.realizedPnl)}</td>
          <td className={tone(row.unrealizedPnl)}>{yuan(row.unrealizedPnl)}</td>
        </tr>)}</tbody>
      </table>
      <h4>{period === '全年' ? '年末' : '月末'}持仓 <small>{data.holdings.length} 项</small></h4>
      {data.holdings.length ? <ul className="report-holdings">{data.holdings.slice(0, 4).map(h =>
        <li key={h.id}><span>{h.name}</span><small>{directions[h.side]}</small>
          <b className={tone(h.unrealizedPnl)}>{percent(h.unrealizedPnlPct)}</b></li>)}</ul> : <small>期末空仓</small>}
    </> : <p>此历史账单未记录资产表现明细。</p>}
  </section>
}
export function Statement({ bill }: { bill: MonthlyStatement }) {
  const [monthly, setMonthly] = useState(false)
  const [view, setView] = useState<'finance' | 'macro'>('finance')
  const annual = monthly ? undefined : bill.annual
  const summary = annual ?? bill, period = annual ? '全年' : '本月'
  const changes = Object.entries(bill.reputationChanges ?? {}).filter(([, delta]) => delta !== 0)
  const delta = changes.reduce((sum, [,n]) => sum + n, 0)
  const signed = (n: number) => n.toLocaleString('zh-CN', { signDisplay: 'always' })
  return <div className="statement">
    <div className="report-top-tabs">
      {bill.macroReport && (
        <div className="report-period" role="tablist" aria-label="账单页签">
          <button role="tab" aria-selected={view === 'finance'} onClick={() => setView('finance')}>财务结算</button>
          <button role="tab" aria-selected={view === 'macro'} onClick={() => setView('macro')}>宏观月报</button>
        </div>
      )}
      {view === 'finance' && bill.annual && <div className="report-period" role="group" aria-label="结算周期">
        <button aria-pressed={!!annual} onClick={() => setMonthly(false)}>{bill.annual.year} 全年总结</button>
        <button aria-pressed={monthly} onClick={() => setMonthly(true)}>12 月明细</button>
        {annual && <small>覆盖 {annual.monthsCovered} 个月</small>}
      </div>}
    </div>
    {view === 'macro' && bill.macroReport ? (
      <MacroReportView report={bill.macroReport} />
    ) : (
      <>
        {/* 结论先行：这个月到底是赚是亏，放在所有明细之前 */}
        <section className="statement-hero" aria-label={period + '结论'}>
          <div className="statement-hero-main">
            <small>净资产变动</small>
            <b className={tone(summary.netWorthChange)}>{summary.netWorthChange >= 0 ? '+' : '−'}{yuan(Math.abs(summary.netWorthChange))}</b>
          </div>
          <Metric label={period + '净现金流'} value={summary.netCashFlow} />
          {annual && <Metric label="年度收益率" value={annual.annualReturnPct} pct />}
        </section>
        {!annual && bill.battleReport && <BattleReportBar report={bill.battleReport} />}
        {!annual && (bill.circleTitle || bill.overdraftInterest || bill.forcedLiquidation) && (
          <div className="statement-status-bar px-inset">
            {bill.circleTitle && <span>当前圈层：<b>{bill.circleTitle}</b></span>}
            {delta !== 0 && <span>
              声望 {signed(delta)}（{changes.map(([why,n]) => why + signed(n)).join(' · ')}）
            </span>}
            {bill.overdraftInterest ? <span className="down">信用透支息：{yuan(bill.overdraftInterest)}（负债期间高阶场合受限）</span> : null}
            {bill.forcedLiquidation ? <span className="down">连续透支自动变现填坑：{yuan(bill.forcedLiquidation)}</span> : null}
          </div>
        )}
        <div className="report-columns">
        <Performance data={summary.assetPerformance} period={period} />
        <section className="report-panel"><h3>个人收支明细</h3>
          <div className="report-flows">
            <section><h4>个人收入流</h4><Lines names={income} values={summary.income} /></section>
            <section><h4>个人支出流</h4><Lines names={expenses} values={summary.expenses} /></section>
          </div>
          {!annual && bill.lifeReasons?.length ? <p>本月生涯收支 · {bill.lifeReasons.join('、')}</p> : null}
          <h4>五维成长</h4><dl className="report-growth">{statKeys.map(k =>
            <div key={k}><dt>{statNames[k]}</dt><dd>{summary.statGrowth[k] >= 0 ? '+' : ''}{summary.statGrowth[k]}</dd></div>)}</dl>
        </section>
      </div>
      </>
    )}
  </div>
}
export function statementTitle(bill: MonthlyStatement) {
  const d = dateAt(bill.month * 4)
  return bill.annual ? d.year + ' 年度综合结算' : d.year + '年' + d.month + '月 · 月度结算单'
}
export function MonthlyDialog({
  bill,
  g,
  onSideHustle,
  confirm,
}: {
  bill: MonthlyStatement
  g?: Game
  onSideHustle?: (id: SideHustleId) => void
  confirm: () => void
}) {
  const showHustle = Boolean(g && onSideHustle && (g.cash < 20_000 || bill.netCashFlow < 0))
  const doneThisMonth = g?.sideHustleMonth === bill.month
  return (
    <Dialog title={statementTitle(bill)}>
      <Statement key={bill.month} bill={bill} />
      {showHustle && g && onSideHustle && (
        <section className="side-hustle-strip px-inset" aria-label="沪上应急兼职">
          <div className="side-hustle-head">
            <strong>{g.cash < 0 ? '现金透支 · 沪上应急打工（回正现金解除场合限制）' : '现金流吃紧 · 可选一次应急兼职补现金'}</strong>
            <small>{doneThisMonth ? '✓ 本月已完成兼职' : `当前现金 ${yuan(g.cash)} · 精力 ${g.energy}⚡`}</small>
          </div>
          <div className="side-hustle-grid">
            {SIDE_HUSTLES.map(h => {
              const pay = sideHustlePay(g, h.id)
              const disabled = doneThisMonth || (h.energyCost > 0 && g.energy < h.energyCost)
              return (
                <button
                  key={h.id}
                  type="button"
                  className="px-raised side-hustle-btn"
                  disabled={disabled}
                  onClick={() => onSideHustle(h.id)}
                  title={h.desc}
                >
                  <div>
                    <b>{h.title}</b>
                    <span className="up">+{yuan(pay)}</span>
                  </div>
                  <small>{h.costText}</small>
                </button>
              )
            })}
          </div>
        </section>
      )}
      <button className="gold confirm" onClick={confirm}>确认账单 · {dateAt(bill.month * 4).month === 12 ? '进入下年' : '进入下月'}</button>
    </Dialog>
  )
}
