
import type { AssetCategory, AssetId, StockRegion } from '../types/game'

export const categories = [
  { id: 'stocks', label: '股票', feed: '股市', units: 10, lot: '手', unit: '股', rate: .0015, minimum: 1, color: '#d9ae68' },
  { id: 'bonds', label: '国债', feed: '国债', units: 10, lot: '份', unit: '张', rate: .0002, minimum: 1, color: '#6db4a2' },
  { id: 'commodities', label: '大宗/币', feed: '大宗/币', units: 1, lot: '份', unit: '份', rate: .0012, minimum: 1, color: '#c58465' },
  { id: 'collectibles', label: '藏品', feed: '藏品', units: 1, lot: '件', unit: '件', rate: .012, minimum: 10, color: '#b29bc8' },
  { id: 'property', label: '房产', feed: '房产', units: 1, lot: '套', unit: '套', rate: 0, minimum: 0, color: '#d6a85a' },
] as const
export const categoryById = Object.fromEntries(categories.map(category => [category.id, category])) as
  Record<AssetCategory, typeof categories[number]>

type Definition = {
  id: AssetId
  code: string
  name: string
  category: AssetCategory
  region?: StockRegion
  initial: number
  profile: string
  drift: readonly [number, number, number, number]
  volatility: number
  beta: number
  yield?: number
}

export const assets: readonly Definition[] = [
  { id: 'maoyun', code: '601519', name: '沪江茅韵', category: 'stocks', region: 'cn_stock', initial: 118, profile: '高端白酒 · 品牌与消费长线', drift: [.048, -.014, .105, .061], volatility: .072, beta: .73 },
  { id: 'ningneng', code: '301750', name: '浦江宁能', category: 'stocks', region: 'cn_stock', initial: 36.5, profile: '张江新能源 · 动力电池', drift: [.009, .078, .151, .027], volatility: .106, beta: 1.2 },
  { id: 'zhaoshang', code: '601036', name: '申城招商行', category: 'stocks', region: 'cn_stock', initial: 15.8, profile: '陆家嘴零售银行 · 信贷修复', drift: [.074, .027, .044, .023], volatility: .055, beta: 1.02 },
  { id: 'yixie', code: '301760', name: '东方医械', category: 'stocks', region: 'cn_stock', initial: 48, profile: '浦东医疗器械 · 刚需防御', drift: [.016, .031, .062, .046], volatility: .05, beta: .48 },
  { id: 'qingguo', code: 'QGTK', name: '青果科技', category: 'stocks', region: 'global_stock', initial: 62, profile: '全球智能终端 · 移动生态', drift: [.072, .117, .062, .081], volatility: .08, beta: .96 },
  { id: 'qie', code: 'QEHL', name: '企鹅互联', category: 'stocks', region: 'global_stock', initial: 44, profile: '港股社交游戏 · 平台经济', drift: [.041, .132, .072, .018], volatility: .101, beta: 1.08 },
  { id: 'dianju', code: 'DJQC', name: '电驹汽车', category: 'stocks', region: 'global_stock', initial: 28.5, profile: '全球电动车 · 高弹性成长', drift: [-.012, .038, .181, .063], volatility: .155, beta: 1.4 },
  { id: 'yingsuan', code: 'YSXP', name: '英算芯片', category: 'stocks', region: 'global_stock', initial: 32, profile: 'GPU 与算力 · AI 基建', drift: [.025, .043, .074, .215], volatility: .132, beta: 1.33 },
  { id: 'cn10y', code: '019501', name: '十年国债', category: 'bonds', initial: 100, profile: '参考年化 3.6% · 久期避险', drift: [.0005, .0003, .0004, .0004], volatility: .003, beta: -.044, yield: .036 },
  { id: 'treasury_short', code: '204001', name: '短期国债', category: 'bonds', initial: 100, profile: '参考年化 2.5% · 现金停泊', drift: [.0001, .0001, .0001, .0001], volatility: .0007, beta: -.007, yield: .025 },
  { id: 'gold', code: 'AU9999', name: '沪金现货（黄金）', category: 'commodities', initial: 215, profile: '贵金属 · 宽松与地缘避险', drift: [.044, -.022, .038, .079], volatility: .067, beta: -.54 },
  { id: 'copper', code: 'CU8888', name: '沪铜主力（铜）', category: 'commodities', initial: 380, profile: '工业金属 · 基建与制造', drift: [.099, -.029, .026, .056], volatility: .091, beta: 1.18 },
  { id: 'oil', code: 'OIL888', name: '国际原油（石油）', category: 'commodities', initial: 420, profile: '全球能源 · OPEC 与地缘', drift: [.056, -.062, -.044, .048], volatility: .172, beta: 1.28 },
  { id: 'crypto', code: 'BTCX', name: '比特链（数字币）', category: 'commodities', initial: 85, profile: '数字资产 · 流动性高波动', drift: [.004, .107, .146, .104], volatility: .226, beta: 1.68 },
  { id: 'painting', code: 'ART01', name: '海派名家字画', category: 'collectibles', initial: 38000, profile: '朵云轩 · 海派水墨', drift: [.021, .031, .038, .046], volatility: .029, beta: .45 },
  { id: 'porcelain', code: 'ART02', name: '清代官窑青花', category: 'collectibles', initial: 260000, profile: '静安鉴藏 · 官窑稀缺', drift: [.014, .029, .035, .039], volatility: .021, beta: .35 },
  { id: 'watch', code: 'ART03', name: '瑞士限量名表', category: 'collectibles', initial: 85000, profile: '外滩源藏家 · 限量溢价', drift: [.007, .025, .052, .028], volatility: .039, beta: .65 },
  { id: 'liquor', code: 'ART04', name: '陈年稀缺佳酿', category: 'collectibles', initial: 22000, profile: '沪上老酒 · 年份与消费', drift: [.026, -.009, .063, .032], volatility: .033, beta: .55 },
]
export const assetById = Object.fromEntries(assets.map(asset => [asset.id, asset])) as Record<AssetId, Definition>
