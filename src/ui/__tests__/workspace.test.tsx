import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import { assets, type Category } from '../../content/assets'
import { cards } from '../../content/cards'
import { createGame } from '../../sim/state'
import { recordGame, loadArchive } from '../../sim/storage'
import { Entry } from '../Entry'
import { Ending, PokerTable } from '../Files'
import { startHand, reveal } from '../../sim/poker'
import { RightMarketGrid, LeftTradingDesk, BottomLordDock, TopBar } from '../Workspace'

const game = () => createGame({ name:'林澄', age:26, origin:'broker', avatar:'female_pro' }, 304)
const noop = () => {}
describe('横屏界面渲染', () => {
  it.each(['cn','global','fi','comm','alt'] as Category[])('%s 同一盘面渲染全部报价、代码与走势图', category => {
    const list = assets.filter(a => a.category === category)
    const html = renderToStaticMarkup(<RightMarketGrid g={game()} asset={list[0]} select={noop} open={noop}/>)
    expect(html.match(/class="quote"/g)).toHaveLength(category === 'comm' ? 4 : 12)
    expect(html.match(/class="chart sparkline"/g)).toHaveLength(list.length)
    for (const a of list) { expect(html).toContain(a.name); expect(html).toContain(a.code) }
    expect(html.includes('quotes four')).toBe(category === 'comm')
  })
  it('交易台随标的切换固收评级与房产交割指令', () => {
    const render = (id: string) => renderToStaticMarkup(<LeftTradingDesk g={game()} a={assets.find(a => a.id === id)!}
      size={.25} setSize={noop} lev={3} setLev={noop} send={noop} open={noop}/>)
    const fi = render('fi12')
    for (const text of ['16.50%','Equity','做多买入','融券做空','一键平仓','使用行动卡']) expect(fi).toContain(text)
    const home = render('al1')
    for (const text of ['按揭首付','全款买入','卖出结清']) expect(home).toContain(text)
    expect(home).not.toContain('融券做空')
  })
  it('满栏八张卡与主公四行动可同时呈现', () => {
    const g = game()
    g.inventory = cards.slice(0,8).map(c => c.id)
    const html = renderToStaticMarkup(<BottomLordDock g={g} a={assets[0]} send={noop} open={noop} event={noop}/>)
    expect(html.match(/class="slot filled"/g)).toHaveLength(8)
    for (const text of ['扎金花抽卡','意外事件','外出调研','休整进修','林澄']) expect(html).toContain(text)
  })
  it('开屏、顶栏、终刊标题一致，开屏装载七张相对路径美术', () => {
    const g = game(), archive = recordGame(loadArchive(),g)
    const entry = renderToStaticMarkup(<Entry archive={archive} enter={noop} resume={noop}/>)
    const top = renderToStaticMarkup(<TopBar g={g} speed={1} setSpeed={noop} paused={false} pause={noop} send={noop} open={noop} music={false} sound={noop}/>)
    const ending = renderToStaticMarkup(<Ending g={g} home={noop}/>)
    for (const html of [entry,top,ending]) expect(html).toContain('<h1>上海滩股神</h1>')
    expect(entry.match(/<img[^>]*src="\.\/art\/[^"]+\.png"/g)).toHaveLength(7)
    expect(entry).toContain('继续存档')
  })
  it('牌桌封盘前展示换牌，封盘后展示本手的三个实际奖项', () => {
    const g = game()
    startHand(g)
    expect(renderToStaticMarkup(<PokerTable g={g} send={noop}/>)).toContain('定牌选奖')
    reveal(g)
    const html = renderToStaticMarkup(<PokerTable g={g} send={noop}/>)
    for (const id of g.table!.offers) expect(html).toContain(cards.find(c => c.id === id)!.name)
  })
})
