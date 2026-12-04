import type { Asset } from './assets'

export const tiers = ['散牌', '对子', '顺子', '金花', '顺金', '豹子'] as const
export type Tier = 1 | 2 | 3 | 4 | 5 | 6

/** T027 §3.1：5 种动词，每种一个图标、一个颜色 */
export type CardVerb = 'see' | 'push' | 'guard' | 'save' | 'boost'
export type Family = CardVerb
export type Scope = 'target' | 'tab' | 'global' | 'self'
export type TargetKind =
  | 'any'
  | 'stock'
  | 'cn'
  | 'stockOrBtc'
  | 'stockOrComm'
  | 'credit'
  | 'alt'
  | 'unownedHome'
  | 'ownedPainting'
  | 'position'
  | 'positionNonAlt'
  | 'losingPosition'
  | 'holding'

export const verbMeta: Record<CardVerb, { label: string; icon: string; color: string; hint: string }> = {
  see: { label: '看', icon: 'verb_see', color: '#79A5B9', hint: '透视未来' },
  push: { label: '推', icon: 'verb_push', color: '#D4AE62', hint: '推动价格' },
  guard: { label: '保', icon: 'verb_guard', color: '#A8B86A', hint: '减少亏损' },
  save: { label: '省', icon: 'verb_save', color: '#E39B4B', hint: '折扣免佣' },
  boost: { label: '补', icon: 'verb_boost', color: '#E8C39E', hint: '精力现金人脉' },
}

export interface ItemCard<I extends string = string> {
  id: I
  name: string
  tier: Tier
  verb: CardVerb
  /** 兼容旧引用，等同于 verb */
  family: CardVerb
  scope: Scope
  targetKind?: TargetKind
  needsDirection?: boolean
  iconGlyph: string
  /** 卡面底部的极简一行效果（≤ 10 字） */
  effectLine: string
  shortDesc: string
  desc: string
  unlockNpcId?: string
  art: string
}

function card<I extends string>(
  id: I,
  name: string,
  tier: Tier,
  verb: CardVerb,
  scope: Scope,
  effectLine: string,
  desc: string,
  opts?: {
    targetKind?: TargetKind
    needsDirection?: boolean
    unlockNpcId?: string
    art?: string
  },
): ItemCard<I> {
  return {
    id,
    name,
    tier,
    verb,
    family: verb,
    scope,
    targetKind: opts?.targetKind,
    needsDirection: opts?.needsDirection,
    iconGlyph: verbMeta[verb].label,
    effectLine,
    shortDesc: desc,
    desc,
    unlockNpcId: opts?.unlockNpcId,
    art: opts?.art ?? `./art/items/${id}.png`,
  }
}

