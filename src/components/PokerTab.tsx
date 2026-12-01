import { evaluateHand } from '../engine/poker'
import type { Game } from '../types/game'
import type { Dispatch } from './ui'

export function PokerTab({game,dispatch}:{game:Game;dispatch:Dispatch}) {
 const hand=game.hand??[], rank=hand.length?evaluateHand(hand):null, max=game.origin==='host'?2:1
 return <section><header className="page-heading"><div><h2>扎金花牌局</h2><p>剩余牌局 {game.pokerChances??0} · 本局换牌 {game.handExchanges??0}/{max}</p></div></header>
 {!hand.length?<div className="panel poker-table"><p>月底积累牌局机会，最多存 3 次。开牌不打断时间流。</p><button className="gold" disabled={!game.pokerChances} onClick={()=>dispatch({type:'OPEN_POKER'})}>发三张牌</button></div>:<>
 <div className="poker-cards">{hand.map((card,index)=><button key={index} className={`poker-card ${game.selectedCard===index?'selected':''} ${card.suit==='♥'||card.suit==='♦'?'red-suit':''}`} onClick={()=>dispatch({type:'SELECT_CARD',index})}><small>{card.suit}</small><b>{card.rank===14?'A':card.rank===13?'K':card.rank===12?'Q':card.rank===11?'J':card.rank}</b><small>{card.suit}</small></button>)}</div>
 <p className="hand-rank">{rank?.name}</p>
 {!game.actionCards?.length&&<button className="outline full" disabled={game.selectedCard===undefined||game.selectedCard<0||game.handExchanges!>=max} onClick={()=>dispatch({type:'EXCHANGE_CARD',index:game.selectedCard??-1})}>搏一把 · 换此牌（¥1,000）</button>}
 {!game.actionCards?.length?<button className="gold full" onClick={()=>dispatch({type:'SHOW_POKER'})}>亮牌行动</button>:<div className="action-cards">{game.actionCards.map((card,index)=><button key={card.id} className="panel action-card" onClick={()=>dispatch({type:'TAKE_ACTION',index})}><span className="action-tag">{card.tag}</span><b>{card.title}</b><span>{card.desc}</span><small>点击立即生效</small></button>)}</div>}
 </>}{game.intel.length>0&&<><h3 className="section-title">已生效情报</h3>{game.intel.slice(0,8).map(item=><article className="feed-card" key={item.id}>{item.text}</article>)}</>}</section>
}
