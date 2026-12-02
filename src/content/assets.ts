import { roster } from './roster'
export const sectors = ["白酒消费", "动力电池与光伏", "半导体与AI算力", "银行保险券商", "创新医药", "航运周期", "高息信用债与CLO", "主权国债", "贵金属", "国际能源与工业金属", "数字资产", "上海房产", "绝版卡牌", "高端画作"] as const
export type Sector = typeof sectors[number]
export const categories = { cn: '内股', global: '外股', fi: '固收', comm: '大宗/币', alt: '藏品/房产' } as const
export type Category = keyof typeof categories
export interface Asset {
  id: string
  category: Category
  code: string
  name: string
  sector: Sector
  contactIds: string[]
  segment: string
  price: number
  vol: number
  coupon?: number
  rating?: string
  /** 每周在信用紧缩期发生减记的概率 */
  risk?: number
  down?: number
  rent?: number
}

const listings: Omit<Asset, 'contactIds'>[] = [
  { id: 'cn1', category: 'cn', code: '601519', name: '沪江茅韵', sector: '白酒消费', segment: '高端白酒', price: 118.4, vol: 0.018 },
  { id: 'cn2', category: 'cn', code: '301750', name: '浦江宁能', sector: '动力电池与光伏', segment: '动力电池', price: 42.8, vol: 0.026 },
  { id: 'cn3', category: 'cn', code: '601036', name: '申城招商行', sector: '银行保险券商', segment: '零售银行', price: 16.2, vol: 0.012 },
  { id: 'cn4', category: 'cn', code: '301760', name: '东方医械', sector: '创新医药', segment: '医疗器械', price: 54.6, vol: 0.016 },
  { id: 'cn5', category: 'cn', code: '688981', name: '张江晶圆', sector: '半导体与AI算力', segment: '半导体制造', price: 31.5, vol: 0.032 },
  { id: 'cn6', category: 'cn', code: '601888', name: '沪上免税', sector: '白酒消费', segment: '消费免税', price: 68.2, vol: 0.022 },
  { id: 'cn7', category: 'cn', code: '600900', name: '长江水电', sector: '动力电池与光伏', segment: '高息公用', price: 12.9, vol: 0.008 },
  { id: 'cn8', category: 'cn', code: '601919', name: '海通海运', sector: '航运周期', segment: '周期航运', price: 9.75, vol: 0.030 },
  { id: 'cn9', category: 'cn', code: '601012', name: '华东光伏', sector: '动力电池与光伏', segment: '光伏组件', price: 24.1, vol: 0.028 },
  { id: 'cn10', category: 'cn', code: '600030', name: '申江证券', sector: '银行保险券商', segment: '头部券商', price: 18.6, vol: 0.025 },
  { id: 'cn11', category: 'cn', code: '601318', name: '陆家嘴保险', sector: '银行保险券商', segment: '综合保险', price: 39.4, vol: 0.016 },
  { id: 'cn12', category: 'cn', code: '002475', name: '江南智造', sector: '半导体与AI算力', segment: '精密电子', price: 27.3, vol: 0.024 },
  { id: 'gl1', category: 'global', code: 'QGTK', name: '青果科技', sector: '半导体与AI算力', segment: '智能生态', price: 64.5, vol: 0.019 },
  { id: 'gl2', category: 'global', code: 'YSXP', name: '英算芯片', sector: '半导体与AI算力', segment: 'AI算力GPU', price: 38.2, vol: 0.038 },
  { id: 'gl3', category: 'global', code: 'WYRJ', name: '微云软件', sector: '半导体与AI算力', segment: '企业云软件', price: 82.0, vol: 0.016 },
  { id: 'gl4', category: 'global', code: 'QEHL', name: '企鹅互联', sector: '白酒消费', segment: '社交游戏', price: 49.6, vol: 0.024 },
  { id: 'gl5', category: 'global', code: 'DJQC', name: '电驹汽车', sector: '动力电池与光伏', segment: '全球电车', price: 33.4, vol: 0.042 },
  { id: 'gl6', category: 'global', code: 'YLDS', name: '雨林电商', sector: '半导体与AI算力', segment: '电商+云', price: 91.8, vol: 0.022 },
  { id: 'gl7', category: 'global', code: 'JGSS', name: '极光搜索', sector: '半导体与AI算力', segment: '搜索广告', price: 76.4, vol: 0.018 },
  { id: 'gl8', category: 'global', code: 'MTYL', name: '麦田医疗', sector: '创新医药', segment: '全球创新药', price: 112.0, vol: 0.020 },
  { id: 'gl9', category: 'global', code: 'XHGK', name: '星河光刻', sector: '半导体与AI算力', segment: '光刻机垄断', price: 145.5, vol: 0.026 },
  { id: 'gl10', category: 'global', code: 'GSBK', name: '高盛投行', sector: '银行保险券商', segment: '海外投行', price: 58.9, vol: 0.021 },
  { id: 'gl11', category: 'global', code: 'BKKG', name: '伯克控股', sector: '银行保险券商', segment: '价值旗舰', price: 188.0, vol: 0.010 },
  { id: 'gl12', category: 'global', code: 'HNYL', name: '红牛饮料', sector: '白酒消费', segment: '全球消费', price: 46.2, vol: 0.011 },
  { id: 'fi1', category: 'fi', code: 'CN01Y', name: '1年期短国债', sector: '主权国债', segment: '国债·2.2%', price: 100.12, vol: 0.001, coupon: 0.022, rating: 'AAA', risk: 0 },
  { id: 'fi2', category: 'fi', code: 'CN10Y', name: '10年期国债', sector: '主权国债', segment: '国债·3.4%', price: 101.45, vol: 0.003, coupon: 0.034, rating: 'AAA', risk: 0 },
  { id: 'fi3', category: 'fi', code: 'CN30Y', name: '30年超长债', sector: '主权国债', segment: '国债·4.0%', price: 103.80, vol: 0.008, coupon: 0.04, rating: 'AAA', risk: 0 },
  { id: 'fi4', category: 'fi', code: 'CB-AA+', name: '国网城投债', sector: '高息信用债与CLO', segment: '公司债·4.6%', price: 99.85, vol: 0.004, coupon: 0.046, rating: 'AA+', risk: 0.001 },
  { id: 'fi5', category: 'fi', code: 'CB-AA', name: '蓝筹科技债', sector: '高息信用债与CLO', segment: '公司债·5.4%', price: 98.90, vol: 0.006, coupon: 0.054, rating: 'AA', risk: 0.002 },
  { id: 'fi6', category: 'fi', code: 'CB-HY', name: '房企高息债', sector: '高息信用债与CLO', segment: '公司债·9.2%', price: 88.40, vol: 0.024, coupon: 0.092, rating: 'BBB', risk: 0.045 },
  { id: 'fi7', category: 'fi', code: 'ABS-A', name: '车贷优先ABS', sector: '高息信用债与CLO', segment: 'ABS·5.2%', price: 100.30, vol: 0.005, coupon: 0.052, rating: 'AA+', risk: 0.001 },
  { id: 'fi8', category: 'fi', code: 'ABS-B', name: '消费分期ABS', sector: '高息信用债与CLO', segment: 'ABS·7.0%', price: 97.60, vol: 0.011, coupon: 0.07, rating: 'A', risk: 0.01 },
  { id: 'fi9', category: 'fi', code: 'CMBS', name: '商业地产CMBS', sector: '高息信用债与CLO', segment: 'ABS·8.8%', price: 92.10, vol: 0.018, coupon: 0.088, rating: 'BBB+', risk: 0.035 },
  { id: 'fi10', category: 'fi', code: 'CLO-AAA', name: 'CLO-AAA优先', sector: '高息信用债与CLO', segment: 'CLO·5.8%', price: 100.60, vol: 0.006, coupon: 0.058, rating: 'AAA', risk: 0.0004 },
  { id: 'fi11', category: 'fi', code: 'CLO-BBB', name: 'CLO-BBB夹层', sector: '高息信用债与CLO', segment: 'CLO·9.5%', price: 94.20, vol: 0.017, coupon: 0.095, rating: 'BBB', risk: 0.055 },
  { id: 'fi12', category: 'fi', code: 'CLO-EQ', name: 'CLO劣后权益', sector: '高息信用债与CLO', segment: 'CLO·16.5%', price: 79.50, vol: 0.036, coupon: 0.165, rating: 'Equity', risk: 0.095 },
  { id: 'cm1', category: 'comm', code: 'AU9999', name: '黄金', sector: '贵金属', segment: '避险贵金属 · 盎司/克', price: 218.5, vol: 0.015 },
  { id: 'cm2', category: 'comm', code: 'OIL888', name: '原油', sector: '国际能源与工业金属', segment: '国际能源 · 强周期波动', price: 425.0, vol: 0.032 },
  { id: 'cm3', category: 'comm', code: 'CU8888', name: '铜', sector: '国际能源与工业金属', segment: '铜博士 · 基建与制造', price: 386.4, vol: 0.022 },
  { id: 'cm4', category: 'comm', code: 'BTC', name: '比特币', sector: '数字资产', segment: '数字资产 · 超高波动', price: 92.6, vol: 0.055 },
  { id: 'al1', category: 'alt', code: 'HOUSE1', name: '张江地铁一居', sector: '上海房产', segment: '房产·首付30%', price: 1200000, vol: 0.006, down: 0.3, rent: 4200 },
  { id: 'al2', category: 'alt', code: 'HOUSE2', name: '徐汇学区小户', sector: '上海房产', segment: '房产·首付30%', price: 3200000, vol: 0.007, down: 0.3, rent: 8500 },
  { id: 'al3', category: 'alt', code: 'HOUSE3', name: '静安老洋房', sector: '上海房产', segment: '房产·稀缺独栋', price: 6800000, vol: 0.008, down: 0.35, rent: 15500 },
  { id: 'al4', category: 'alt', code: 'HOUSE4', name: '陆家嘴大平层', sector: '上海房产', segment: '房产·顶级江景', price: 18000000, vol: 0.009, down: 0.4, rent: 44000 },
  { id: 'al5', category: 'alt', code: 'CARD1', name: '初代喷火龙PSA10', sector: '绝版卡牌', segment: '卡牌·PSA10', price: 45000, vol: 0.024 },
  { id: 'al6', category: 'alt', code: 'CARD2', name: '黑莲花初版', sector: '绝版卡牌', segment: '卡牌·绝版金标', price: 280000, vol: 0.020 },
  { id: 'al7', category: 'alt', code: 'CARD3', name: '乔丹签名折卡', sector: '绝版卡牌', segment: '卡牌·球星卡', price: 120000, vol: 0.022 },
  { id: 'al8', category: 'alt', code: 'CARD4', name: '梅西1/1绝版卡', sector: '绝版卡牌', segment: '卡牌·孤品卡', price: 180000, vol: 0.028 },
  { id: 'al9', category: 'alt', code: 'ART1', name: '海派水墨立轴', sector: '高端画作', segment: '画作·朵云轩', price: 65000, vol: 0.012 },
  { id: 'al10', category: 'alt', code: 'ART2', name: '民国油画风景', sector: '高端画作', segment: '画作·外滩源', price: 150000, vol: 0.014 },
  { id: 'al11', category: 'alt', code: 'ART3', name: '当代先锋画作', sector: '高端画作', segment: '画作·西岸拍', price: 420000, vol: 0.021 },
  { id: 'al12', category: 'alt', code: 'ART4', name: '清代宫廷手卷', sector: '高端画作', segment: '画作·秋拍重器', price: 1800000, vol: 0.016 },
]
const coverage = {
  "cn1": "b03",
  "cn2": "p05",
  "cn3": "p04",
  "cn4": "b06",
  "cn5": "n03",
  "cn6": "b03",
  "cn7": "p05",
  "cn8": "b04",
  "cn9": "p05",
  "cn10": "n01",
  "cn11": "b11",
  "cn12": "b05",
  "gl1": "b07",
  "gl2": "p01",
  "gl3": "b07",
  "gl4": "p01",
  "gl5": "p05",
  "gl6": "b07",
  "gl7": "b12",
  "gl8": "b06",
  "gl9": "b05",
  "gl10": "g01",
  "gl11": "g01",
  "gl12": "b03",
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
