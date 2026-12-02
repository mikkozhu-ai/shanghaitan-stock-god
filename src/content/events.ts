import { scenes, type ShanghaiScene } from './scenes'

export const traits = {
  frugal: { name: '精打细算', desc: '每月生活费减少 12%。' },
  trusted: { name: '沪上口碑', desc: '每月增加 1,200 元顾问收入。' },
  diligent: { name: '案头功夫', desc: '外出调研少耗 1 点精力。' },
  resilient: { name: '张弛有度', desc: '每月底额外恢复 2 点精力。' },
} as const
export type Trait = keyof typeof traits
export interface CityEvent { title: string; scene: ShanghaiScene['src']; story: string; cash: number; trait?: Trait }
export const events: readonly CityEvent[] = [
  { title: '陆家嘴的临时席位', scene: scenes.lujiazui.src, story: '同学的私募缺一位访谈记录员。你把三小时路演整理成六页纪要，对方当天结清劳务费。', cash: 3200 },
  { title: '弄堂里的旧账本', scene: scenes.wutong.src, story: '你给阿姨的生煎铺重算水电与进货价，从此也给自己逐笔记账。', cash: 600, trait: 'frugal' },
  { title: '夜渡浦江', scene: scenes.bund.src, story: '末班轮渡上，一位货代请你核对航线成本。靠岸时，你收到第一笔咨询费。', cash: 1800 },
  { title: '朵云轩识款', scene: scenes.jingan.src, story: '老藏家托你查清一方闲章的来历。印谱对上了，他把鉴赏会的酬金分你一份。', cash: 4200 },
  { title: '张江的白板', scene: scenes.qiantan.src, story: '你帮创业团队厘清晶圆良率和毛利的关系，一张白板换来技术讲座的邀请。', cash: 5200, trait: 'diligent' },
  { title: '衡山路雨棚', scene: scenes.wutong.src, story: '暴雨困住街坊，你整理了一张附近商铺的营业清单。商会请你长期做顾问。', cash: 800, trait: 'trusted' },
  { title: '苏州河晨跑', scene: scenes.bund.src, story: '连着几天沿河慢跑，你终于找到盘前能坚持的作息。', cash: 0, trait: 'resilient' },
  { title: '国金中心的空会议室', scene: scenes.lujiazui.src, story: '主讲人误了高铁，你接过他的投影片讲完债券久期。会务按讲师标准付费。', cash: 3600 },
  { title: '老西门淘卡', scene: scenes.jingan.src, story: '在一盒散卡里，你认出早期印刷的版别差异。摊主和你平分转售收益。', cash: 2600 },
  { title: '洋山港夜班', scene: scenes.qiantan.src, story: '你把堆场的排班表与货量逐项核对，为航运研究员补上了报告缺失的一页。', cash: 3900 },
  { title: '淮海路橱窗', scene: scenes.wutong.src, story: '一家老店搬迁前请你清点寄售品。三张错签的价牌，让店主省下不少损失。', cash: 1600, trait: 'trusted' },
  { title: '虹桥站的咖啡', scene: scenes.jingan.src, story: '候车的一小时里，你给出差的投资经理讲明白消费分期的早偿风险。', cash: 2400 },
  { title: '图书馆闭馆前', scene: scenes.jingan.src, story: '在徐家汇翻完六期行业年鉴，你给所有数据表加上了核对来源的一栏。', cash: 0, trait: 'diligent' },
  { title: '外滩的翻译单', scene: scenes.bund.src, story: '海外客户需要一份并购会议速记。你交出双语摘要，收到加急稿酬。', cash: 5800 },
  { title: '里弄修缮会', scene: scenes.wutong.src, story: '你把三家施工队的报价拆成同一口径，邻居们推你做预算代表。', cash: 1200, trait: 'frugal' },
  { title: '西岸撤展日', scene: scenes.qiantan.src, story: '画廊搬库需要连夜盘点。你把八箱拍品逐一验讫，换来一笔夜班津贴。', cash: 2100 },
]
