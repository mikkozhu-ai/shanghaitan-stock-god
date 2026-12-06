import { checkOutingScreens } from '../../../tests/outingUi'
import { browserPath, withBrowser } from '../../../tests/uiBrowser'
import { writeFile } from 'node:fs/promises'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { describe,it,expect } from 'vitest'
import { assets, type Category } from '../../content/assets'
import { allAvatars, origins, type OriginId } from '../../content/origins'
import { roster } from '../../content/roster'
import { scenes } from '../../content/scenes'
import { confirmStatement, nextMonth } from '../../sim/market'
import { createGame,reduceGame } from '../../sim/state'
import { loadArchive,recordGame,SAVE_KEY } from '../../sim/storage'
import { SparklineSvg } from '../SparklineSvg'
import { Entry } from '../Entry'
import { Ending } from '../Files'
import { RewardReveal } from '../RewardReveal'
import { TopBar,RightMarketGrid,LeftTradingDesk,BottomLordDock } from '../Workspace'
import { OutingSummary } from '../OutingSummary'
import { approachChance, scheduleOf } from '../../sim/introductions'
import { stopTick } from '../../sim/outingClock'
import { Actions,Stroll } from '../SocialPanels'
import { MailReader, Mailbox } from '../Mailbox'
import { Profile } from '../Profile'
import { MonthlyDialog, Statement } from '../Statement'
import { CardDialog,ReplaceDialog } from '../CardDialogs'

