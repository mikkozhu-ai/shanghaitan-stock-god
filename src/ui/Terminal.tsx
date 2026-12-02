import { netWorth } from '../sim/trading'
import { yuan } from './format'
import { Holdings } from './Holdings'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { assets } from '../content/assets'
import { npcById } from '../content/roster'
import type { Game } from '../sim/model'
import { playBgm, muteBgm, hasBgm } from '../audio/bgm'
import { BottomLordDock, LeftTradingDesk, RightMarketGrid, TopBar, type Panel, type Send } from './Workspace'
import { Dialog } from './Dialog'
import { PokerTable } from './Files'
import { Mailbox } from './Mailbox'
import { Actions, Stroll, RevealNpc } from './SocialPanels'
import { MonthlyDialog } from './Statement'
import { Profile } from './Profile'
import { CardDialog, ReplaceDialog } from './CardDialogs'
import { CardFace } from './Visuals'

export function Terminal({ g, send, home, crt, toggleCrt, portrait=false }: {g:Game;send:Send;home:()=>void;crt:boolean;toggleCrt:()=>void;portrait?:boolean}) {
  const [asset,select]=useState(assets[0]), [speed,setSpeed]=useState(1),[paused,pause]=useState(false)
  const [panel,open]=useState<Panel>(''),[slot,setSlot]=useState<number|null>(null)
  const [music,setMusic]=useState(false),[audioHint,setAudioHint]=useState('')
  const [visible,setVisible]=useState(()=>typeof document==='undefined'||!document.hidden)
  const [reveal,setReveal]=useState(''),previous=useRef(g.contacts)
  const [toast,setToast]=useState('')
  useEffect(()=>{
    const id=Object.keys(g.contacts).find(k=>!previous.current[k])
    previous.current=g.contacts
    if(id)setReveal(id)
  },[g.contacts])
  useEffect(()=>{
    const update=()=>setVisible(!document.hidden)
    document.addEventListener('visibilitychange',update)
    return ()=>{document.removeEventListener('visibilitychange',update);muteBgm()}
  },[])
  const stopped=paused||!visible||portrait||!!panel||slot!==null||!!reveal||!!g.table||!!g.pendingCard||!!g.pendingStatement
  useEffect(()=>{
    if(stopped)return
    const timer=window.setTimeout(()=>send({type:g.closed?'openDay':'tick'}),g.closed?600:1000/speed)
    return ()=>window.clearTimeout(timer)
  },[stopped,speed,g.week,g.tick,g.closed,send])
  useEffect(()=>{
    setToast(g.notice)
    const timer=window.setTimeout(()=>setToast(''),2400)
    return ()=>window.clearTimeout(timer)
  },[g.noticeId,g.notice])
  useEffect(()=>{
    if(!audioHint)return
    const timer=window.setTimeout(()=>setAudioHint(''),2400)
    return ()=>window.clearTimeout(timer)
  },[audioHint])
  useEffect(()=>{
    if(portrait && music){muteBgm();setMusic(false)}
  },[portrait,music])
  async function sound(){
    if(music){muteBgm();setMusic(false);return}
    const ok=await playBgm()
    setMusic(ok)
    if(!ok)setAudioHint(hasBgm?'音轨暂不可播放':'背景音乐尚未装载')
  }
  const close=()=>open('')
  function inspect(i:number){close();setSlot(i)}
  return <main style={{'--city':"url(./art/scene_bund_road.png)"} as CSSProperties} data-theme="heat" className={'terminal'+(crt?' crt':'')}>
    <TopBar g={g} speed={speed} setSpeed={v=>{setSpeed(v);pause(false)}} paused={paused} stopped={stopped} pause={()=>pause(!paused)} open={open} send={send} sound={sound} music={music}/>
    <div className="mid"><LeftTradingDesk g={g} a={asset} send={send} open={open}/><RightMarketGrid g={g} asset={asset} select={select}/></div>
    <BottomLordDock g={g} open={open} send={send} card={inspect}/>
    {!panel&&!g.table&&!g.pendingStatement&&!g.pendingCard&&slot===null&&(audioHint||toast)&&<aside className="toast" role="status">{audioHint||toast}</aside>}
    {panel==='stroll'&&<Stroll g={g} send={send} close={close}/>}
    {panel==='action'&&<Actions g={g} send={send} close={close}/>}
    {panel==='mail'&&<Mailbox g={g} send={send} close={close} locate={id=>{select(assets.find(a=>a.id===id)!);close()}}/>}
    {panel==='positions'&&<Holdings g={g} send={send} close={close} locate={a=>{select(a);close()}}/>}
    {panel==='profile'&&<Profile g={g} home={home} crt={crt} toggleCrt={toggleCrt} close={close}/>}
    {panel==='retire'&&<Dialog title="提前退休" close={close}><p>退休净资产 <strong>{yuan(netWorth(g)-g.ledger.interest)}</strong>。{g.ledger.interest>0?'已计入本月融资融券息。':''}确认后归档本局战绩。</p><div className="decision"><button onClick={close}>继续交易</button>
      <button className="gold" onClick={()=>send({type:'retire'})}>确认退休</button></div></Dialog>}
    {panel==='inventory'&&<Dialog title="选择行动卡" close={close}><div className="replacement">{g.inventory.map((id,i)=><button key={i} onClick={()=>inspect(i)}><CardFace id={id}/></button>)}</div></Dialog>}
    {slot!==null&&g.inventory[slot]&&<CardDialog g={g} slot={slot} target={asset.id} send={send} close={()=>setSlot(null)}/>}
    {g.pendingCard&&<ReplaceDialog g={g} send={send}/>}
    {g.table&&<PokerTable g={g} send={send}/>}
    {g.pendingStatement&&<MonthlyDialog bill={g.pendingStatement} confirm={()=>send({type:'CONFIRM_STATEMENT'})}/>}
    {reveal&&<RevealNpc n={npcById[reveal]} close={()=>setReveal('')}/>}
  </main>
}
