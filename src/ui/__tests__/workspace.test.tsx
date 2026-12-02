import { renderToStaticMarkup as render } from 'react-dom/server'
import { existsSync } from 'node:fs'
import { describe,it,expect } from 'vitest'
import { assets, type Category } from '../../content/assets'
import { portraits } from '../../content/origins'
import { roster } from '../../content/roster'
import { scenes } from '../../content/scenes'
import { nextMonth } from '../../sim/market'
import { createGame,reduceGame } from '../../sim/state'
import { itemById } from '../../sim/model'
import { loadArchive,recordGame } from '../../sim/storage'
import { startHand,reveal } from '../../sim/poker'
import { Entry } from '../Entry'
import { Ending,PokerTable } from '../Files'
import { TopBar,RightMarketGrid,LeftTradingDesk,BottomLordDock } from '../Workspace'
import { Actions,Stroll,RevealNpc } from '../SocialPanels'
import { Mailbox } from '../Mailbox'
import { Profile, Roster, Collection } from '../Profile'
import { MonthlyDialog } from '../Statement'
import { CardDialog,ReplaceDialog } from '../CardDialogs'

const game=()=>createGame({name:'林澄',age:26,origin:'broker',avatar:'female_pro'},304)
const noop=()=>{}
const clean=(html:string)=>expect(html).not.toMatch(/买一|卖一|成交量|7×24/)
describe('暗金热力矩阵工作区',()=>{
  it.each(['cn','global','fi','comm','alt'] as Category[])('%s 一屏完整展示当日行情',category=>{
    const list=assets.filter(a=>a.category===category),g=reduceGame(game(),{type:'tick'})
    const html=render(<RightMarketGrid g={g} asset={list[0]} select={noop}/>)
    expect(html.match(/class="quote"/g)).toHaveLength(list.length)
    expect(html.includes('quotes four')).toBe(category==='comm')
    for(const a of list){expect(html).toContain(a.name); expect(html).toContain(((g.quotes[a.id].price/g.quotes[a.id].open-1)*100).toFixed(2)+'%')}
    expect(html.match(/class="mini-trace /g)).toHaveLength(list.length)
    expect(html.match(/class="chart-basis"/g)).toHaveLength(list.length)
    expect(new Set([...html.matchAll(/<linearGradient id="([^"]+)"/g)].map(m=>m[1])).size).toBe(list.length)
    expect(html).toContain('--strength:');clean(html)
  })
  it.each(['fi12','al1','al5'])('%s 分时台展示对应的交易指令与昨收基线',id=>{
    const a=assets.find(a=>a.id===id)!, html=render(<LeftTradingDesk g={game()} a={a} send={noop} open={noop}/>)
    for(const s of a.down?['按揭首付','全款买入','卖出结清','月租']:['做多','做空','3x','确认下单','全仓'])expect(html).toContain(s)
    if(id==='fi12')expect(html).toContain('16.50%')
    expect(html).toContain('chart-basis');clean(html)
  })
  it('开屏、盘中、退休标题一致，雷达、头像与 47 张本地素材完整',()=>{
    const g=reduceGame(game(),{type:'tick'}),archive=recordGame(loadArchive(),g)
    const entry=render(<Entry archive={archive} enter={noop} resume={noop}/>)
    const top=render(<TopBar g={g} speed={1} setSpeed={noop} paused={false} pause={noop} send={noop} open={noop} music={false} sound={noop}/>)
    for(const html of [entry,top,render(<Ending g={g} home={noop}/>)])expect(html).toContain('<h1>上海滩股神</h1>')
    for(const s of ['五维雷达','继续存档','scene_bund_road.png','npc_n03','npc_n04'])expect(entry).toContain(s)
    for(const s of ['2008.11.03 周一 09:45','1x','2x','4x','下日','月底','退休','BGM'])expect(top).toContain(s)
    const paths=[...portraits.map(p=>'./art/avatar_'+p.id+'.png'),...Object.values(scenes).map(s=>s.src),...roster.map(n=>n.portrait)]
    expect(new Set(paths).size).toBe(47);expect(paths.every(p=>existsSync('public/'+p))).toBe(true)
  })
  it('收盘停在 15:00，次日开盘清空当日走势',()=>{
    const g=game()
    const bar=(state:typeof g)=>render(<TopBar g={state} speed={2} paused={false} stopped={state.closed}
      setSpeed={noop} pause={noop} send={noop} open={noop} sound={noop} music={false}/>)
    let end=g
    for(let i=0;i<16;i++)end=reduceGame(end,{type:'tick'})
    expect(end.closed).toBe(true)
    expect(bar(end)).toContain('15:00')
    expect(bar(end)).toContain('收盘')
    const a=assets[0]
    const points=(state:typeof g)=>render(<LeftTradingDesk a={a} g={state} open={noop} send={noop}/>)
      .match(/<polyline points="([^"]+)"/)![1].split(' ')
    expect(points(end)).toHaveLength(17)
    const next=reduceGame(end,{type:'openDay'})
    expect(bar(next)).toContain('09:30')
    expect(points(next)).toHaveLength(1)
  })
  it('主公五钮、燃料、未读数与三个卡槽',()=>{
    const g=game();g.inventory=['eye','shield','fee']
    const html=render(<BottomLordDock g={g} send={noop} open={noop} card={noop}/>)
    for(const s of ['牌局','行动','逛逛','邮箱','人物','unread','精力','林澄'])expect(html).toContain(s)
    expect(html.match(/class="slot"/g)).toHaveLength(3)
    expect(html).toContain('本月剩余 '+g.hands+' 手')
    expect(html).toContain('hud-lord')
    expect(html.match(/class="icon-well"/g)).toHaveLength(5)
    expect(render(<BottomLordDock g={{...g,inventory:[]}} send={noop} open={noop} card={noop}/>).match(/aria-label="空卡槽"/g)).toHaveLength(3)
  })
  it('逛逛、品阶揭晓、双线行动、邮箱与五维档案',()=>{
    const g=game(),props={g,send:noop,close:noop}
    const views=[
      [render(<Stroll {...props}/>),'高级商场','前滩滨江健身会所','定制西装'],
      [render(<RevealNpc n={roster[0]} close={noop}/>),'rank-red','顾秉诚','联络公司'],
      [render(<Actions {...props}/>),'约见人物','拜访公司','小周'],
      [render(<Mailbox {...props} locate={noop}/>),'市场与事件','人物往来','月度账单'],
      [render(<Profile {...props} home={noop} crt={false} toggleCrt={noop}/>),'36 人物图鉴','54 行动卡图鉴','五维雷达']
    ]
    for(const [html,...labels] of views){clean(html);for(const s of labels)expect(html).toContain(s)}
  })
  it('图鉴分页保留人物等级、公司徽标与行动卡收集进度',()=>{
    const g=game(), people=render(<Roster g={g}/>), collection=render(<Collection g={g}/>)
    expect(people.match(/class="card-tile rank-/g)).toHaveLength(6)
    expect(people).toContain('公司联络人');expect(people).toContain('亲密度')
    expect(collection.match(/class="collection-card tier-/g)).toHaveLength(6)
    expect(collection).toContain('<progress');expect(collection).toContain('max="54"')
  })
  it('牌局三选一、3 换 1 对比、主动用卡和回收',()=>{
    const g=game();startHand(g)
    expect(render(<PokerTable g={g} send={noop}/>)).toContain('定牌选奖')
    reveal(g)
    const offers=render(<PokerTable g={g} send={noop}/>)
    for(const id of g.table!.offers)expect(offers).toContain(itemById[id].name)
    g.inventory=['fee','eye','shield'];g.pendingCard='coffee'
    const html=render(<ReplaceDialog g={g} send={noop}/>)
    expect(html.match(/class="card-face tier-/g)).toHaveLength(4)
    for(const s of ['3 换 1','回收新卡','+2 精力'])expect(html).toContain(s)
    expect(render(<CardDialog g={g} slot={1} target="cn2" send={noop} close={noop}/>)).toContain('对当前标的使用')
  })
  it('结算单逐项列出收入、支出、两项净额与五维成长',()=>{
    const g=game();nextMonth(g)
    const html=render(<MonthlyDialog bill={g.pendingStatement!} confirm={noop}/>)
    for(const s of ['2008年11月','薪资','固收息','房租收入','交易盈亏','额外收入','生活费','房租','月供','融资融券息','消费','装备','手续费','牌局','本月净现金流','净资产变动','五维成长','确认账单 · 进入下月'])expect(html).toContain(s)
    clean(html)
  })
})
