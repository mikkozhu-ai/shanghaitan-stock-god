import { useState } from 'react'
import { circles } from '../content/growth'
import { npcById, type PassiveEffect } from '../content/roster'
import { passiveValues, socialRules } from '../content/social'
import { passiveStrength, type Game } from '../sim/model'
import { crewCost, favorCap, profitHint } from '../sim/relationships'
import { faceBoxImgStyle } from './format'
import type { Send } from './Workspace'

const groups = {
  交易成本: ['stockFees','foreignDesk','consumerDesk','cryptoDesk','artDesk','auction','cardPrice','bondFee','developer','familyCredit','shortDesk','commodityMargin'],
  情报: ['macroWatch','fabWatch','shippingWatch','chipWatch','cloudWatch','portWatch','auctionWatch','riskIcons'],
  现金流: ['deposit','exhibit','cloCoupon','underwriter','budget','rentCut','landlord','techDesk','medicalCover','legalCover'],
  其他: ['capitalTable','restBonus','coffeeBreak','freeRide','press','swapFee'],
}
export function activeDescription(g: Game, id: string) {
  const n = npcById[id], p = n.passiveEffect as PassiveEffect
  const s = passiveStrength(g,p)
  const pct = (v: number) => Number((100*v*s).toFixed(2)) + '%'
  if (!s) return '未入班底'
  if (p === 'riskIcons' || p === 'bondFee') return n.passiveDesc
  if (p === 'rentCut') return '月租减 ' + Math.round(passiveValues.rentCut*s) + ' 元'
  if (p === 'developer') return '首付降低 ' + Number((100*passiveValues.developer*s).toFixed(2)) + ' 个百分点'
  if (p === 'shortDesk') return '融券息减 ' + pct(passiveValues.shortDesk) + '，做空盈利增 ' + pct(passiveValues.shortProfit)
  if (p === 'foreignDesk') return '外股费用减 ' + pct(passiveValues.foreignDesk) + '，财报季预览概率 ' + pct(1)
  if (p === 'auction') return '画作卡牌佣金减 ' + pct(passiveValues.auction) + '，拍卖升幅增 ' + pct(passiveValues.auctionRise)
  if (p === 'exhibit') return '每月借展收入为卡牌市值的 ' + pct(passiveValues.exhibit)
  if (p === 'cryptoDesk') return '比特币手续费减 ' + pct(passiveValues.cryptoDesk)
  if (p === 'freeRide') return '外滩、陆家嘴问情报免精力概率 ' + pct(passiveValues.freeRide)
  if (p === 'capitalTable') return '结算品质升档概率 ' + pct(passiveValues.capitalTable)
  if (p.endsWith('Watch') || p === 'restBonus' || p === 'coffeeBreak') return n.passiveDesc + ' · 触发概率 ' + pct(passiveValues[p])
  return n.passiveDesc.replace(/(\d+(?:\.\d+)?)%/g, (_,v: string) => pct(Number(v)/100))
}
export function CrewBonuses({g}: {g: Game}) {
  return <details className="crew-bonuses" open={typeof window !== 'undefined' && window.innerHeight > 520}><summary>当前生效的加成</summary>
    {Object.entries(groups).map(([label,keys]) => {
      const ids = g.crew.filter(id => keys.includes(npcById[id].passiveEffect))
      return ids.length > 0 && <section key={label}><b>{label}</b>{ids.map(id => <p key={id}>{npcById[id].name} · {activeDescription(g,id)}</p>)}</section>
    })}
  </details>
}
export function CrewSeats({g,send}: {g: Game; send: Send}) {
  const [edit,setEdit] = useState<{slot: number; draft: string[]} | null>(null)
  const seats = circles[g.circle].seats
  const draft = edit?.draft ?? g.crew
  const cost = crewCost(g,draft)
  return <section className="crew-panel" aria-label="班底席位">
    <header>班底 · 本月免费调整：{g.crewEditMonth === Math.floor(g.week / 4) ? '已用' : '可用'}</header>
    <div className="crew-seats">{Array.from({length:circles.at(-1)!.seats},(_,i) => {
      const id = draft[i], n = npcById[id], locked = i >= seats
      return <button type="button" className={locked ? 'px-inset' : 'px-raised'} key={i} disabled={locked}
        aria-label={'班底席位 ' + (i+1)} onClick={() => setEdit({slot:i,draft:[...draft]})}>
        {n ? <><span className="crew-member"><i><img src={n.portrait} style={faceBoxImgStyle(n.faceBox)} alt=""/></i>
          <b>{n.name}</b></span><small>{socialRules.levels[g.contacts[id]-1]} · {g.favor[id]}/{favorCap(g)} 人情</small>
          <small className="crew-passive">{n.passiveDesc}（现在 {Math.round(passiveStrength(g,n.passiveEffect as PassiveEffect)*100)}%）</small></> :
          locked ? '🔒 ' + circles.find(c => c.seats > i)!.title : '放一位进来'}
      </button>
    })}</div>
    {edit && <div className="crew-editor px-inset">{draft[edit.slot] && <><p>{activeDescription(g,draft[edit.slot])}</p>
      {g.contacts[draft[edit.slot]] >= 3 && <p>{profitHint(g,draft[edit.slot])}</p>}</>}<select aria-label="选择班底成员" value={draft[edit.slot] ?? ''} onChange={e => {
      const ids = [...draft]; ids[edit.slot] = e.target.value
      setEdit({...edit,draft:ids.filter(Boolean)})
    }}><option value="">空席</option>{Object.keys(g.contacts).filter(id => !draft.includes(id) || draft[edit.slot] === id)
      .map(id => <option key={id} value={id}>{npcById[id].name}</option>)}</select>
      <p>{cost.reason || (cost.energy ? cost.energy + ' 精力 · ' + cost.charged.map(id => npcById[id].name).join('、') + '各 1 人情' : '免费调整')}</p>
      <button className="px-raised" disabled={!!cost.reason} onClick={() => { send({type:'SET_CREW',ids:draft}); setEdit(null) }}>确认整组</button>
      <button className="px-raised" onClick={() => setEdit(null)}>取消</button></div>}
  </section>
}
