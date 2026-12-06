import type { OutingSlot } from './outing'
import { growth } from './growth'
import { scenes } from './scenes'
import { buildStatRuleText } from './statUnlocks'

export interface FiveStats { background: number; ability: number; wealth: number; charm: number; vitality: number }
export type Stat = keyof FiveStats
export const statKeys = ['background', 'ability', 'wealth', 'charm', 'vitality'] as const
export const statRules: Record<Stat, string> = {
  background: '出身底子、人脉、声望合计。' + buildStatRuleText('background'),
  ability: '修炼积累经验，突破需结业、投资战绩与预判。' + buildStatRuleText('ability'),
  wealth: '按净资产对数换算。' + buildStatRuleText('wealth'),
  charm: '修炼积累经验，突破需熟人、委托与深交。' + buildStatRuleText('charm'),
  vitality: '修炼积累经验，突破需连续运动与半程马拉松。' + buildStatRuleText('vitality'),
}

/** 旧版 6 店铺类型 ID（保留给 roster.ts 的 encounterPlace 风格加权与旧存档迁移） */
export type LegacyPlaceId = 'mall' | 'school' | 'tea' | 'cafe' | 'gallery' | 'gym'
export type DistrictId = 'bund' | 'lujiazui' | 'jingan' | 'wutong' | 'zhangjiang' | 'qiantan'
export type PlaceId = LegacyPlaceId | DistrictId

export const legacyPlaceToDistrict: Record<LegacyPlaceId, DistrictId> = {
  mall: 'jingan',
  school: 'zhangjiang',
  tea: 'bund',
  cafe: 'lujiazui',
  gallery: 'wutong',
  gym: 'qiantan',
}

export interface District {
  id: DistrictId
  name: string
  vibe: string
  scene: string
  /** 像素上海地图（320x400）上的百分比坐标 */
  mapPos: { x: number; y: number }
}

export const districts: readonly District[] = [
  { id: 'bund', name: '外滩', vibe: '老钱、私行、私募', scene: scenes.bund.src, mapPos: { x: 28, y: 45 } },
  { id: 'lujiazui', name: '陆家嘴', vibe: '投行、券商、固收', scene: scenes.lujiazui.src, mapPos: { x: 62, y: 48 } },
  { id: 'jingan', name: '静安寺', vibe: '商场、地产、传媒', scene: scenes.jingan.src, mapPos: { x: 22, y: 22 } },
  { id: 'wutong', name: '梧桐区', vibe: '老洋房、收藏、二房东', scene: scenes.wutong.src, mapPos: { x: 23, y: 71 } },
  { id: 'zhangjiang', name: '张江', vibe: '芯片、医药、硬科技', scene: scenes.zhangjiang.src, mapPos: { x: 82, y: 66 } },
  { id: 'qiantan', name: '前滩', vibe: '宏观、大宗、新经济', scene: scenes.qiantan.src, mapPos: { x: 66, y: 84 } },
] as const

export const districtById = Object.fromEntries(districts.map(d => [d.id, d])) as Record<DistrictId, District>
export const districtByName = Object.fromEntries(districts.map(d => [d.name, d])) as Record<string, District>

export function normalizeDistrict(id: string): DistrictId {
  if (id in districtById) return id as DistrictId
  if (id in legacyPlaceToDistrict) return legacyPlaceToDistrict[id as LegacyPlaceId]
  if (id in districtByName) return districtByName[id].id
  return 'bund'
}

/** 兼容引用：指向六大城区 */
export const places = districts

export type VenueKind = 'train' | 'social' | 'rest' | 'shop' | 'night' | 'game'
export const venueKindLabels: Record<VenueKind, string> = {
  train: '修炼',
  social: '社交',
  rest: '休整',
  shop: '商店',
  night: '夜场', game: '对局',
}
export type VenueSpecial = 'freeSwap' | 'artDiscountRoll'
export interface VenueRequire {
  ability?: number
  vitality?: number
}
export interface Venue {
  id: string
  districtId: DistrictId
  kind: VenueKind
  name: string
  price: number
  energy: number
  xp: Partial<FiveStats>
  recover: number
  hours: readonly OutingSlot[]
  circle: number
  exercise?: boolean
  limit?: 'week' | 'month'
  require?: VenueRequire
  shopId?: ShopId
  special?: VenueSpecial
  effectDesc: string
  /** 对应 roster.encounterPlace 的风格加权 */
  stylePlace: LegacyPlaceId
}

