import { districtById, normalizeDistrict, type FiveStats, type PlaceId } from './places'
import type { Category } from './assets'
import { scenes } from './scenes'

export type Gender = 'm' | 'f'
export type OriginId = 'heir' | 'coder' | 'broker' | 'host' | 'retiree' | 'prodigy'
export type Avatar = `${OriginId}_${Gender}`

const placeScene = (id: PlaceId) => districtById[normalizeDistrict(id)].scene

export interface Origin {
  minAge: number
  maxAge: number
  defaultAge: number
  ageNote: string
  benefit: string
  stats: FiveStats
  contacts: [string, string]
  name: string
  cash: number
  home?: string
  income: number
  living: number
  rent: number
  fee: number
  wind: Category
  swaps: number
  avatars: Record<Gender, Avatar>
  scene: string
}
export const origins: Record<OriginId, Origin> = {
  heir: { minAge: 18, maxAge: 45, defaultAge: 24, ageNote: '限 18–45 岁', benefit: '继承房产与现金',
    stats: { background: 45, ability: 15, wealth: 50, charm: 25, vitality: 20 }, contacts: ['n02', 'n08'], name: '本地二代', cash: 180000, home: 'al1', income: 8800, living: 21500, rent: 3500, fee: .0018, wind: 'alt', swaps: 1,
    avatars: { m: 'heir_m', f: 'heir_f' }, scene: scenes.wutong.src },
  coder: { minAge: 22, maxAge: 45, defaultAge: 27, ageNote: '限 22–45 岁', benefit: '稳定高薪',
    stats: { background: 12, ability: 42, wealth: 18, charm: 15, vitality: 35 }, contacts: ['n03', 'n04'], name: '张江码农', cash: 90000, income: 8800, living: 5900, rent: 4300, fee: .0014, wind: 'global', swaps: 1,
    avatars: { m: 'coder_m', f: 'coder_f' }, scene: scenes.qiantan.src },
  broker: { minAge: 22, maxAge: 45, defaultAge: 26, ageNote: '限 22–45 岁', benefit: '佣金减半 · 年终奖',
    stats: { background: 22, ability: 36, wealth: 16, charm: 26, vitality: 22 }, contacts: ['n01', 'n06'], name: '券商牛马', cash: 65000, income: 6200, living: 5120, rent: 3500, fee: .0005, wind: 'fi', swaps: 1,
    avatars: { m: 'broker_m', f: 'broker_f' }, scene: scenes.bund.src },
  host: { minAge: 18, maxAge: 35, defaultAge: 23, ageNote: '限 18–35 岁', benefit: '浮动收入 · 商K消费八折',
    stats: { background: 15, ability: 14, wealth: 12, charm: 48, vitality: 38 }, contacts: ['n12', 'n05'], name: 'KTV陪侍', cash: 45000, income: 6200, living: 3650, rent: 2750, fee: .002, wind: 'cn', swaps: 2,
    avatars: { m: 'host_m', f: 'host_f' }, scene: placeScene('tea') },
  retiree: { minAge: 55, maxAge: 70, defaultAge: 62, ageNote: '限 55–70 岁', benefit: '养老金 · 固收风向',
    stats: { background: 38, ability: 28, wealth: 42, charm: 24, vitality: 14 }, contacts: ['n02', 'n08'],
    name: '退休老登', cash: 220000, income: 5600, living: 4000, rent: 2400, fee: .0014, wind: 'fi', swaps: 1,
    avatars: { m: 'retiree_m', f: 'retiree_f' }, scene: placeScene('gallery') },
  prodigy: { minAge: 14, maxAge: 18, defaultAge: 16, ageNote: '限 14–18 岁', benefit: '双倍经验 · 22岁毕业高薪',
    stats: { background: 10, ability: 52, wealth: 8, charm: 14, vitality: 40 }, contacts: ['n03', 'n11'],
    name: '神童', cash: 3600, income: 0, living: 380, rent: 0, fee: .0014, wind: 'global', swaps: 1,
    avatars: { m: 'prodigy_m', f: 'prodigy_f' }, scene: placeScene('school') },
}
export const allAvatars: readonly Avatar[] = (Object.values(origins) as Origin[]).flatMap(o => [o.avatars.m, o.avatars.f])
export interface AvatarFaceBox { x: number; y: number; size: number }
/** 头像特写脸部框（画布百分比，按 998×1331 全身立绘实测标定） */
export const avatarFaceBox: Record<Avatar, AvatarFaceBox> = {
  heir_m: { x: 50, y: 13, size: 22 },
  heir_f: { x: 50, y: 14, size: 22 },
  coder_m: { x: 50, y: 13, size: 22 },
  coder_f: { x: 50, y: 14, size: 22 },
  broker_m: { x: 50, y: 12, size: 23 },
  broker_f: { x: 51, y: 14, size: 23 },
  host_m: { x: 51, y: 17, size: 22 },
  host_f: { x: 50, y: 14, size: 22 },
  retiree_m: { x: 50, y: 18, size: 22 },
  retiree_f: { x: 50, y: 13, size: 22 },
  prodigy_m: { x: 51, y: 19, size: 21 },
  prodigy_f: { x: 50, y: 14, size: 22 },
}
export const legacyAvatarMap: Record<string, Avatar> = {
  heir: 'heir_m',
  female_glam: 'heir_f',
  coder: 'coder_m',
  female_pro: 'broker_f',
  host: 'host_m',
  broker: 'retiree_m',
  female_collector: 'retiree_f',
  female_prodigy: 'prodigy_f',
}
export function migrateAvatar(raw: unknown, origin: OriginId): Avatar {
  const key = String(raw ?? '').split(/[\\/]/).pop()?.replace(/^avatar_|\.png$/g, '') ?? ''
  if ((allAvatars as readonly string[]).includes(key)) return key as Avatar
  if (Object.hasOwn(legacyAvatarMap, key)) return legacyAvatarMap[key]
  return origins[origin].avatars.m
}