/** T027 §3.2–3.3：固定 36 张道具卡（30 张通用 + 6 张金卡/红卡人物专属） */
export const cards = [
  // ── 散牌（Tier 1）──
  card('gossip', '茶水间传闻', 1, 'see', 'target', '5日方向', '指定标的 5 日方向', { targetKind: 'any' }),
  card('hype', '股吧带节奏', 1, 'push', 'target', '±3% · 3日', '指定股票 3 日 ±3%', { targetKind: 'stock', needsDirection: true, art: './art/items/chill.png' }),
  card('stopNote', '止损便签', 1, 'guard', 'target', '跌8%自动平', '持仓跌 8% 自动平仓（20 日内）', { targetKind: 'position' }),
  card('fee', '免佣票', 1, 'save', 'global', '下笔免佣', '下一笔免手续费'),
  card('coffee', '冰美式', 1, 'boost', 'self', '精力 +3', '精力 +3'),

  // ── 对子（Tier 2）──
  card('radar', '板块雷达', 2, 'see', 'tab', '强弱各2 · 10日', '本页最强 2 只 / 最弱 2 只（10 日，带档位）'),
  card('probe', '试盘资金', 2, 'push', 'target', '±6% · 5日', '指定标的 5 日 ±6%', { targetKind: 'any', needsDirection: true }),
  card('put', '看跌保护', 2, 'guard', 'target', '20日亏减半', '指定持仓 20 日内亏损减半', { targetKind: 'holding' }),
  card('blockEntry', '九五折建仓单', 2, 'save', 'target', '95折免佣', '下一笔股票或大宗 95 折，免手续费', { targetKind: 'stockOrComm' }),
  card('intro', '人物名片', 2, 'boost', 'self', '结识蓝卡人脉', '立刻结识一位你已满足门槛的蓝卡人物'),

  // ── 顺子（Tier 3）──
  card('eye', '单标的天眼', 3, 'see', 'target', '20日精确走势', '指定标的 20 日精确涨幅 + 走势图', { targetKind: 'any' }),
  card('ignite', '小作文', 3, 'push', 'target', '±12% · 5日', '指定股票或比特币 5 日 ±12%', { targetKind: 'stockOrBtc', needsDirection: true }),
  card('reverse', '强制反手令', 3, 'guard', 'target', '免费反向持仓', '免费把持仓反向', { targetKind: 'positionNonAlt' }),
  card('discount', '八五折扫货', 3, 'save', 'target', '85折买入', '任意标的按现价 85 折买入一笔', { targetKind: 'any' }),
  card('rebate', '小额分红', 3, 'boost', 'self', '净资产3%现金', '现金 = 净资产 3%（保底 ¥2 万）'),

  // ── 金花（Tier 4）──
  card('cycle', '周期天眼', 4, 'see', 'global', '余月+下周期', '揭示当前周期还剩几个月、下一个周期是什么'),
  card('limitBoard', '一字板', 4, 'push', 'target', '次日涨跌停', '指定内股明天开盘直接涨停 / 跌停', { targetKind: 'cn', needsDirection: true, art: './art/items/trendRider.png' }),
  card('floor', '护盘锁底', 4, 'guard', 'target', '日跌≤2%·20日', '指定持仓 20 日内单日最多跌 2%', { targetKind: 'holding' }),
  card('down', '首付直降', 4, 'save', 'target', '首付-10%免佣', '下一套房首付 −10 个百分点，免交割费', { targetKind: 'unownedHome' }),
  card('letter', '大佬私信', 4, 'boost', 'self', '结识紫金人脉', '结识一位已满足门槛的紫卡或金卡人物；无则得金卡可信度传闻'),

  // ── 顺金（Tier 5）──
  card('sectorBrief', '行业内参', 5, 'see', 'tab', '本页20日事件', '揭示本页未来 20 日的全部事件标题和方向', { art: './art/items/morningPaper.png' }),
  card('rally', '游资连板', 5, 'push', 'target', '连续3日板', '指定内股连续 3 日涨停 / 跌停', { targetKind: 'cn', needsDirection: true }),
  card('shield', '熔断护盾', 5, 'guard', 'global', '全仓亏补60%', '全账户 20 日内单日亏损补偿 60%（上限净资产 20%）'),
  card('vipSeat', '贵宾席位', 5, 'save', 'global', '60日免佣免息', '60 日内交易费全免、融券免息', { art: './art/items/goldSeat.png' }),
  card('dividend', '私募分红', 5, 'boost', 'self', '净资产8%现金', '现金 = 净资产 8%（保底 ¥25 万）'),

  // ── 豹子（Tier 6）──
  card('omniscient', '内幕全知', 6, 'see', 'global', '全52标的10日', '揭示全部 52 个标的未来 10 日的精确涨跌', { art: './art/items/fortune.png' }),
  card('takeover', '联合举牌', 6, 'push', 'target', '立即 ±35%', '联合举牌 / 财务造假曝光：指定股票立即 ±35%', { targetKind: 'stock', needsDirection: true }),
  card('rewind', '时间倒流', 6, 'guard', 'target', '浮亏全额退回', '一笔浮亏持仓按成本全额退回', { targetKind: 'losingPosition' }),
  card('half', '世纪半价', 6, 'save', 'target', '藏品房产半价', '半价买下一件藏品或一套房产', { targetKind: 'alt' }),
  card('godMode', '股神附体', 6, 'boost', 'global', '5日新仓盈利×2', '5 个交易日内新开仓的盈利翻倍'),

  // ── 人物专属卡（6 张，仅金卡与红卡人物）──
  card('familyCheque', '家族免息支票', 6, 'save', 'target', '首付减半·免息', '下一套房首付减半，按揭前 60 日免息', { targetKind: 'unownedHome', unlockNpcId: 'r01' }),
  card('blockDesk', '闭门资本局', 6, 'push', 'target', '10日+25%+图', '指定股票 10 日 +25%，并附 10 日精确走势', { targetKind: 'stock', unlockNpcId: 'r02' }),
  card('shortList', '外滩做空清单', 5, 'push', 'target', '10日-15%免息', '指定股票 10 日 −15%，期间融券免息', { targetKind: 'stock', unlockNpcId: 'g01' }),
  card('policyMemo', '降息预案密件', 5, 'see', 'global', '20日宏观+周期', '揭示未来 20 日全部宏观事件和周期切换', { unlockNpcId: 'g02' }),
  card('authenticSeal', '朵云轩鉴印', 5, 'boost', 'target', '自有画作+20%', '指定一件自有画作立即重估 +20%', { targetKind: 'ownedPainting', unlockNpcId: 'g03' }),
  card('creditLine', '承销团保函', 5, 'guard', 'target', '60日免减记×2', '指定信用债 60 日免减记、票息翻倍', { targetKind: 'credit', unlockNpcId: 'g04' }),
] as const

export type ItemId = typeof cards[number]['id']

/** 按品质返还回收现金（T027 §1） */
export const RECYCLE_CASH_BY_TIER: Record<Tier, number> = {
  1: 500,
  2: 2_000,
  3: 6_000,
  4: 20_000,
  5: 60_000,
  6: 200_000,
}

export function isTargetValidForCard(
  cardDef: ItemCard,
  a: Asset,
  ctx: {
    positions: Record<string, { side: 'long' | 'short'; qty: number; entry: number }>
    homes: Record<string, unknown>
    quotes: Record<string, { price: number }>
  },
): boolean {
  if (cardDef.scope !== 'target') return true
  const p = ctx.positions[a.id]
  const h = ctx.homes[a.id]
  const stock = a.category === 'cn' || a.category === 'global'
  switch (cardDef.targetKind ?? 'any') {
    case 'any': return true
    case 'stock': return stock
    case 'cn': return a.category === 'cn'
    case 'stockOrBtc': return stock || a.id === 'cm4'
    case 'stockOrComm': return stock || a.category === 'comm'
    case 'credit': return Boolean(a.coupon)
    case 'alt': return a.category === 'alt' && (!a.down || !h)
    case 'unownedHome': return Boolean(a.down && !h)
    case 'ownedPainting': return Boolean(p && p.side === 'long' && a.sector === '高端画作')
    case 'position': return Boolean(p)
    case 'positionNonAlt': return Boolean(p && a.category !== 'alt')
    case 'losingPosition': {
      if (!p) return false
      const q = ctx.quotes[a.id]?.price ?? p.entry
      const pnl = (q - p.entry) * p.qty * (p.side === 'long' ? 1 : -1)
      return pnl < -0.005
    }
    case 'holding': return Boolean(p || h)
  }
}
