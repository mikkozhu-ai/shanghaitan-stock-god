import { scenes } from './scenes'

export interface FiveStats { background: number; ability: number; wealth: number; charm: number; vitality: number }
export type Stat = keyof FiveStats
export const statKeys = ['background', 'ability', 'wealth', 'charm', 'vitality'] as const
export const places = [
  { id: 'mall', name: '高级商场', scene: scenes.jingan.src },
  { id: 'school', name: '沪上名校', scene: scenes.wutong.src },
  { id: 'tea', name: '精致饭店与老茶楼', scene: scenes.bund.src },
  { id: 'cafe', name: '陆家嘴咖啡厅', scene: scenes.lujiazui.src },
  { id: 'gallery', name: '西岸美术馆与古玩市集', scene: scenes.wutong.src },
  { id: 'gym', name: '前滩滨江健身会所', scene: scenes.qiantan.src },
] as const
export type PlaceId = typeof places[number]['id']
function gear(id: string, name: string, price: number, bonus: Partial<FiveStats>) { return { id, name, price, bonus } }
export const equipment = [
  gear('suit', '定制西装', 7200, { background: 3, charm: 2 }), gear('watch', '机械腕表', 18000, { wealth: 5 }),
  gear('case', '鳄鱼皮公文包', 12000, { background: 4 }), gear('loupe', '鉴宝放大镜', 1800, { ability: 2 }),
  gear('headphones', '降噪耳机', 3200, { ability: 3 }), gear('coat', '高定风衣', 8800, { charm: 5 }),
  gear('wallet', '黑卡夹', 5000, { wealth: 3 }), gear('shoes', '缓震跑鞋', 1500, { vitality: 2 }),
  gear('pen', '签字金笔', 4800, { background: 2, ability: 1 }), gear('brooch', '海派胸针', 3600, { charm: 3 }),
  gear('band', '训练腕带', 1200, { vitality: 1, ability: 1 }), gear('racket', '碳纤维球拍', 2800, { vitality: 3 }),
]
export interface Service { id: string; placeId: PlaceId; name: string; price: number; energy: number; recover: number; xp: Partial<FiveStats> }
export const services: Service[] = [
  { id: 'browse', placeId: 'mall', name: '看橱窗', price: 50, energy: 1, recover: 0, xp: { charm: 5 } },
  { id: 'creditLab', placeId: 'school', name: '信用建模课', price: 1800, energy: 2, recover: 0, xp: { ability: 28 } },
  { id: 'seminar', placeId: 'school', name: '家族金融研讨班', price: 2400, energy: 2, recover: 0, xp: { background: 15, wealth: 12 } },
  { id: 'meal', placeId: 'tea', name: '本帮晚餐', price: 680, energy: 0, recover: 20, xp: { vitality: 5 } },
  { id: 'teaTalk', placeId: 'tea', name: '听茶话市', price: 240, energy: 1, recover: 3, xp: { background: 8 } },
  { id: 'coffee', placeId: 'cafe', name: '咖啡圆桌', price: 80, energy: 1, recover: 0, xp: { charm: 8, ability: 6 } },
  { id: 'preview', placeId: 'gallery', name: '预展导览', price: 180, energy: 1, recover: 0, xp: { background: 10, charm: 6 } },
  { id: 'training', placeId: 'gym', name: '滨江体训', price: 160, energy: 1, recover: 3, xp: { vitality: 15 } },
]
