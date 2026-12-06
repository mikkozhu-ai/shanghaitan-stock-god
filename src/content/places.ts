import { scenes } from './scenes'
import { buildStatRuleText } from './statUnlocks'

export interface FiveStats { background: number; ability: number; wealth: number; charm: number; vitality: number }
export type Stat = keyof FiveStats
export const statKeys = ['background', 'ability', 'wealth', 'charm', 'vitality'] as const
export const statRules: Record<Stat, string> = {
  background: buildStatRuleText('background'),
  ability: buildStatRuleText('ability'),
  wealth: buildStatRuleText('wealth'),
  charm: buildStatRuleText('charm'),
  vitality: buildStatRuleText('vitality'),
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

export type VenueKind = 'train' | 'social' | 'rest' | 'shop' | 'night'
export const venueKindLabels: Record<VenueKind, string> = {
  train: '修炼',
  social: '社交',
  rest: '休整',
  shop: '商店',
  night: '夜场',
}
export const venueEncounterMul: Record<VenueKind, number> = {
  train: 1.0,
  social: 1.6,
  rest: 0.5,
  shop: 0.8,
  night: 1.3,
}

export type VenueSpecial = 'freeSwap' | 'houseRumor' | 'artDiscountRoll'
export interface VenueRequire {
  netWorth?: number
  ability?: number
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
  encounterMul: number
  nightOnly?: boolean
  limit?: 'day' | 'month'
  require?: VenueRequire
  minTier?: 'purple'
  shopId?: ShopId
  special?: VenueSpecial
  effectDesc: string
  /** 对应 roster.encounterPlace 的风格加权 */
  stylePlace: LegacyPlaceId
}

export type ShopId = 'bundBoutique' | 'jinganMall' | 'geekShop' | 'tennisClub'
export type EquipmentSetId = 'bundGent' | 'jinganElite' | 'zhangjiangGeek' | 'qiantanSport'

export interface Equipment {
  id: string
  name: string
  price: number
  bonus: Partial<FiveStats>
  shopId: ShopId
  setId: EquipmentSetId
  /** 装备专属像素立绘路径（位于 public/art/gear/） */
  art: string
}

export interface EquipmentSet {
  id: EquipmentSetId
  name: string
  shopId: ShopId
  items: readonly [string, string, string]
  desc: string
}

function gear(
  id: string,
  name: string,
  price: number,
  bonus: Partial<FiveStats>,
  shopId: ShopId,
  setId: EquipmentSetId,
): Equipment {
  return { id, name, price, bonus, shopId, setId, art: `./art/gear/${id}.png` }
}

export const equipment: readonly Equipment[] = [
  // 外滩源买手店（外滩绅士）
  gear('suit', '定制西装', 7200, { background: 3, charm: 2 }, 'bundBoutique', 'bundGent'),
  gear('pen', '签字金笔', 4800, { background: 2, ability: 1 }, 'bundBoutique', 'bundGent'),
  gear('case', '鳄鱼皮公文包', 12000, { background: 4 }, 'bundBoutique', 'bundGent'),
  // 静安寺高级商场（静安名流）
  gear('coat', '高定风衣', 8800, { charm: 5 }, 'jinganMall', 'jinganElite'),
  gear('brooch', '海派胸针', 3600, { charm: 3 }, 'jinganMall', 'jinganElite'),
  gear('wallet', '黑卡夹', 5000, { wealth: 3 }, 'jinganMall', 'jinganElite'),
  // 张江极客装备店（张江极客）
  gear('headphones', '降噪耳机', 3200, { ability: 3 }, 'geekShop', 'zhangjiangGeek'),
  gear('loupe', '鉴宝放大镜', 1800, { ability: 2 }, 'geekShop', 'zhangjiangGeek'),
  gear('band', '训练腕带', 1200, { vitality: 1, ability: 1 }, 'geekShop', 'zhangjiangGeek'),
  // 前滩网球俱乐部内购（前滩运动）
  gear('watch', '机械腕表', 18000, { wealth: 5 }, 'tennisClub', 'qiantanSport'),
  gear('shoes', '缓震跑鞋', 1500, { vitality: 2 }, 'tennisClub', 'qiantanSport'),
  gear('racket', '碳纤维球拍', 2800, { vitality: 3 }, 'tennisClub', 'qiantanSport'),
] as const

export const equipmentById = Object.fromEntries(equipment.map(e => [e.id, e])) as Record<string, Equipment>

export const equipmentSets: readonly EquipmentSet[] = [
  { id: 'bundGent', name: '外滩绅士', shopId: 'bundBoutique', items: ['suit', 'pen', 'case'], desc: '私行晚宴门槛降到 ¥100 万；声望每月 +1' },
  { id: 'jinganElite', name: '静安名流', shopId: 'jinganMall', items: ['coat', 'brooch', 'wallet'], desc: '所有场所消费再减 10%' },
  { id: 'zhangjiangGeek', name: '张江极客', shopId: 'geekShop', items: ['headphones', 'loupe', 'band'], desc: '修炼类场所经验 +20%' },
  { id: 'qiantanSport', name: '前滩运动', shopId: 'tennisClub', items: ['watch', 'shoes', 'racket'], desc: '每月精力上限 +1' },
] as const

export const venues: readonly Venue[] = [
  // 外滩
  { id: 'teaTalk', districtId: 'bund', kind: 'social', name: '老茶楼听茶话市', price: 240, energy: 1, xp: { background: 10 }, recover: 0, encounterMul: 1.6, effectDesc: '背景 +10', stylePlace: 'tea' },
  { id: 'bundBoutique', districtId: 'bund', kind: 'shop', name: '外滩源买手店', price: 0, energy: 1, xp: {}, recover: 0, encounterMul: 0.8, shopId: 'bundBoutique', effectDesc: '西装 / 金笔 / 公文包', stylePlace: 'mall' },
  { id: 'jazzBar', districtId: 'bund', kind: 'night', name: '和平饭店爵士吧', price: 1200, energy: 1, xp: { charm: 12, background: 6 }, recover: 0, encounterMul: 1.3, nightOnly: true, effectDesc: '魅力 +12 · 背景 +6', stylePlace: 'tea' },
  // 陆家嘴
  { id: 'coffee', districtId: 'lujiazui', kind: 'social', name: '金融咖啡圆桌', price: 80, energy: 1, xp: { ability: 6, charm: 6 }, recover: 0, encounterMul: 1.6, effectDesc: '能力 +6 · 魅力 +6', stylePlace: 'cafe' },
  { id: 'cfaNight', districtId: 'lujiazui', kind: 'train', name: '陆家嘴夜校·CFA', price: 1800, energy: 2, xp: { ability: 28 }, recover: 0, encounterMul: 1.0, effectDesc: '能力 +28', stylePlace: 'school' },
  { id: 'privateBanquet', districtId: 'lujiazui', kind: 'social', name: '私行闭门晚宴', price: 6800, energy: 1, xp: { wealth: 10, background: 10 }, recover: 0, encounterMul: 1.6, require: { netWorth: 2_000_000 }, minTier: 'purple', effectDesc: '财力 +10 · 背景 +10 · 仅抽紫卡以上', stylePlace: 'mall' },
  // 静安寺
  { id: 'jinganMall', districtId: 'jingan', kind: 'shop', name: '高级商场', price: 0, energy: 1, xp: {}, recover: 0, encounterMul: 0.8, shopId: 'jinganMall', effectDesc: '风衣 / 胸针 / 黑卡夹', stylePlace: 'mall' },
  { id: 'templeIncense', districtId: 'jingan', kind: 'rest', name: '静安寺上香', price: 100, energy: 0, xp: {}, recover: 2, encounterMul: 0.5, limit: 'month', special: 'freeSwap', effectDesc: '精力 +2 · 下次商K/牌局保底对子', stylePlace: 'gallery' },
  { id: 'schoolHouseTour', districtId: 'jingan', kind: 'social', name: '学区房看房团', price: 0, energy: 1, xp: {}, recover: 0, encounterMul: 1.6, special: 'houseRumor', effectDesc: '免费得一条上海房产传闻', stylePlace: 'mall' },
  // 梧桐区
  { id: 'villaTea', districtId: 'wutong', kind: 'social', name: '老洋房下午茶', price: 420, energy: 1, xp: { background: 8, charm: 6 }, recover: 0, encounterMul: 1.6, effectDesc: '背景 +8 · 魅力 +6', stylePlace: 'tea' },
  { id: 'alleyWonton', districtId: 'wutong', kind: 'rest', name: '弄堂菜场+小馄饨', price: 35, energy: 0, xp: { vitality: 3 }, recover: 1, encounterMul: 0.5, limit: 'day', effectDesc: '精力 +1 · 体力 +3', stylePlace: 'tea' },
  { id: 'antiqueMarket', districtId: 'wutong', kind: 'train', name: '古玩市集淘货', price: 600, energy: 1, xp: { ability: 10 }, recover: 0, encounterMul: 1.0, special: 'artDiscountRoll', effectDesc: '能力 +10 · 10% 得八五折扫货', stylePlace: 'gallery' },
  // 张江
  { id: 'techSalon', districtId: 'zhangjiang', kind: 'social', name: '科技园技术沙龙', price: 0, energy: 1, xp: { ability: 10 }, recover: 0, encounterMul: 1.6, effectDesc: '能力 +10', stylePlace: 'school' },
  { id: 'hackathon', districtId: 'zhangjiang', kind: 'train', name: '周末黑客松', price: 200, energy: 3, xp: { ability: 45, vitality: -5 }, recover: 0, encounterMul: 1.0, require: { ability: 30 }, effectDesc: '能力 +45 · 体力 −5', stylePlace: 'school' },
  { id: 'geekShop', districtId: 'zhangjiang', kind: 'shop', name: '极客装备店', price: 0, energy: 1, xp: {}, recover: 0, encounterMul: 0.8, shopId: 'geekShop', effectDesc: '耳机 / 放大镜 / 腕带', stylePlace: 'school' },
  // 前滩
  { id: 'training', districtId: 'qiantan', kind: 'train', name: '滨江健身', price: 160, energy: 1, xp: { vitality: 15 }, recover: 0, encounterMul: 1.0, effectDesc: '体力 +15', stylePlace: 'gym' },
  { id: 'tennisClub', districtId: 'qiantan', kind: 'social', name: '网球俱乐部', price: 900, energy: 1, xp: { vitality: 8, wealth: 6 }, recover: 0, encounterMul: 1.6, shopId: 'tennisClub', effectDesc: '体力 +8 · 财力 +6 · 含内购装备', stylePlace: 'gym' },
  { id: 'privateCuisine', districtId: 'qiantan', kind: 'rest', name: '本帮私房菜', price: 680, energy: 0, xp: {}, recover: 3, encounterMul: 0.5, limit: 'day', effectDesc: '精力 +3（每日限 1 次）', stylePlace: 'tea' },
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
