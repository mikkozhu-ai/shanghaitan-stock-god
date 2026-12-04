import { roster } from './roster'
export const sectors = [
  '食品饮料', '能源', '银行', '医药医疗', '硬件', '零售', '制造业', '机械', '软件', '非银', '地产', '材料', '消费电子', '化工', '火箭', '电商', '金融', '医药', '娱乐', '饮料', '运输',
  '公司债', '结构化固收', '私募信贷', '银行存单', '主权国债', '贵金属', '国际能源与工业金属', '数字资产', '上海房产', '绝版卡牌', '高端画作',
] as const
export type Sector = typeof sectors[number]
export const categories = { cn: '内股', global: '外股', fi: '固收', comm: '大宗/币', alt: '藏品/房产' } as const
export type Category = keyof typeof categories
// 细分行业用于公告传导。相关行情按这十四个共同因子归组。
export const factorSectors = [
  '品牌消费与渠道', '工业制造与材料', '科技与通信', '金融与地产', '医药医疗', '运输物流',
  '主权国债', '信用债与结构融资', '贵金属', '能源与工业金属', '数字资产', '上海房产', '绝版卡牌', '高端画作',
] as const
export type FactorSector = typeof factorSectors[number]
export type Gene = 'growth' | 'value' | 'cyclical' | 'bond' | 'comm' | 'alt'
export interface Asset {
  id: string
  category: Category
  code: string
  name: string
  sector: Sector
  gene: Gene
  factorSector: FactorSector
  /** 股票对周波动率 1.5% 的市场因子的收益敏感度，其余资产对本类主因子的标准化载荷。 */
  beta: number
  contactIds: string[]
  segment: string
  price: number
  vol: number
  dividend?: number
  coupon?: number
  rating?: string
  /** 每周在信用紧缩期发生减记的概率 */
  risk?: number
  down?: number
  rent?: number
}

