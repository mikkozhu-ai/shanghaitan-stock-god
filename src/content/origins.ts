import { growth } from './growth'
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
  /** 选角页的一句身世 */
  story: string
  /** wealth 仅保留五维结构；开局财力统一由净资产换算。background 是出身底子。 */
  stats: FiveStats
  contacts: [string, string]
  name: string
  cash: number
  home?: string
  income: number
  graduateLiving?: number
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
    story: '房本和存折都在抽屉里。每月账单一到，你就知道这份家底能撑多久。',
    stats: { background: 45, ability: 15, wealth: 0, charm: 25, vitality: 20 }, contacts: ['n02', 'n08'], name: '本地二代', ...growth.originBudgets.heir, home: 'al1', income: 8800, rent: 3500, fee: .0018, wind: 'alt', swaps: 1,
    avatars: { m: 'heir_m', f: 'heir_f' }, scene: scenes.wutong.src },
  coder: { minAge: 22, maxAge: 45, defaultAge: 27, ageNote: '限 22–45 岁', benefit: '稳定高薪',
    story: '在张江写了一天代码，到家正赶上外盘开市。工资扣过房租和生活费，还能给账户添一点。',
    stats: { background: 12, ability: 42, wealth: 0, charm: 15, vitality: 35 }, contacts: ['n03', 'n04'], name: '张江码农', cash: 90000, income: 8800, ...growth.originBudgets.coder, rent: 4300, fee: .0014, wind: 'global', swaps: 1,
    avatars: { m: 'coder_m', f: 'coder_f' }, scene: scenes.qiantan.src },
  broker: { minAge: 22, maxAge: 45, defaultAge: 26, ageNote: '限 22–45 岁', benefit: '佣金减半 · 年终奖',
    story: '营业部的晨会靠墙听，收盘后的杂活抢着干。你最熟的是佣金表，也记得师傅教过的第一笔单。',
    stats: { background: 22, ability: 36, wealth: 0, charm: 26, vitality: 22 }, contacts: ['n01', 'n06'], name: '券商牛马', cash: 65000, income: 6200, living: 5120, rent: 3500, fee: .0005, wind: 'fi', swaps: 1,
    avatars: { m: 'broker_m', f: 'broker_f' }, scene: scenes.bund.src },
  host: { minAge: 18, maxAge: 35, defaultAge: 23, ageNote: '限 18–35 岁', benefit: '浮动收入 · 商K消费八折',
    story: '客人在包厢里谈完一笔生意，散场后你还记得那家公司的名字。今晚的小费先留作下个月的生活费。',
    stats: { background: 15, ability: 14, wealth: 0, charm: 48, vitality: 38 }, contacts: ['n12', 'n05'], name: 'KTV陪侍', cash: 45000, income: 6200, living: 3650, rent: 2750, fee: .002, wind: 'cn', swaps: 2,
    avatars: { m: 'host_m', f: 'host_f' }, scene: placeScene('tea') },
  retiree: { minAge: 55, maxAge: 70, defaultAge: 62, ageNote: '限 55–70 岁', benefit: '养老金 · 固收风向',
    story: '退休后，早上的菜场和九点半的开盘都赶得上。折子里是攒了一辈子的钱，每次下单前都要再算一遍。',
    stats: { background: 38, ability: 28, wealth: 0, charm: 24, vitality: 14 }, contacts: ['n02', 'n08'],
    name: '退休老登', cash: 220000, income: 5600, ...growth.originBudgets.retiree, rent: 2400, fee: .0014, wind: 'fi', swaps: 1,
    avatars: { m: 'retiree_m', f: 'retiree_f' }, scene: placeScene('gallery') },
  prodigy: { minAge: 14, maxAge: 18, defaultAge: 16, ageNote: '限 14–18 岁', benefit: '双倍经验 · 22岁毕业高薪',
    story: '第一本账簿夹在作业本里，第一页记的是压岁钱。离二十二岁毕业还有几年，够你把看盘的功课先学会。',
    stats: { background: 10, ability: 52, wealth: 0, charm: 14, vitality: 40 }, contacts: ['n03', 'n11'],
    name: '神童', cash: 3600, income: 0, ...growth.originBudgets.prodigy, rent: 0, fee: .0014, wind: 'global', swaps: 1,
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
  broker_f: { x: 50, y: 13, size: 22 },
  host_m: { x: 50, y: 13, size: 22 },
  host_f: { x: 50, y: 14, size: 22 },
  retiree_m: { x: 50, y: 13, size: 22 },
  retiree_f: { x: 50, y: 13, size: 22 },
  prodigy_m: { x: 50, y: 13, size: 22 },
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
