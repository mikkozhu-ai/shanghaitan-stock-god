import type { ItemId } from './cards'
import type { FiveStats, PlaceId, Stat } from './places'

export type NpcTier = 'red' | 'gold' | 'purple' | 'blue' | 'normal'
export interface UnlockReq { stats?: Partial<FiveStats>; netWorth?: number; holdings?: 'collectibles' | 'cards'; count?: number; fixedIncomePeak?: number; commodityTrades?: number; foreignProfit?: number; techProfit?: number }
export interface FaceBox { x: number; y: number; size: number }
export interface Npc {
  id: string; name: string; tier: NpcTier; role: string; district: string; portrait: string; faceBox: FaceBox; encounterPlace: PlaceId
  companyAssetId?: string; focusStats: Stat[]; unlockReq: UnlockReq[]; passiveDesc: string
  passiveEffect: string; mailTopic: string; unlockedCardId?: ItemId
}
const DEFAULT_NPC_FACE: FaceBox = { x: 50, y: 17, size: 22 }
/** 按 998×1331 写实全身立绘实测标定的 36 位人物脸部特写框 */
const NPC_FACE_BOXES: Record<string, FaceBox> = {
  r01: { x: 50, y: 16, size: 22 }, r02: { x: 50, y: 19, size: 21 },
  g01: { x: 50, y: 21, size: 21 }, g02: { x: 50, y: 14, size: 23 },
  g03: { x: 50, y: 21, size: 21 }, g04: { x: 51, y: 18, size: 22 },
  p01: { x: 50, y: 16, size: 22 }, p02: { x: 51, y: 13, size: 22 },
  p03: { x: 50, y: 14, size: 23 }, p04: { x: 50, y: 22, size: 20 },
  p05: { x: 50, y: 16, size: 22 }, p06: { x: 50, y: 16, size: 22 },
  b01: { x: 51, y: 20, size: 21 }, b02: { x: 50, y: 17, size: 21 },
  b03: { x: 51, y: 14, size: 22 }, b04: { x: 50, y: 15, size: 22 },
  b05: { x: 50, y: 14, size: 23 }, b06: { x: 49, y: 22, size: 20 },
  b07: { x: 50, y: 14, size: 23 }, b08: { x: 50, y: 14, size: 22 },
  b09: { x: 50, y: 23, size: 20 }, b10: { x: 50, y: 16, size: 22 },
  b11: { x: 50, y: 16, size: 22 }, b12: { x: 50, y: 17, size: 22 },
  n01: { x: 51, y: 15, size: 22 }, n02: { x: 50, y: 14, size: 23 },
  n03: { x: 50, y: 16, size: 22 }, n04: { x: 51, y: 21, size: 21 },
  n05: { x: 50, y: 16, size: 22 }, n06: { x: 50, y: 18, size: 21 },
  n07: { x: 52, y: 18, size: 21 }, n08: { x: 50, y: 20, size: 21 },
  n09: { x: 49, y: 16, size: 22 }, n10: { x: 50, y: 13, size: 23 },
  n11: { x: 50, y: 14, size: 23 }, n12: { x: 50, y: 16, size: 22 },
}
// 同一门槛对象中的条件须全部满足，多组门槛可任选一组。
function npc<E extends string>(id: string, name: string, role: string, district: string, encounterPlace: PlaceId,
  companyAssetId: string | undefined, focusStats: Stat[], unlockReq: UnlockReq[], passiveEffect: E,
  passiveDesc: string, mailTopic: string, unlockedCardId?: ItemId, faceBox?: FaceBox): Npc & { passiveEffect: E } {
  const tiers: Record<string, NpcTier> = { r: 'red', g: 'gold', p: 'purple', b: 'blue', n: 'normal' }
  return {
    id, name, tier: tiers[id[0]], role, district, encounterPlace, companyAssetId, focusStats, unlockReq,
    passiveEffect, passiveDesc, mailTopic, unlockedCardId, portrait: './art/npcs/npc_' + id + '.png',
    faceBox: faceBox ?? NPC_FACE_BOXES[id] ?? DEFAULT_NPC_FACE,
  }
}
export const roster = [
  npc('r01', '顾秉诚', '老钱家族掌门', '梧桐区', 'mall', 'al3', ['background', 'wealth'], [{ netWorth: 3e7, stats: { background: 80 } }], 'familyCredit', '融资与按揭利率减35%，月租增15%', '家族内部资产转让函', 'familyCheque'),
  npc('r02', '陆沉舟', '游资与量化总舵主', '陆家嘴', 'cafe', 'cn10', ['ability', 'wealth'], [{ netWorth: 2e7, stats: { ability: 80 } }], 'capitalTable', '商K / 牌局的结算品质有 25% 概率再升一档', '闭门资本局密信', 'blockDesk'),
  npc('g01', '沈明仪', '多空私募掌门', '外滩', 'tea', 'gl7', ['ability', 'wealth'], [{ netWorth: 5e6, stats: { ability: 55 } }], 'shortDesk', '融券息减半，做空盈利增8%', '泡沫股做空清单', 'shortList'),
  npc('g02', '周怀远', '宏观对冲基金合伙人', '前滩', 'gym', 'cm1', ['background', 'ability'], [{ netWorth: 8e6, stats: { background: 55 } }], 'macroWatch', '周期切换前两周预警', '跨市场宏观季报', 'policyMemo'),
  npc('g03', '叶青岚', '朵云轩首席掌眼', '静安寺', 'gallery', 'al12', ['ability', 'background'], [{ holdings: 'collectibles', count: 2, stats: { ability: 50 } }], 'auction', '画作卡牌佣金减半，拍卖升幅增15%', '春秋拍私下预展', 'authenticSeal'),
  npc('g04', '程志远', '结构化固收董事总经理', '陆家嘴', 'school', 'fi10', ['ability', 'wealth'], [{ fixedIncomePeak: 1e6, stats: { ability: 50 } }], 'underwriter', '票息增18%，一次信用减记保险', '信用利差周报', 'creditLine'),
  npc('p01', '林致远', '外资投行董事总经理', '陆家嘴', 'cafe', 'gl2', ['ability', 'background'], [{ foreignProfit: 3e5 }, { stats: { ability: 40 } }], 'foreignDesk', '外股交易费用减40%，财报季提前预览', '海外科技业绩前瞻'),
  npc('p02', '许嘉宁', '房产开发商营销总', '静安寺', 'mall', 'al4', ['charm', 'wealth'], [{ stats: { ability: 30, background: 35 } }], 'developer', '按揭首付降低5个百分点', '学区房急售窗口'),
  npc('p03', '唐骁', '大宗交易台主管', '前滩', 'tea', 'cm2', ['ability', 'vitality'], [{ commodityTrades: 8, stats: { ability: 35 } }], 'commodityMargin', '大宗杠杆维持保证金放宽15%', '产油国供应急电'),
  npc('p04', '苏婉清', '私人银行家', '外滩', 'mall', 'cn3', ['wealth', 'charm'], [{ netWorth: 2e6, stats: { background: 30 } }], 'deposit', '闲置现金享年化2.4%利息', '私行闭门晚宴'),
  npc('p05', '陈景行', '硬科技产业基金合伙人', '张江', 'school', 'cn7', ['ability', 'wealth'], [{ techProfit: 50000 }, { stats: { ability: 40 } }], 'techDesk', '内股硬件、软件与制造业做多收益增6%', '制造与硬件订单纪要'),
  npc('p06', '江临川', '评级卡牌交易商', '梧桐区', 'gallery', 'al6', ['background', 'charm'], [{ holdings: 'cards', count: 1 }, { stats: { background: 30 } }], 'exhibit', '卡牌按月赚取借展收入', '海外孤品成交快讯'),
  npc('b01', '宋明哲', '固收信用研究员', '陆家嘴', 'school', 'fi6', ['ability'], [{ stats: { ability: 22 } }], 'riskIcons', '常驻显示信用风险', '信用债舆情监测'),
  npc('b02', '赵明朗', '结构化固收产品经理', '陆家嘴', 'cafe', 'fi12', ['ability', 'wealth'], [{ stats: { ability: 25 } }], 'cloCoupon', '信用与结构化固收票息增8%', '贷款池逾期提醒'),
  npc('b03', '方知行', '消费首席分析师', '外滩', 'tea', 'cn1', ['ability', 'charm'], [{ stats: { charm: 18 } }], 'consumerDesk', '内股消费佣金减30%', '食品饮料与零售渠道库存'),
  npc('b04', '吴启航', '航运周期研究员', '外滩', 'tea', 'gl12', ['ability', 'vitality'], [{ stats: { ability: 20 } }], 'shippingWatch', '周期品波动时预警', '洋山港运价观察'),
  npc('b05', '高思远', '半导体设备分析师', '张江', 'school', 'gl2', ['ability'], [{ stats: { ability: 28 } }], 'chipWatch', '每季预判半导体走势', '算力芯片交付表'),
  npc('b06', '韩素心', '医疗器械研究专家', '张江', 'school', 'cn4', ['ability', 'background'], [{ stats: { ability: 24 } }], 'medicalCover', '医药多仓回撤补偿10%', '临床审批简报'),
  npc('b07', '谢维安', '软件行业研究员', '前滩', 'gym', 'gl3', ['ability'], [{ stats: { ability: 20 } }], 'cloudWatch', '财报前寄送云软件多空倾向', '硅谷财报电话会'),
  npc('b08', '郑浩然', '链上数据分析师', '前滩', 'gym', 'cm4', ['ability', 'vitality'], [{ stats: { vitality: 20 } }], 'cryptoDesk', '比特币手续费减半', '巨鲸钱包异动'),
  npc('b09', '温如玉', '豪宅金牌顾问', '静安寺', 'mall', 'al2', ['charm', 'wealth'], [{ stats: { charm: 22 } }], 'landlord', '房产月租增8%', '徐汇挂牌动向'),
  npc('b10', '裴砚书', '美术馆策展顾问', '梧桐区', 'gallery', 'al11', ['background', 'charm'], [{ stats: { background: 20 } }], 'artDesk', '卖画佣金减30%', '西岸艺博会热度'),
  npc('b11', '陆嘉禾', '并购律所律师', '外滩', 'cafe', 'cn11', ['background', 'ability'], [{ stats: { background: 18 } }], 'legalCover', '监管冲击损失减40%', '地产并购合规问询'),
  npc('b12', '徐清越', '财经主编', '静安寺', 'school', 'gl10', ['charm', 'ability'], [{ stats: { charm: 20 } }], 'press', '舆情干预效果增25%', '文娱市场舆情简报'),
  npc('n01', '小周', '营业部客户经理', '陆家嘴', 'cafe', 'cn10', ['charm'], [{}], 'stockFees', '股票佣金减15%', '沪港美开盘前瞻'),
  npc('n02', '老陈', '茶楼掌柜', '静安寺', 'tea', 'gl11', ['background'], [{}], 'restBonus', '周末多回复1点精力', '酒饮经销商席间谈'),
  npc('n03', '阿凯', '芯片测试工程师', '张江', 'school', 'cn5', ['ability'], [{}], 'fabWatch', '每月可能收到产线消息', '晶圆厂排产单'),
  npc('n04', '林小满', '咖啡店长', '陆家嘴', 'cafe', 'cn1', ['charm'], [{}], 'coffeeBreak', '每周一开盘多回复1点精力', '基金经理席间谈'),
  npc('n05', '孙哥', '夜班专车司机', '外滩', 'tea', 'cn6', ['vitality'], [{}], 'freeRide', '外滩陆家嘴行动有机会免精力', '商圈夜间客流'),
  npc('n06', '王会计', '审计项目经理', '陆家嘴', 'cafe', 'fi5', ['ability'], [{}], 'budget', '固定生活费减6%', '审计账目排雷'),
  npc('n07', '阿杰', '老西门卡店老板', '静安寺', 'gallery', 'al5', ['charm'], [{}], 'cardPrice', '卡牌买价优惠3%', '评级卡门店急售'),
  npc('n08', '方姨', '老洋房二房东', '梧桐区', 'tea', 'al1', ['background'], [{}], 'rentCut', '每月房租减1000元', '弄堂租客来信'),
  npc('n09', '小梁', '银行个贷专员', '前滩', 'mall', 'fi1', ['wealth'], [{}], 'bondFee', '国债认购免最低费用', '短债利率调整'),
  npc('n10', '老吴', '港务货代', '前滩', 'tea', 'cm3', ['vitality'], [{}], 'portWatch', '每季提供港口库存线索', '集装箱订舱表'),
  npc('n11', '苏菲', '拍卖行图录实习生', '梧桐区', 'gallery', 'al9', ['background'], [{}], 'auctionWatch', '提前一周预告拍卖行情', '下周拍品清单'),
  npc('n12', '老赵', '俱乐部领班', '外滩', 'tea', 'gl10', ['charm'], [{}], 'swapFee', '商K 费用减 20%', '大户饭局邀请'),
] as const
export const npcById: Record<string, Npc> = Object.fromEntries(roster.map(n => [n.id, n]))
export type PassiveEffect = typeof roster[number]['passiveEffect']
export const passiveOwner = Object.fromEntries(roster.map(n => [n.passiveEffect, n.id])) as Record<PassiveEffect, string>
