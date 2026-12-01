import { useState } from 'react'
import { equity } from '../engine/trading'
import type { Game, OriginId } from '../types/game'
import { Icon, money } from './ui'

const portraits = ['avatar_heir.jpg','avatar_coder.jpg','avatar_broker.jpg','avatar_host.jpg','avatar_female_pro.jpg','avatar_female_collector.jpg']
const origins: {id: OriginId; title: string; cash: number; flow: string; info: string}[] = [
  {id:'heir',title:'本地二代',cash:800000,flow:'无底薪 · 月消费 ¥18,000',info:'静安老洋房免租；房产、国债与藏品消息'},
  {id:'coder',title:'张江码农',cash:150000,flow:'月薪 ¥26,000 − 房租 ¥9,000',info:'科技、算力、数字币；稳定现金流'},
  {id:'broker',title:'券商牛马',cash:120000,flow:'月薪 ¥18,000 − 房租 ¥8,000',info:'股票佣金 5 折、融资利率优待、年终奖'},
  {id:'host',title:'KTV男模',cash:80000,flow:'浮动公关收入 ¥8,000–32,000',info:'冷门消息；每局可换牌 2 次'},
]
export function StartScreen({ game, onContinue, onStart, onArchive }: {game: Game|null; onContinue:()=>void; onStart:(profile:{playerName:string;age:number;origin:OriginId;avatar:string})=>void; onArchive:()=>void}) {
  const [name,setName]=useState('陈默'),[age,setAge]=useState(24),[origin,setOrigin]=useState<OriginId>('coder'),[avatar,setAvatar]=useState(portraits[1])
  return <main className="start-screen">
    <section className="poster"><img className="poster-art pixel-art" src="./art/scene_lujiazui_night.jpg" alt="陆家嘴与外滩雨夜像素场景"/><div className="poster-frame" aria-hidden="true"/><p className="poster-location">上海 · 浦东</p><p className="poster-years">2008–2025</p><h1>上海滩股神</h1><p className="poster-subtitle">陆家嘴风云 · 严肃海派像素版</p><p className="poster-note">206 个月，824 周，一场架空周期中的人生投资。</p></section>
    <div className="start-actions"><section className="creation panel"><h2>2008 · 沪上入场档案</h2>
      <div className="creation-fields"><label>称呼<input maxLength={10} value={name} onChange={e=>setName(e.target.value)}/></label><label>年龄<input type="number" min={18} max={45} value={age} onChange={e=>setAge(Math.max(18,Math.min(45,Number(e.target.value)||18)))}/></label></div>
      <div className="avatar-grid">{portraits.map(src=><button className={avatar===src?'selected':''} key={src} onClick={()=>setAvatar(src)}><img className="pixel-art" src={`./art/${src}`} alt={src.replace('avatar_','').replace('.jpg','')}/></button>)}</div>
      <div className="origin-grid">{origins.map(item=><button className={`origin-card ${origin===item.id?'selected':''}`} key={item.id} onClick={()=>setOrigin(item.id)}><b>{item.title}</b><span>现金 ¥{item.cash.toLocaleString()}</span><span>{item.flow}</span><small>{item.info}</small></button>)}</div>
      {origin==='heir'&&<p className="creation-note">另持静安老洋房一套，自住免租。</p>}
    </section>
    {game&&<button className="gold start-button" onClick={onContinue}><span>{game.result?'查阅上一局战报':`继续第 ${game.week} 周`}<small>净资产 {money(equity(game))}</small></span><Icon name="right"/></button>}
    <button className={`${game?'outline':'gold'} start-button`} onClick={()=>onStart({playerName:name.trim().slice(0,10)||'陈默',age,origin,avatar})}>开启 2008 新局 <Icon name="right"/></button>
    <button className="text-button archive-link" onClick={onArchive}><Icon name="archive" size={17}/> 结局与战绩</button></div>
  </main>
}