export type ShopId = 'bundBoutique' | 'jinganMall' | 'geekShop' | 'tennisClub'
export type GearSlot = 'clothing' | 'accessory' | 'carry'
export const gearSlots = { clothing: '衣着', accessory: '配饰', carry: '随身' } as const
export interface Equipment { id: string; name: string; price: number; shopId: ShopId; slot: GearSlot; effect: string; art: string }
function gear(id: string, name: string, price: number, shopId: ShopId, slot: GearSlot, effect: string): Equipment {
  return { id, name, price, shopId, slot, effect, art: `./art/gear/${id}.png` }
}
export const equipment: readonly Equipment[] = [
  gear('suit', '定制西装', 7200, 'bundBoutique', 'clothing', '引荐成功率 +10%'),
  gear('pen', '签字金笔', 4800, 'bundBoutique', 'accessory', '委托声望 +1'),
  gear('case', '鳄鱼皮公文包', 12000, 'bundBoutique', 'carry', '陆家嘴、外滩调研准确度 +10%'),
  gear('coat', '高定风衣', 8800, 'jinganMall', 'clothing', '搭话成功率 +8%'),
  gear('brooch', '海派胸针', 3600, 'jinganMall', 'accessory', '请客有 25% 概率多得 1 人情'),
  gear('wallet', '黑卡夹', 5000, 'jinganMall', 'carry', '场所消费 −10%'),
  gear('headphones', '降噪耳机', 3200, 'geekShop', 'carry', '能力修炼经验 +20%'),
  gear('loupe', '鉴宝放大镜', 1800, 'geekShop', 'carry', '梧桐区与卡店调研准确度 +10%'),
  gear('band', '训练腕带', 1200, 'geekShop', 'accessory', '每周第二次修炼保留 80% 经验'),
  gear('watch', '机械腕表', 18000, 'tennisClub', 'accessory', '凌晨出门照常恢复精力'),
  gear('shoes', '缓震跑鞋', 1500, 'tennisClub', 'clothing', '运动体力经验 +25%'),
  gear('racket', '碳纤维球拍', 2800, 'tennisClub', 'carry', '运动场所熟人人情额外 +1'),
]
export const equipmentById = Object.fromEntries(equipment.map(e => [e.id, e])) as Record<string, Equipment>