const listings: Omit<Asset, 'contactIds'>[] = [
  { id: 'cn1', category: 'cn', code: '601519', name: '七宝熊猫', sector: '食品饮料', gene: 'value', factorSector: '品牌消费与渠道', beta: 0.66, segment: '品牌食品与饮品', price: 64.8, vol: 0.016, dividend: 0.034 },
  { id: 'cn2', category: 'cn', code: '301750', name: '宁中能源', sector: '能源', gene: 'cyclical', factorSector: '能源与工业金属', beta: 1.05, segment: '油气开采与供能', price: 18.6, vol: 0.022, dividend: 0.048 },
  { id: 'cn3', category: 'cn', code: '601036', name: '海派银行', sector: '银行', gene: 'value', factorSector: '金融与地产', beta: 0.54, segment: '零售银行与按揭', price: 12.5, vol: 0.011, dividend: 0.052 },
  { id: 'cn4', category: 'cn', code: '301760', name: '新强医科', sector: '医药医疗', gene: 'growth', factorSector: '医药医疗', beta: 1.05, segment: '医疗器械与创新药', price: 48.3, vol: 0.025, dividend: 0.012 },
  { id: 'cn5', category: 'cn', code: '688981', name: '宇腾科技', sector: '硬件', gene: 'growth', factorSector: '科技与通信', beta: 1.35, segment: '芯片与计算设备', price: 73.2, vol: 0.033, dividend: 0 },
  { id: 'cn6', category: 'cn', code: '601888', name: '香缨零售', sector: '零售', gene: 'value', factorSector: '品牌消费与渠道', beta: 0.9, segment: '百货与旅游零售', price: 21.6, vol: 0.019, dividend: 0.025 },
  { id: 'cn7', category: 'cn', code: '600900', name: '通天智造', sector: '制造业', gene: 'cyclical', factorSector: '工业制造与材料', beta: 1.12, segment: '精密代工与自动化产线', price: 35.4, vol: 0.024, dividend: 0.012 },
  { id: 'cn8', category: 'cn', code: '601919', name: '墨工集团', sector: '机械', gene: 'cyclical', factorSector: '工业制造与材料', beta: 1.08, segment: '工业设备与精密机床', price: 26.8, vol: 0.023, dividend: 0.02 },
  { id: 'cn9', category: 'cn', code: '601012', name: '灵梦社', sector: '软件', gene: 'growth', factorSector: '科技与通信', beta: 1.26, segment: '应用软件与游戏引擎', price: 52.7, vol: 0.031, dividend: 0 },
  { id: 'cn10', category: 'cn', code: '600030', name: '智堡金控', sector: '非银', gene: 'value', factorSector: '金融与地产', beta: 0.94, segment: '证券经纪与保险', price: 23.5, vol: 0.024, dividend: 0.038 },
  { id: 'cn11', category: 'cn', code: '601318', name: '万世地产', sector: '地产', gene: 'cyclical', factorSector: '金融与地产', beta: 1.25, segment: '住宅开发', price: 8.9, vol: 0.03, dividend: 0.022 },
  { id: 'cn12', category: 'cn', code: '002475', name: '钟金工材', sector: '材料', gene: 'cyclical', factorSector: '工业制造与材料', beta: 1.04, segment: '工程金属与建材', price: 15.4, vol: 0.022, dividend: 0.026 },
  { id: 'gl1', category: 'global', code: 'BANA', name: 'Banana Tech', sector: '消费电子', gene: 'growth', factorSector: '科技与通信', beta: 0.99, segment: '智能终端', price: 96.8, vol: 0.021, dividend: 0.006 },
  { id: 'gl2', category: 'global', code: 'FORZ', name: '4-Z', sector: '硬件', gene: 'growth', factorSector: '科技与通信', beta: 1.55, segment: '算力芯片', price: 86.4, vol: 0.038, dividend: 0 },
  { id: 'gl3', category: 'global', code: 'MCHD', name: 'Macrohard', sector: '软件', gene: 'growth', factorSector: '科技与通信', beta: 0.92, segment: '企业云与订阅软件', price: 128.6, vol: 0.019, dividend: 0.008 },
  { id: 'gl4', category: 'global', code: 'ALIN', name: 'ALLIN', sector: '化工', gene: 'cyclical', factorSector: '工业制造与材料', beta: 1.12, segment: '基础化工与合成材料', price: 44.7, vol: 0.025, dividend: 0.024 },
  { id: 'gl5', category: 'global', code: 'SPGO', name: 'SpaceGo', sector: '火箭', gene: 'growth', factorSector: '工业制造与材料', beta: 1.65, segment: '商业发射与可回收火箭', price: 68.9, vol: 0.048, dividend: 0 },
  { id: 'gl6', category: 'global', code: 'BUYN', name: 'Buyitnow', sector: '电商', gene: 'growth', factorSector: '品牌消费与渠道', beta: 1.22, segment: '线上零售与物流', price: 103.2, vol: 0.028, dividend: 0 },
  { id: 'gl7', category: 'global', code: 'MZ', name: 'MZ', sector: '金融', gene: 'value', factorSector: '金融与地产', beta: 1.1, segment: '跨境投行与资产管理', price: 72.6, vol: 0.022, dividend: 0.028 },
  { id: 'gl8', category: 'global', code: 'EUNO', name: 'Euno', sector: '医药', gene: 'growth', factorSector: '医药医疗', beta: 1, segment: '创新药研发', price: 92.4, vol: 0.024, dividend: 0.014 },
  { id: 'gl9', category: 'global', code: 'OIL', name: 'O.I.L', sector: '能源', gene: 'cyclical', factorSector: '能源与工业金属', beta: 1.13, segment: '油气勘探与生产', price: 58.7, vol: 0.025, dividend: 0.045 },
  { id: 'gl10', category: 'global', code: 'DRML', name: 'Dreamland', sector: '娱乐', gene: 'value', factorSector: '品牌消费与渠道', beta: 1.15, segment: '影视制作与游戏发行', price: 36.4, vol: 0.027, dividend: 0.01 },
  { id: 'gl11', category: 'global', code: 'MOGV', name: 'Mougavulin', sector: '饮料', gene: 'value', factorSector: '品牌消费与渠道', beta: 0.67, segment: '陈年威士忌', price: 78.5, vol: 0.015, dividend: 0.03 },
  { id: 'gl12', category: 'global', code: 'MNSK', name: 'Minsky', sector: '运输', gene: 'cyclical', factorSector: '运输物流', beta: 1.25, segment: '远洋运输与物流', price: 32.8, vol: 0.029, dividend: 0.032 },
  { id: 'fi1', category: 'fi', code: 'CN02Y', name: '2年期国债', sector: '主权国债', gene: 'bond', factorSector: '主权国债', beta: 0.85, segment: '国债·2.4%', price: 100.12, vol: 0.001, coupon: 0.024, rating: 'AAA', risk: 0 },
  { id: 'fi2', category: 'fi', code: 'CN10Y', name: '10年期国债', sector: '主权国债', gene: 'bond', factorSector: '主权国债', beta: 0.88, segment: '国债·3.4%', price: 101.45, vol: 0.003, coupon: 0.034, rating: 'AAA', risk: 0 },
  { id: 'fi3', category: 'fi', code: 'CN30Y', name: '30年超长债', sector: '主权国债', gene: 'bond', factorSector: '主权国债', beta: 0.9, segment: '国债·4.0%', price: 103.80, vol: 0.008, coupon: 0.04, rating: 'AAA', risk: 0 },
  { id: 'fi4', category: 'fi', code: 'US10Y', name: '10年期美债', sector: '主权国债', gene: 'bond', factorSector: '主权国债', beta: 0.88, segment: '美债·3.8%', price: 100.25, vol: 0.004, coupon: 0.038, rating: 'AAA', risk: 0 },
  { id: 'fi5', category: 'fi', code: 'US30MBS', name: '30年期MBS', sector: '结构化固收', gene: 'bond', factorSector: '信用债与结构融资', beta: 0.54, segment: '抵押贷款证券·5.6%', price: 99.85, vol: 0.008, coupon: 0.056, rating: 'AA+', risk: 0.008 },
  { id: 'fi6', category: 'fi', code: 'IG-TECH', name: '投资级科技债', sector: '公司债', gene: 'bond', factorSector: '信用债与结构融资', beta: 0.48, segment: '投资级信用债·5.2%', price: 98.90, vol: 0.006, coupon: 0.052, rating: 'AA', risk: 0.002 },
  { id: 'fi7', category: 'fi', code: 'HY-PROP', name: '垃圾级地产债', sector: '公司债', gene: 'bond', factorSector: '信用债与结构融资', beta: 0.8, segment: '高息信用债·11.5%', price: 86.50, vol: 0.028, coupon: 0.115, rating: 'B+', risk: 0.065 },
  { id: 'fi8', category: 'fi', code: 'AUTO-ABS', name: '汽车金融ABS', sector: '结构化固收', gene: 'bond', factorSector: '信用债与结构融资', beta: 0.42, segment: '车贷资产证券·5.4%', price: 100.30, vol: 0.005, coupon: 0.054, rating: 'AA+', risk: 0.002 },
  { id: 'fi9', category: 'fi', code: 'IND-REIT', name: '工业REITs', sector: '结构化固收', gene: 'bond', factorSector: '信用债与结构融资', beta: 0.65, segment: '工业地产信托·6.8%', price: 97.60, vol: 0.014, coupon: 0.068, rating: 'A', risk: 0.012 },
  { id: 'fi10', category: 'fi', code: 'TECH-PC', name: '科技私募信贷', sector: '私募信贷', gene: 'bond', factorSector: '信用债与结构融资', beta: 0.76, segment: '私募信贷·10.8%', price: 93.40, vol: 0.022, coupon: 0.108, rating: 'BB', risk: 0.048 },
  { id: 'fi11', category: 'fi', code: 'CN-CD1Y', name: '1年银行存单', sector: '银行存单', gene: 'bond', factorSector: '主权国债', beta: 0.16, segment: '人民币存单·2.1%', price: 100.00, vol: 0.00035, coupon: 0.021, rating: 'AAA', risk: 0 },
  { id: 'fi12', category: 'fi', code: 'US-CD1Y', name: '1年美元存单', sector: '银行存单', gene: 'bond', factorSector: '主权国债', beta: 0.2, segment: '美元存单·3.6%', price: 100.00, vol: 0.00045, coupon: 0.036, rating: 'AAA', risk: 0 },
  { id: 'cm1', category: 'comm', code: 'AU9999', name: '黄金', sector: '贵金属', gene: 'comm', factorSector: '贵金属', beta: 0.5, segment: '避险贵金属 · 盎司/克', price: 218.5, vol: 0.015 },
  { id: 'cm2', category: 'comm', code: 'OIL888', name: '原油', sector: '国际能源与工业金属', gene: 'comm', factorSector: '能源与工业金属', beta: 0.74, segment: '国际能源 · 强周期波动', price: 425.0, vol: 0.032 },
  { id: 'cm3', category: 'comm', code: 'CU8888', name: '铜', sector: '国际能源与工业金属', gene: 'comm', factorSector: '能源与工业金属', beta: 0.68, segment: '铜博士 · 基建与制造', price: 386.4, vol: 0.022 },
  { id: 'cm4', category: 'comm', code: 'BTC', name: '比特币', sector: '数字资产', gene: 'comm', factorSector: '数字资产', beta: 0.62, segment: '数字资产 · 超高波动', price: 92.6, vol: 0.082 },
  { id: 'al1', category: 'alt', code: 'HOUSE1', name: '张江地铁一居', sector: '上海房产', gene: 'alt', factorSector: '上海房产', beta: 0.61, segment: '房产·首付30%', price: 1200000, vol: 0.006, down: 0.3, rent: 4200 },
  { id: 'al2', category: 'alt', code: 'HOUSE2', name: '徐汇学区小户', sector: '上海房产', gene: 'alt', factorSector: '上海房产', beta: 0.64, segment: '房产·首付30%', price: 3200000, vol: 0.007, down: 0.3, rent: 8500 },
  { id: 'al3', category: 'alt', code: 'HOUSE3', name: '静安老洋房', sector: '上海房产', gene: 'alt', factorSector: '上海房产', beta: 0.66, segment: '房产·稀缺独栋', price: 6800000, vol: 0.008, down: 0.35, rent: 15500 },
  { id: 'al4', category: 'alt', code: 'HOUSE4', name: '陆家嘴大平层', sector: '上海房产', gene: 'alt', factorSector: '上海房产', beta: 0.7, segment: '房产·顶级江景', price: 18000000, vol: 0.009, down: 0.4, rent: 44000 },
  { id: 'al5', category: 'alt', code: 'CARD1', name: '初代喷火龙PSA10', sector: '绝版卡牌', gene: 'alt', factorSector: '绝版卡牌', beta: 0.69, segment: '卡牌·PSA10', price: 45000, vol: 0.024 },
  { id: 'al6', category: 'alt', code: 'CARD2', name: '黑莲花初版', sector: '绝版卡牌', gene: 'alt', factorSector: '绝版卡牌', beta: 0.65, segment: '卡牌·绝版金标', price: 280000, vol: 0.020 },
  { id: 'al7', category: 'alt', code: 'CARD3', name: '乔丹签名折卡', sector: '绝版卡牌', gene: 'alt', factorSector: '绝版卡牌', beta: 0.68, segment: '卡牌·球星卡', price: 120000, vol: 0.022 },
  { id: 'al8', category: 'alt', code: 'CARD4', name: '梅西1/1绝版卡', sector: '绝版卡牌', gene: 'alt', factorSector: '绝版卡牌', beta: 0.67, segment: '卡牌·孤品卡', price: 180000, vol: 0.028 },
  { id: 'al9', category: 'alt', code: 'ART1', name: '海派水墨立轴', sector: '高端画作', gene: 'alt', factorSector: '高端画作', beta: 0.55, segment: '画作·朵云轩', price: 65000, vol: 0.012 },
  { id: 'al10', category: 'alt', code: 'ART2', name: '民国油画风景', sector: '高端画作', gene: 'alt', factorSector: '高端画作', beta: 0.58, segment: '画作·外滩源', price: 150000, vol: 0.014 },
  { id: 'al11', category: 'alt', code: 'ART3', name: '当代先锋画作', sector: '高端画作', gene: 'alt', factorSector: '高端画作', beta: 0.62, segment: '画作·西岸拍', price: 420000, vol: 0.021 },
  { id: 'al12', category: 'alt', code: 'ART4', name: '清代宫廷手卷', sector: '高端画作', gene: 'alt', factorSector: '高端画作', beta: 0.64, segment: '画作·秋拍重器', price: 1800000, vol: 0.016 },
]
const coverage = {
  "cn1": "b03",
  "cn2": "p03",
  "cn3": "p04",
  "cn4": "b06",
  "cn5": "n03",
  "cn6": "b03",
  "cn7": "p05",
  "cn8": "p05",
  "cn9": "b07",
  "cn10": "n01",
  "cn11": "p02",
  "cn12": "n10",
  "gl1": "p01",
  "gl2": "b05",
  "gl3": "b07",
  "gl4": "p03",
  "gl5": "p05",
  "gl6": "b03",
  "gl7": "g01",
  "gl8": "b06",
  "gl9": "p03",
  "gl10": "b12",
  "gl11": "b03",
  "gl12": "b04",
  "fi1": "n09",
  "fi2": "n09",
  "fi3": "g02",
  "fi4": "g04",
  "fi5": "n06",
  "fi6": "b01",
  "fi7": "b02",
  "fi8": "b02",
  "fi9": "b01",
  "fi10": "g04",
  "fi11": "b02",
  "fi12": "b02",
  "cm1": "g02",
  "cm2": "p03",
  "cm3": "n10",
  "cm4": "b08",
  "al1": "n08",
  "al2": "b09",
  "al3": "r01",
  "al4": "p02",
  "al5": "n07",
  "al6": "p06",
  "al7": "p06",
  "al8": "n07",
  "al9": "n11",
  "al10": "b10",
  "al11": "b10",
  "al12": "g03"
} as Record<string, string>
export const assets: readonly Asset[] = listings.map(a => ({
  ...a,
  contactIds: [...new Set([...roster.filter(n => n.companyAssetId === a.id).map(n => n.id), coverage[a.id]])],
}))