const game=()=>createGame({name:'林澄',age:26,origin:'broker',avatar:'broker_f'},304)
const noop=()=>{}
const clean=(html:string)=>expect(html).not.toMatch(/买一|卖一|成交量|7×24/)
describe('暗金热力矩阵工作区',()=>{
  it.each(['cn','global','fi','comm','alt'] as Category[])('%s 一屏完整展示当日行情',category=>{
    const list=assets.filter(a=>a.category===category),g=reduceGame(game(),{type:'tick'})
    const html=render(<RightMarketGrid g={g} asset={list[0]} select={noop}/>)
    expect(html.match(/class="quote px-raised"/g)).toHaveLength(list.length)
    expect(html.includes('quotes four')).toBe(category==='comm')
    for(const a of list){expect(html).toContain(a.name); expect(html).toContain(((g.quotes[a.id].price/g.quotes[a.id].open-1)*100).toFixed(2)+'%')}
    expect(html.match(/data-heat="(0|[ud][1-4])"/g)).toHaveLength(list.length);clean(html)
  })
  it.each(['cn3','gl5','fi12','al1','al5'])('%s 分时台展示对应的交易指令与昨收基线',id=>{
    const a=assets.find(a=>a.id===id)!, html=render(<LeftTradingDesk g={game()} a={a} send={noop}/>)
    for(const s of a.down?['按揭首付','全款买入','卖出结清','月租']:['买入做多','融券做空','手续费','预计','全仓'])expect(html).toContain(s)
    if(id==='fi12')expect(html).toContain('票息 3.6%（半年结）')
    if(id==='cn3')expect(html).toContain('股息 5.2%（半年结）')
    if(id==='gl5')expect(html).toContain('股息 0.0%（半年结）')
    expect(html).toContain('chart-basis');clean(html)
  })
  it.each([['cn3', 0, '0.0%'], ['gl5', .013, '1.3%']] as const)('交易台按 %s 的当前年分红率显示半年结', (id, rate, label) => {
    const g = game()
    g.dividendRates[id] = rate
    const html = render(<LeftTradingDesk g={g} a={assets.find(a => a.id === id)!} send={noop}/>)
    expect(html).toContain('股息 ' + label + '（半年结）')
  })
  it('分时面积沿昨收线闭合，涨跌均保留最后的实际成交点',()=>{
    const q = game().quotes.cn1
    for (const price of [98, 102]) {
      const html = render(<SparklineSvg q={{...q, open:100, price, history:[100, price]}} bars={1} category="cn"/>)
      const points = html.match(/<polygon points="([^"]+)"/)![1].split(' ').map(pair => pair.split(',').map(Number))
      const basis = Number(html.match(/<path d="M0 ([\d.]+)H[\d.]+" class="chart-basis"/)![1])
      expect(points[0][1]).toBe(basis)
      expect(points.at(-1)).toEqual([points.at(-2)![0],basis])
      expect(Math.sign(basis - points.at(-2)![1])).toBe(Math.sign(price - 100))
    }
  })
  it('小游戏结算选卡演出显示品质印章与动词图标卡面',()=>{
    const g=game()
    g.pendingOffer={source:'ktv',tier:5,offers:['sectorBrief','rally'],summary:'商K 赢 4/5 把 → 顺金'}
    const html=render(<RewardReveal g={g} send={noop} reduced={true}/>)
    expect(html).toContain('rank-stamp tier-5">顺金')
    expect(html).toContain('行业内参')
    expect(html).toContain('游资连板')
  })
  it('标题页、选角页、盘中、退休标题一致，五维条与 12 张绑定头像完整',()=>{
    const g=reduceGame(game(),{type:'tick'}),archive=recordGame(loadArchive(),g)
    const title=render(<Entry archive={archive} enter={noop} resume={noop}/>)
    const select=render(<Entry archive={archive} enter={noop} resume={noop} initialScreen="select"/>)
    const top=render(<TopBar g={g} speed={1} setSpeed={noop} paused={false} pause={noop} send={noop} open={noop}
      music={false} sound={noop} trackTitle="大上海" nextTrack={noop}/>)
    for(const html of [title,top,render(<Ending g={g} home={noop}/>)])expect(html).toContain('<h1>上海滩股神</h1>')
    for(const s of ['继续 · ','新开一局','历史战绩'])expect(title).toContain(s)
    expect(title).toContain('src="' + scenes.bund.src + '"')
    expect(title).toContain(scenes.bund.landmark)
    expect(title).not.toContain('切换上海地标')
    for(const s of ['开局出身','入场开盘','avatar_coder_m.png','scene_qiantan_night.png','22–45','npc_n03','npc_n04','<meter'])expect(select).toContain(s)
    expect(select).not.toContain('五维雷达')
    for(const s of ['2008.11.03 周一 09:45','1x','2x','4x','下一交易日','月底','退休','BGM'])expect(top).toContain(s)
    const paths=[...allAvatars.map(id=>'./art/avatar_'+id+'.png'),...Object.values(scenes).map(s=>s.src),...roster.map(n=>n.portrait)]
    expect(allAvatars).toHaveLength(12)
    for (const o of Object.values(origins)) {
      expect(select).toContain(o.name)
      expect(select).toContain('./art/avatar_'+o.avatars.m+'.png')
    }
    expect(new Set(paths).size).toBe(54);expect(paths.every(p=>existsSync('public/'+p.slice(1)))).toBe(true)
  })
  it.each([[true,'大上海'],[false,'外滩之殇']] as const)('音乐开关 %s 和切歌键显示当前曲目 %s', (music,trackTitle)=>{
    const top=render(<TopBar g={game()} speed={1} setSpeed={noop} paused={false} pause={noop} send={noop} open={noop}
      music={music} sound={noop} trackTitle={trackTitle} nextTrack={noop}/>)
    expect(top).toContain('aria-label="背景音乐" aria-pressed="'+music+'" title="'+trackTitle+' · -14 dB"')
    expect(top).toContain('aria-label="下一首，当前曲目 '+trackTitle+'" title="下一首 · '+trackTitle+' · -14 dB"')
  })
  it('邮箱按 V2 四段结构渲染新闻且不泄精确百分比，两个栏位采用独立的阅读字阶',()=>{
    const g=game()
    nextMonth(g)
    const mail=g.inbox.find(m=>m.category==='market' && m.event)!
    const html=render(<MailReader mail={mail} send={noop} locate={noop}/>)
    for(const value of [mail.title,mail.postedAt!,'预期','实际','影响','节奏','去交易'])expect(html).toContain(value)
    expect(html).not.toMatch(/下周前瞻|价格漂移|[%％]/)
    const css=readFileSync('src/styles/panel.css','utf8')
    expect(css).toContain('font:15px/1.7 var(--sans)')
    expect(Object.keys(scenes)).toEqual(['bund','lujiazui','jingan','wutong','zhangjiang','qiantan'])
    expect(readdirSync('public/art').filter(f=>f.startsWith('scene_')).sort()).toEqual(Object.values(scenes).map(s=>s.src.split('/').pop()).sort())
  })
  it('主公四钮、未读数与三个卡槽',()=>{
    const g=game();g.inventory=['eye','shield','fee']
    const html=render(<BottomLordDock g={g} open={noop} card={noop}/>)
    for(const s of ['行动','逛逛','情报网','人物','unread','精力','林澄'])expect(html).toContain(s)
    expect(html).not.toContain('aria-label="牌局"')
    expect(html.match(/data-slot="/g)).toHaveLength(3)
  })
  it('逛逛可在盘中规划日历、调研、城区行程',()=>{
    const g=game(),props={g,send:noop,close:noop,goStroll:noop}
    const views=[
      [render(<Stroll {...props}/>),'城市日历','实地调研','收盘后可出门','陆家嘴','前滩','金融咖啡圆桌','开户队伍'],
      [render(<Actions {...props}/>),'行动','小周'],
      [render(<Mailbox {...props} locate={noop}/>),'市场与事件','人物往来','月度账单'],
      [render(<Profile {...props}/>),'上海滩名录','我']
    ]
    for(const [html,...labels] of views){clean(html);for(const s of labels)expect(html).toContain(s)}
  })
  it('外出小结里的陌生人隐名，搭话概率按5%取整',()=>{
    const g=game(), target=roster.find(n=>n.id==='n02')!, stop=scheduleOf(g,target.id)[0]
    g.phase=stop.slot==='dawn'?'breakToDay':'breakToNight'; g.closed=true; g.tick=stopTick(0,stop); g.circle=1
    const summary=()=>render(<OutingSummary g={g} send={noop} place={stop.venueId} close={noop}/>)
    expect(summary()).toContain('一位陌生人 · 普卡')
    expect(summary()).not.toContain(target.name)
    expect(summary()).toContain('搭话 · 1⚡ · 约 '+Math.round(approachChance(g,target)*20)*5+'%')
    g.contacts[target.id]=1; expect(summary()).toContain(target.name)
  })
  it('手牌替换按品质返还现金、推类卡显示双向推涨打压按钮',()=>{
    const g=game()
    g.inventory=['fee','ignite','shield'];g.pendingCard='coffee'
    const html=render(<ReplaceDialog g={g} send={noop}/>)
    expect(html.match(/class="card-face tier-/g)).toHaveLength(4)
    for(const s of ['替换行动卡','直接回收新卡','¥500'])expect(html).toContain(s)
    const pushHtml=render(<CardDialog g={g} slot={1} target="cn2" send={noop} close={noop}/>)
    expect(pushHtml).toContain('推涨 ▲')
    expect(pushHtml).toContain('打压 ▼')
    expect(pushHtml).toContain('回收换现')
  })
  it('结算单逐项列出收入、支出、两项净额与五维成长',()=>{
    const g=game();nextMonth(g)
    const html=render(<MonthlyDialog bill={g.pendingStatement!} confirm={noop}/>)
    for(const s of ['2008年11月','薪资','股票股息','固收票息','房租收入','交易盈亏','额外收入','生活费','房租','月供','融资融券息','消费','装备','手续费','牌局','本月净现金流','净资产变动','五维成长','确认账单 · 进入下月'])expect(html).toContain(s)
    for(const s of ['资产表现结算','个人收支明细','持仓浮动盈亏','内股','外股','固收','大宗/币','藏品/房产','本月回报'])expect(html).toContain(s)
    expect(html).not.toContain('全年总结')
    clean(html)
  })
  it('十二月结算与归档邮件默认展示全年，保留月度页签与跨年确认',()=>{
    const g=game()
    nextMonth(g);confirmStatement(g);nextMonth(g)
    const html=render(<MonthlyDialog bill={g.pendingStatement!} confirm={noop}/>)
    for(const s of ['2008 年度综合结算','确认账单 · 进入下年','全年净现金流','年度收益率'])expect(html).toContain(s)
    confirmStatement(g)
    const bill=g.inbox.filter(m=>m.statement).at(-1)!.statement!
    const archived=render(<Statement bill={bill}/>)
    expect(archived).toContain('aria-pressed="true">2008 全年总结')
    expect(archived).toContain('aria-pressed="false">12 月明细')
    expect(archived).toContain('覆盖 2 个月')
    const legacy=render(<Statement bill={{...bill,annual:undefined,assetPerformance:undefined}}/>)
    expect(legacy).toContain('此历史账单未记录资产表现明细')
    expect(legacy).toContain('本月净现金流')
  })
})

it('低精力行动栏按实际消耗标红，交易台直接下单',()=>{
  const g=game()
  g.energy=0
  const html=render(<BottomLordDock g={g} open={noop} card={noop}/>)
  expect(html.match(/class="up">1⚡/g)).toHaveLength(2)
  const desk=render(<LeftTradingDesk g={g} a={assets[0]} send={noop}/>)
  expect(desk).not.toMatch(/策略交易台|杠杆|用卡/)
})

it('进行中商K会话存档与读档保持种子与陪侍一致',()=>{
  const base=game(); base.phase='breakToNight'; base.closed=true; base.tick=15
  const g=reduceGame(base,{type:'START_MINIGAME',kind:'ktv',tier:'normal'})
  const disk={version:2,...recordGame(loadArchive(),g)}
  const restored=loadArchive({getItem:k=>k===SAVE_KEY?JSON.stringify(disk):null,setItem:noop,removeItem:noop}).game!
  expect(g.activeMinigame?.kind).toBe('ktv')
  expect(restored.activeMinigame).toEqual(g.activeMinigame)
  expect([restored.ktvLeft,restored.energy]).toEqual([g.ktvLeft,g.energy])
})

it.skipIf(!browserPath)('实机切换面板、定位未读、显示消费反馈及一键成交',async()=>{
  await withBrowser(async page=>{
    const resume=async(fixture:ReturnType<typeof game>)=>{
      const archive=JSON.stringify({version:2,game:fixture,history:[],crt:false})
      await page.evaluate("localStorage.setItem('shanghaitan-v2-core',"+JSON.stringify(archive)+")")
      await page.command('Page.reload')
      await page.click('.title-actions [data-action="resume"]')
    }
    const snapEntry=async(name:string,width:number)=>{
      if(!process.env.SHGS_UI_REVIEW)return
      await page.evaluate('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))).then(()=>Promise.all(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))))')
      const shot=await page.command('Page.captureScreenshot',{format:'png'}) as {data:string}
      await writeFile('docs/ui-review/t023-'+name+'-'+width+'.png',Buffer.from(shot.data,'base64'))
    }
    // T023: Title & Character Selection flow, origin->avatar/age/scene sync, age bounds
    await page.wait("document.querySelector('.entry-title')")
    await snapEntry('title',1280)
    await page.command('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:false})
    await snapEntry('title',844)
    await page.command('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false})
    await page.click('.title-actions [data-action="new"]')
    await page.wait("document.querySelector('.entry-select')")
    for(const id of Object.keys(origins) as OriginId[]){
      await page.click('.origin-card[data-origin="'+id+'"]')
      const o=origins[id]
      const state=await page.evaluate(`({
        src: document.querySelector('.hero-figure')?.getAttribute('src'),
        scene: document.querySelector('.stage-scene-now')?.getAttribute('src'),
        age: Number(document.querySelector('.age-value')?.textContent),
        overflowY: document.documentElement.scrollHeight > document.documentElement.clientHeight,
      })`) as {src:string;scene:string;age:number;overflowY:boolean}
      expect(state.src).toBe('./art/avatar_'+o.avatars.m+'.png')
      expect(state.scene).toBe(o.scene)
      expect(state.age).toBe(o.defaultAge)
      expect(state.overflowY).toBe(false)
      await snapEntry(id,1280)
    }
    // Verify gender switch updates portrait and age stepper enforces min/max bounds on prodigy (14-18)
    await page.click('.gender-switch button:nth-child(2)')
    expect(await page.evaluate("document.querySelector('.hero-figure')?.getAttribute('src')")).toBe('./art/avatar_prodigy_f.png')
    for(let i=0;i<2;i++)await page.click('[aria-label="减少年龄"]')
    expect(await page.evaluate("Number(document.querySelector('.age-value')?.textContent)")).toBe(14)
    expect(await page.evaluate("document.querySelector('[aria-label=减少年龄]')?.disabled")).toBe(true)
    for(let i=0;i<4;i++)await page.click('[aria-label="增加年龄"]')
    expect(await page.evaluate("Number(document.querySelector('.age-value')?.textContent)")).toBe(18)
    expect(await page.evaluate("document.querySelector('[aria-label=增加年龄]')?.disabled")).toBe(true)
    await page.click('.gender-switch button:nth-child(1)')
    // Short screen 844x390 check & screenshots for all 6 origins
    await page.command('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:false})
    for(const id of Object.keys(origins) as OriginId[]){
      await page.click('.origin-card[data-origin="'+id+'"]')
      expect(await page.evaluate("document.documentElement.scrollHeight <= document.documentElement.clientHeight")).toBe(true)
      await snapEntry(id,844)
    }
    await page.command('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false})
    let fixture=game()
    for(let bar=0;bar<6;bar++)fixture=reduceGame(fixture,{type:'tick'})
    fixture.inventory=['coffee','takeover']
    fixture.collection=[...fixture.inventory]
    await resume(fixture)
    await page.wait("document.querySelector('.terminal')")
    await page.click('.clock .play')
    await page.click('.orders .long')
    await page.wait("document.querySelector('.orders')?.textContent.includes('一键平仓')")
    expect(await page.evaluate("document.querySelector('.orders').textContent")).toBe('加仓一键平仓')
    const dock=(name:string)=>'.actions [aria-label="'+name+'"]'
    const unread=await page.evaluate("JSON.parse(localStorage.getItem('shanghaitan-v2-core')).game.inbox.filter(m=>!m.read).at(-1).title")
    await page.click(dock('行动'))
    await page.click(dock('情报网'))
    await page.wait("document.querySelector('.panel-shell[aria-label=情报网]')")
    expect(await page.evaluate("document.querySelector('.mail-reader h3').textContent")).toBe(unread)
    await page.click(dock('情报网'))
    await page.wait("!document.querySelector('.panel-shell')")
    await page.click(dock('逛逛'))
    expect(await page.evaluate("document.querySelectorAll('.venue-card:enabled,.field-directions button:enabled').length")).toBe(0)
    expect(await page.evaluate("document.querySelector('.paused-label').textContent")).toBe('Ⅱ 行情暂停中')
    fixture.phase='breakToNight'; fixture.tick=15; fixture.closed=true
    await resume(fixture)
    const snap=async(name:string,width:number)=>{
      const prefix = process.env.SHGS_T027_REVIEW ? 't027-' : process.env.SHGS_T026_REVIEW ? 't026-after-' : process.env.SHGS_T024_REVIEW ? 't024-' : process.env.SHGS_UI_REVIEW ? 't022-' : ''
      if(!prefix)return
      await page.evaluate('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))))')
      const shot=await page.command('Page.captureScreenshot',{format:'png'}) as {data:string}
      await writeFile('docs/ui-review/'+prefix+name+'-'+width+'.png',Buffer.from(shot.data,'base64'))
    }
    await page.click(dock('逛逛'))
    await checkOutingScreens(page)
    await resume(fixture)
    await page.click(dock('逛逛'))
    await page.click('[data-venue=cfaNight]')
    await page.wait("document.querySelector('dialog[aria-label=外出小结]')?.textContent.includes('经验')")
    for (const [width,height] of [[844,390],[1280,720]]) {
      await page.command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
      expect(await page.evaluate("(()=>{const r=document.querySelector('dialog[open]').getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()")).toBe(true)
    }
    if (await page.evaluate("!!document.querySelector('.city-choice-btn')")) await page.click('.city-choice-btn:enabled')
    await page.click('dialog[aria-label=外出小结] [aria-label=关闭]')
    await page.click(dock('逛逛'))
    await page.wait("!document.querySelector('.panel-shell')")
    if(process.env.SHGS_UI_REVIEW||process.env.SHGS_T024_REVIEW||process.env.SHGS_T026_REVIEW||process.env.SHGS_T027_REVIEW)await page.wait("!document.querySelector('.toast')")
    for(const [width,height] of [[1280,720],[844,390]]){
      await page.command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
      expect(await page.evaluate("Math.round(document.querySelector('.dock').getBoundingClientRect().height)")).toBeLessThanOrEqual(width===1280?84:56)
      await snap('main',width)
      for(const [id,name,aria] of [['action','行动','行动'],['mail','情报网','情报网'],['profile','人物','人物'],['stroll','逛逛','逛逛']]){
        await page.click(dock(name))
        await page.wait("document.querySelector('.panel-shell[aria-label="+aria+"]')")
        await page.wait("document.querySelector('.panel-shell').getBoundingClientRect().bottom<=document.querySelector('.dock').getBoundingClientRect().top")
        if (id === 'profile') {
          const fit = await page.evaluate(`(() => {
            const shell = document.querySelector('.profile .panel-shell')
            const targets = shell.querySelectorAll('.growth-detail, .career-next-note, .stat-expand-btn')
            return { count: targets.length, fits: [...targets].every(el => {
              el.scrollIntoView({ block: 'nearest' })
              const r = el.getBoundingClientRect(), box = shell.getBoundingClientRect()
              const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
              return r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom
                && el.contains(hit) && el.scrollWidth <= el.clientWidth + 1
            }) }
          })()`) as { count: number; fits: boolean }
          expect(fit, String(width)).toEqual({ count: 11, fits: true })
        }
        if(id==='stroll') expect(await page.evaluate(`(() => {
          const el=document.querySelector('.stroll-body'), list=el.querySelector('.outing-list'), scroll=list.querySelector('.outing-scroll')
          return el.scrollWidth<=el.clientWidth+1 && list.scrollHeight<=list.clientHeight+1 && scroll.getBoundingClientRect().bottom<=document.querySelector('.dock').getBoundingClientRect().top
        })()`),String(width)).toBe(true)
        if(id==='action') expect(await page.evaluate(`[...document.querySelectorAll('.topic-grid button,.social-actions button')].every(b=>{
          const r=b.getBoundingClientRect(), shell=document.querySelector('.panel-shell').getBoundingClientRect()
          return r.top>=shell.top && r.bottom<=shell.bottom && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        })`),String(width)).toBe(true)
        if (id === 'profile' || id === 'action') {
          const layout = await page.evaluate(`(() => {
            const body = document.querySelector('.panel-body'), shell = body.parentElement.getBoundingClientRect()
            const seats = [...body.querySelectorAll('.crew-seats button')]
            const overflow = body.scrollWidth > body.clientWidth + 1
            return {overflow, seats:seats.length, visible:seats.every(el => {
              const r=el.getBoundingClientRect(), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
              return r.top>=shell.top && r.bottom<=shell.bottom && el.contains(hit) && el.scrollHeight<=el.clientHeight+1
            }) }
          })()`)
          expect(layout, id + width).toEqual({overflow:false,seats:id==='profile'?6:0,visible:true})
        }
        if (id === 'profile') {
          await page.evaluate("[...document.querySelectorAll('.panel-shell button')].find(b=>b.textContent==='生涯').click()")
          await page.wait("!!document.querySelector('.life-history svg')")
          expect(await page.evaluate("(() => {const el=document.querySelector('.life-history'),r=el.getBoundingClientRect(),shell=el.closest('.panel-shell').getBoundingClientRect();return r.width>0 && r.height>0 && r.bottom<=shell.bottom+1 && r.right<=shell.right+1 && el.scrollWidth<=el.clientWidth+1})()"),String(width)).toBe(true)
          await page.evaluate("[...document.querySelectorAll('.panel-shell button')].find(b=>b.textContent==='我').click()")
        }
        await snap(id,width)
      }
      await page.click(dock('逛逛'))
      await page.wait("!document.querySelector('.panel-shell')")

      // T027 用卡目标高亮与双向推涨/打压按钮截图
      await page.click('.hand-slot[data-slot="1"] .hand-card-btn')
      await page.wait("!!document.querySelector('.card-use-stage')")
      await snap('card-use',width)
      await page.click('.card-use-stage .panel-close')
      await page.wait("!document.querySelector('.card-use-stage')")

      // T027 商K 直接选人界面截图
      await page.click(dock('逛逛'))
      await page.click('[data-district=jingan]')
      await page.wait("document.querySelector('[data-district=jingan]').getAttribute('aria-pressed')==='true'")
      const ktv=await page.evaluate("document.querySelector('[data-venue=ktvClub]').textContent")
      expect(await page.evaluate("document.querySelector('[data-venue=ktvClub]').disabled"),String(ktv)).toBe(false)
      await page.click('[data-venue=ktvClub]')
      await page.wait("!!document.querySelector('.ktv-roster-grid')")
      await snap('ktv-tiers',width)
      await page.click('.ktv-stage .panel-close')
      await page.wait("!document.querySelector('.ktv-stage')")
    }
    fixture=game()
    fixture.phase='breakToNight'; fixture.tick=15; fixture.closed=true
    fixture.cash=30_000_000
    fixture.reputation=80
    Object.assign(fixture.contacts,{r01:5,r02:5,g01:5,g02:5,g03:5,g04:5})
    await resume(fixture)
    await page.click(dock('人物'))
    for (const [width,height] of [[844,390],[1280,720]]) {
      await page.command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
      const seats=await page.evaluate(`(() => {
        const buttons=[...document.querySelectorAll('.crew-seats button:has(img)')]
        const area=document.querySelector('.crew-seats').getBoundingClientRect()
        return buttons.filter(b=>{
          const r=b.getBoundingClientRect(), text=b.lastElementChild.getBoundingClientRect()
          return r.top>=area.top-1 && r.bottom<=area.bottom+1 && text.bottom<=r.bottom+1 &&
            b.scrollWidth<=b.clientWidth+1 && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        }).length
      })()`)
      expect(seats,'装满六席 '+width).toBe(6)
    }
    await page.click(dock('人物'))
    // T027 实机进入一场商K吹牛骰子与一场梦幻扎金花牌局
    await page.command('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false})
    await page.click(dock('逛逛'))
    await page.click('[data-district=jingan]')
    await page.click('[data-venue=ktvClub]')
    await page.wait("!!document.querySelector('.ktv-start-btn:enabled')")
    await page.click('.ktv-start-btn:enabled')
    await page.wait("!!document.querySelector('.ktv-arena')")
    await snap('ktv-match',1280)
    await page.click('.mg-forfeit')
    await page.wait("!!document.querySelector('.reward[data-stage=ready]')")
    await page.click('.reward-option:enabled')
    await page.wait("!document.querySelector('.reward')")
    await page.wait("document.querySelector('dialog[aria-label=外出小结]')")
    if (await page.evaluate("!!document.querySelector('.city-choice-btn')")) await page.click('.city-choice-btn:enabled')
    await page.click('dialog[aria-label=外出小结] [aria-label=关闭]')

    await page.click(dock('逛逛'))
    await page.click('[data-district=bund]')
    await page.click('[data-venue=cardRoom]')
    await page.wait("!!document.querySelector('.mz-stage')")
    await page.click('.mz-hand-row button:enabled')
    await page.wait("!!document.querySelector('.mz-hand-row button:enabled')")
    await page.click('.mz-hand-row button:enabled')
    await page.wait("!!document.querySelector('.mz-open-tiers')")
    await snap('mengzha-open',1280)
    await page.command('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:false})
    await snap('mengzha-open',844)
    await page.click('.mz-confirm-open')
    await page.wait("!!document.querySelector('.mz-settled-bar button')")
    await page.click('.mz-settled-bar button')
    await page.wait("!!document.querySelector('.reward[data-stage=ready]')")
  })
},90000)

it.skipIf(!browserPath)('关口选择后能在两档横屏和提前退休回顾里查看原记录',async()=>{
  const g=game()
  while(!g.pendingLifeEvent){
    if(g.pendingStatement) confirmStatement(g)
    else nextMonth(g)
  }
  const raw=JSON.stringify({version:6,game:g,history:[],crt:false})
  await withBrowser(async page=>{
    await page.evaluate("localStorage.setItem('shanghaitan-v2-core',"+JSON.stringify(raw)+")")
    await page.command('Page.reload')
    await page.click('.title-actions [data-action="resume"]')
    await page.click('.city-event-choices button:last-child')
    await page.click('.actions [aria-label="人物"]')
    await page.evaluate("[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent==='生涯').click()")
    for(const [width,height] of [[844,390],[1280,720]]){
      await page.command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
      await page.wait("document.querySelector('.life-log')?.textContent.includes('转去研究所') || document.querySelector('.life-log')?.textContent.includes('研究所调令')")
      await page.click('.life-history svg [role=button]')
      expect(await page.evaluate("document.querySelector('.life-history strong').textContent")).toContain('不折腾')
      if(process.env.SHGS_T030D_REVIEW){
        const shot=await page.command('Page.captureScreenshot',{format:'png'}) as {data:string}
        await writeFile('docs/ui-review/t030d-life-history-'+width+'.png',Buffer.from(shot.data,'base64'))
      }
    }
    const current=await page.evaluate("JSON.parse(localStorage.getItem('shanghaitan-v2-core')).game") as typeof g
    const ended=reduceGame(current,{type:'retire'})
    expect(render(<Ending g={ended} home={noop}/>)).toContain('研究所调令 · 不折腾')
  })
},30000)