export const venues: readonly Venue[] = [
  // 外滩
  { id: 'teaTalk', districtId: 'bund', kind: 'social', name: '老茶楼听茶话市', price: 240, energy: 1, xp: growth.venueXp.teaTalk, recover: 0, circle: 0, hours: ['evening', 'weekend'], effectDesc: '', stylePlace: 'tea' },
  { id: 'bundBoutique', districtId: 'bund', kind: 'shop', name: '外滩源买手店', price: 0, energy: 1, xp: {}, recover: 0, circle: 1, hours: ['evening', 'weekend'], shopId: 'bundBoutique', effectDesc: '西装 / 金笔 / 公文包', stylePlace: 'mall' },
  { id: 'jazzBar', districtId: 'bund', kind: 'night', name: '和平饭店爵士吧', price: 1200, energy: 1, xp: growth.venueXp.jazzBar, recover: 0, circle: 1, hours: ['evening', 'weekend'], effectDesc: '', stylePlace: 'tea' },
  // 陆家嘴
  { id: 'coffee', districtId: 'lujiazui', kind: 'social', name: '金融咖啡圆桌', price: 80, energy: 1, xp: growth.venueXp.coffee, recover: 0, circle: 0, hours: ['dawn', 'weekend'], effectDesc: '', stylePlace: 'cafe' },
  { id: 'cfaNight', districtId: 'lujiazui', kind: 'train', name: '陆家嘴夜校·CFA', price: 1800, energy: 2, xp: growth.venueXp.cfaNight, recover: 0, circle: 0, hours: ['evening', 'weekend'], effectDesc: '', stylePlace: 'school' },
  { id: 'privateBanquet', districtId: 'lujiazui', kind: 'social', name: '私行闭门晚宴', price: 6800, energy: 1, xp: growth.venueXp.privateBanquet, recover: 0, circle: 2, hours: ['evening'], effectDesc: '私行客户交流会', stylePlace: 'mall' },
  // 静安寺
  { id: 'jinganMall', districtId: 'jingan', kind: 'shop', name: '高级商场', price: 0, energy: 1, xp: {}, recover: 0, circle: 0, hours: ['evening', 'weekend'], shopId: 'jinganMall', effectDesc: '风衣 / 胸针 / 黑卡夹', stylePlace: 'mall' },
  { id: 'templeIncense', districtId: 'jingan', kind: 'rest', name: '静安寺上香', price: 100, energy: 0, xp: {}, recover: 2, circle: 0, hours: ['dawn', 'weekend'], limit: 'month', special: 'freeSwap', effectDesc: '精力 +2 · 下次商K/牌局保底对子', stylePlace: 'gallery' },
  { id: 'schoolHouseTour', districtId: 'jingan', kind: 'social', name: '学区房看房团', price: 0, energy: 1, xp: growth.venueXp.schoolHouseTour, recover: 0, circle: 0, hours: ['weekend'], effectDesc: '随团看房', stylePlace: 'mall' },
  // 梧桐区
  { id: 'villaTea', districtId: 'wutong', kind: 'social', name: '老洋房下午茶', price: 420, energy: 1, xp: growth.venueXp.villaTea, recover: 0, circle: 1, hours: ['evening', 'weekend'], effectDesc: '', stylePlace: 'tea' },
  { id: 'alleyWonton', districtId: 'wutong', kind: 'rest', name: '弄堂菜场+小馄饨', price: 35, energy: 0, xp: growth.venueXp.alleyWonton, recover: 1, circle: 0, hours: ['dawn', 'weekend'], limit: 'week', effectDesc: '精力 +1', stylePlace: 'tea' },
  { id: 'antiqueMarket', districtId: 'wutong', kind: 'train', name: '古玩市集淘货', price: 600, energy: 1, xp: growth.venueXp.antiqueMarket, recover: 0, circle: 0, hours: ['dawn', 'weekend'], special: 'artDiscountRoll', effectDesc: '10% 得八五折扫货', stylePlace: 'gallery' },
  // 张江
  { id: 'techSalon', districtId: 'zhangjiang', kind: 'social', name: '科技园技术沙龙', price: 0, energy: 1, xp: growth.venueXp.techSalon, recover: 0, circle: 0, hours: ['evening', 'weekend'], effectDesc: '', stylePlace: 'school' },
  { id: 'hackathon', districtId: 'zhangjiang', kind: 'train', name: '周末黑客松', price: 200, energy: 3, xp: growth.venueXp.hackathon, recover: 0, circle: 0, hours: ['weekend'], require: { ability: 30 }, effectDesc: '', stylePlace: 'school' },
  { id: 'geekShop', districtId: 'zhangjiang', kind: 'shop', name: '极客装备店', price: 0, energy: 1, xp: {}, recover: 0, circle: 0, hours: ['evening', 'weekend'], shopId: 'geekShop', effectDesc: '耳机 / 放大镜 / 腕带', stylePlace: 'school' },
  // 前滩
  { id: 'halfMarathon', districtId: 'qiantan', kind: 'train', name: '滨江半程马拉松', price: growth.marathon.price, energy: growth.marathon.energy, xp: { vitality: growth.marathon.xp }, recover: 0, circle: 0, hours: ['weekend'], exercise: true, limit: 'month', require: { vitality: growth.marathon.minVitality }, effectDesc: '按城市日历开跑', stylePlace: 'gym' },
  { id: 'training', districtId: 'qiantan', kind: 'train', name: '滨江健身', price: 160, energy: 1, exercise: true, xp: growth.venueXp.training, recover: 0, circle: 0, hours: ['dawn', 'evening', 'weekend'], effectDesc: '', stylePlace: 'gym' },
  { id: 'tennisClub', districtId: 'qiantan', kind: 'social', name: '网球俱乐部', price: 900, energy: 1, exercise: true, xp: growth.venueXp.tennisClub, recover: 0, circle: 1, hours: ['dawn', 'weekend'], shopId: 'tennisClub', effectDesc: '含内购装备', stylePlace: 'gym' },
  { id: 'privateCuisine', districtId: 'qiantan', kind: 'rest', name: '本帮私房菜', price: 680, energy: 0, xp: {}, recover: 2, circle: 1, hours: ['evening', 'weekend'], limit: 'week', effectDesc: '精力 +2（每周一次）', stylePlace: 'tea' },
  { id: 'shiliupuNight', districtId: 'bund', kind: 'night', name: '十六铺码头夜市', price: 320, energy: 1, xp: growth.venueXp.shiliupuNight, recover: 0, circle: 0, hours: ['evening', 'dawn'], effectDesc: '', stylePlace: 'tea' },
  { id: 'ifcSkyLounge', districtId: 'lujiazui', kind: 'social', name: '国金天台酒廊', price: 980, energy: 1, xp: growth.venueXp.ifcSkyLounge, recover: 0, circle: 2, hours: ['evening', 'weekend'], effectDesc: '', stylePlace: 'cafe' },
  { id: 'jiuguangTea', districtId: 'jingan', kind: 'rest', name: '久光会员茶室', price: 260, energy: 0, xp: growth.venueXp.jiuguangTea, recover: 2, circle: 1, hours: ['evening', 'weekend'], limit: 'week', effectDesc: '精力 +2', stylePlace: 'mall' },
  { id: 'juluGallery', districtId: 'wutong', kind: 'social', name: '巨鹿路私房画廊', price: 680, energy: 1, xp: growth.venueXp.juluGallery, recover: 0, circle: 2, hours: ['evening', 'weekend'], special: 'artDiscountRoll', effectDesc: '易得淘货券', stylePlace: 'gallery' },
  { id: 'chipNightTalk', districtId: 'zhangjiang', kind: 'train', name: '芯片实验室夜话', price: 420, energy: 1, xp: growth.venueXp.chipNightTalk, recover: 0, circle: 1, hours: ['evening', 'dawn'], effectDesc: '', stylePlace: 'school' },
  { id: 'riverYacht', districtId: 'qiantan', kind: 'social', name: '滨江游艇会', price: 1600, energy: 1, exercise: true, xp: growth.venueXp.riverYacht, recover: 0, circle: 3, hours: ['weekend'], effectDesc: '', stylePlace: 'gym' },
  { id: 'ktvClub', districtId: 'jingan', kind: 'game', name: '商K', price: 0, energy: 2, xp: {}, recover: 0, circle: 0, hours: ['evening', 'weekend'], effectDesc: '吹牛骰子', stylePlace: 'mall' },
  { id: 'cardRoom', districtId: 'bund', kind: 'game', name: '牌局', price: 0, energy: 2, xp: {}, recover: 0, circle: 0, hours: ['dawn', 'evening', 'weekend'], effectDesc: '蒙炸', stylePlace: 'tea' },
  { id: 'auctionVip', districtId: 'wutong', kind: 'social', name: '拍卖行贵宾预展', price: 3000, energy: 1, xp: { charm: 12 }, recover: 0, circle: 3, hours: ['weekend'], effectDesc: '会友', stylePlace: 'gallery' },
  { id: 'bundClub', districtId: 'bund', kind: 'social', name: '外滩源顶层会所', price: 12000, energy: 1, xp: { charm: 12 }, recover: 0, circle: 4, hours: ['evening', 'weekend'], effectDesc: '会友', stylePlace: 'tea' },
] as const

export const venueById = Object.fromEntries(venues.map(v => [v.id, v])) as Record<string, Venue>

/** 兼容旧服务 id 查询（供旧测试平滑过渡） */
export const legacyVenueAlias: Record<string, string> = {
  creditLab: 'cfaNight',
  seminar: 'cfaNight',
  meal: 'privateCuisine',
  browse: 'schoolHouseTour',
  preview: 'villaTea',
}
export const services = venues
