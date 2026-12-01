
import { useState } from 'react'
import { assets, categories } from '../data/assets'
import { borrowingLimit, equity, holdingValue, interestRate, marketValue, ruleFor } from '../engine/trading'
import type { AssetId, Game } from '../types/game'
import { SparklineSvg } from './SparklineSvg'
import { Field, money, signed, tone, type Dispatch } from './ui'
import { properties as homeSpecs } from '../data/properties'

export function PortfolioTab({ game, dispatch }: { game: Game; dispatch: Dispatch }) {
  const [amount, setAmount] = useState('')
  const [side, setSide] = useState<'borrow' | 'repay'>('borrow')
  const holdings = assets.filter(asset => game.positions[asset.id])
  const gross = game.cash + marketValue(game) + (game.properties??[]).reduce((s,item)=>s+item.value,0)
  const weights = [{ id: 'cash', label: '现金', color: '#777c6b', value: game.cash }, ...categories.map(category => ({
    ...category, value: category.id === 'property' ? (game.properties??[]).reduce((sum,item)=>sum+item.value,0) : assets.reduce((sum, asset) => sum + (asset.category === category.id ? holdingValue(game, asset.id) : 0), 0),
  }))]
  const limit = side === 'borrow' ? borrowingLimit(game) : Math.min(game.cash, game.debt)
  const order = Number(amount)
  const net = equity(game)

  function sell(id: AssetId) {
    const holding = game.positions[id]
    if (holding) dispatch({ type: 'trade', assetId: id, side: 'sell', lots: holding.units / ruleFor(id).units })
  }

  return <section aria-labelledby="portfolio-title">
    <header className="page-heading"><div><h2 id="portfolio-title">持仓总览</h2><p>资产配置与净值</p></div><span className="page-count">{holdings.length} 个标的</span></header>
    <div className="panel allocation">
      <div className="panel-heading"><h3>总资产结构</h3><b>{money(gross)}</b></div>
      <div className="allocation-bar" aria-hidden="true">{weights.filter(item => item.value > 0).map(item =>
        <span key={item.id} style={{ flexGrow: item.value, background: item.color }} />)}</div>
      <dl className="allocation-legend">{weights.map(item => <div key={item.id}>
        <dt><i style={{ background: item.color }} />{item.label}</dt><dd>{(gross ? item.value / gross * 100 : 0).toFixed(1)}%</dd>
      </div>)}</dl>
      <div className="coupon-line"><span>累计国债票息</span><b className="up">{money(game.coupons)}</b></div>
    </div>
    <div className="panel equity-panel">
      <div className="panel-heading"><h3>周度净资产</h3><b>{money(net)}</b></div>
      <SparklineSvg detailed data={game.equityHistory} color={`var(--${tone(net - game.equityHistory[0])})`} label="周度净资产走势"
        range={['开局', `第 ${game.reports.length} 周`]} />
    </div>
    <h3 className="section-title">持仓明细</h3>
    {holdings.length === 0 && <p className="empty">当前没有持仓。</p>}
    <div className="hold-list">{holdings.map(asset => {
      const held = game.positions[asset.id]!
      const value = holdingValue(game, asset.id)
      const gain = value - held.basis
      return <article className="panel hold-row" key={asset.id}>
        <div><strong>{asset.name}</strong><small>{held.units} {ruleFor(asset.id).unit} · 成本 {money(held.basis / held.units)}</small></div>
        <div><b>{money(value)}</b><small className={tone(gain)}>{signed(gain)}</small></div>
        <button className="outline compact" onClick={() => sell(asset.id)} aria-label={`平仓 ${asset.name}`}>平仓</button>
      </article>
    })}</div>
    {(game.properties??[]).length>0&&<><h3 className="section-title">上海房产</h3>{game.properties!.map(home=>{const spec=homeSpecs.find(item=>item.id===home.id)!;return <article className="panel hold-row" key={home.id}><div><strong>{spec.name}</strong><small>月租 ¥{spec.rent.toLocaleString()} · 月供 ¥{spec.payment.toLocaleString()}</small></div><div><b>{money(home.value)}</b><small>待还房贷 {money(home.loan)}</small></div><button className="outline compact" onClick={()=>dispatch({type:'SELL_PROPERTY',property:home.id})}>卖出结清</button></article>})}</>}
    <h3 className="section-title">每月固定收支账本</h3>
    <div className="panel ledger"><div><span>薪资 / 公关收入</span><b>{game.origin==='coder'?'¥26,000':game.origin==='broker'?'¥18,000':game.origin==='host'?'¥8,000–32,000':'¥0'}</b></div><div><span>国债月息</span><b>按持仓计息</b></div><div><span>房租收入</span><b>¥{(game.properties??[]).reduce((s,item)=>s+(homeSpecs.find(p=>p.id===item.id)?.rent??0),0).toLocaleString()}</b></div><div><span>生活费 / 房租</span><b className="down">− ¥{Math.max(0,(game.origin==='heir'?18000:game.origin==='coder'?9000:game.origin==='broker'?8000:9500)-((game.properties??[]).length&&game.origin!=='heir'?4500:0)).toLocaleString()}</b></div><div><span>房贷月供</span><b className="down">− ¥{(game.properties??[]).reduce((s,item)=>s+(item.loan>0?Math.min(item.loan,homeSpecs.find(p=>p.id===item.id)?.payment??0):0),0).toLocaleString()}</b></div></div>
    <section className="panel financing">
      <div className="panel-heading"><h3>陆家嘴融资配资</h3><b>月息 {(interestRate(game) * 100).toFixed(1)}%</b></div>
      <div className="loan-balances"><span>待还 <b>{money(game.debt)}</b></span><span>可借 <b>{money(borrowingLimit(game))}</b></span></div>
      <div className="category-tabs trade-side" role="group" aria-label="融资操作">
        <button aria-pressed={side === 'borrow'} onClick={() => setSide('borrow')}>借入</button>
        <button aria-pressed={side === 'repay'} onClick={() => setSide('repay')}>归还</button>
      </div>
      <div className="financing-order">
        <Field label="金额（元）" value={amount} onChange={setAmount} max={limit} currency />
        <button className="outline compact" disabled={!limit} onClick={() => setAmount(String(limit))}>全额</button>
        <button className="gold compact" disabled={!Number.isFinite(order) || order < .01 || order > limit} onClick={() => {
          dispatch({ type: side, amount: order }); setAmount('')
        }}>确认{side === 'borrow' ? '借入' : '归还'}</button>
      </div>
    </section>
  </section>
}
