import type { NpcTier } from './roster'

export type HostessTier = NpcTier

export interface HostessTierConfig {
  tier: NpcTier
  label: string
  basePrice: number
  /** 对局把数：普1 / 蓝2 / 紫3 / 金4 / 红5，按胜场数定道具品质 */
  rounds: 1 | 2 | 3 | 4 | 5
  minRewardTier: 1 | 2 | 3
  offerCount: 2 | 3
  xp: { charm: number; background?: number }
  aiLabel: string
  bluffRange: [number, number]
  cautionRange: [number, number]
}

export const HOSTESS_TIERS: readonly HostessTierConfig[] = [
  { tier: 'normal', label: '普卡', basePrice: 500, rounds: 1, minRewardTier: 1, offerCount: 2, xp: { charm: 4 }, aiLabel: '共 1 把 · 赢 1 把拿精良道具', bluffRange: [0.42, 0.58], cautionRange: [0.22, 0.38] },
  { tier: 'blue', label: '蓝卡', basePrice: 1000, rounds: 2, minRewardTier: 1, offerCount: 2, xp: { charm: 6 }, aiLabel: '共 2 把 · 最高赢 2 把拿优质道具', bluffRange: [0.30, 0.44], cautionRange: [0.38, 0.52] },
  { tier: 'purple', label: '紫卡', basePrice: 2000, rounds: 3, minRewardTier: 1, offerCount: 2, xp: { charm: 8, background: 4 }, aiLabel: '共 3 把 · 最高赢 3 把拿稀有道具', bluffRange: [0.22, 0.34], cautionRange: [0.52, 0.64] },
  { tier: 'gold', label: '金卡', basePrice: 4000, rounds: 4, minRewardTier: 1, offerCount: 3, xp: { charm: 10, background: 6 }, aiLabel: '共 4 把 · 最高赢 4 把拿史诗道具 · 3选1', bluffRange: [0.16, 0.28], cautionRange: [0.62, 0.72] },
  { tier: 'red', label: '红卡', basePrice: 10000, rounds: 5, minRewardTier: 1, offerCount: 3, xp: { charm: 12, background: 8 }, aiLabel: '共 5 把 · 全胜 5 把拿顶级道具 · 3选1', bluffRange: [0.10, 0.20], cautionRange: [0.70, 0.80] },
] as const

export const hostessTierById = Object.fromEntries(
  HOSTESS_TIERS.map(t => [t.tier, t]),
) as Record<NpcTier, HostessTierConfig>

export interface Hostess {
  id: string
  name: string
  tier: NpcTier
  portrait: string
  /** 连赢 5 把解锁的限定换装立绘 */
  altPortrait: string
  faceBox: { x: number; y: number; size: number }
  ai: { bluff: number; caution: number }
}

function hash01(id: string, salt: number): number {
  let h = (0x811c9dc5 ^ salt) >>> 0
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return (h >>> 0) / 0x100000000
}

const rawHostesses: readonly [string, string, NpcTier][] = [
  ['female_01', '沈清梨', 'red'],
  ['female_02', '姜早早', 'gold'],
  ['female_03', '温书意', 'gold'],
  ['female_04', '许南枝', 'red'],
  ['female_05', '鹿瑶', 'gold'],
  ['female_06', '宋野', 'gold'],
  ['female_07', '林雾', 'gold'],
  ['female_08', '裴知夏', 'red'],
  ['female_09', '苏绵绵', 'gold'],
  ['female_10', '谢晚音', 'red'],
  ['female_11', '顾星澜', 'red'],
  ['female_12', '唐棠', 'red'],
  ['female_13', '纪小满', 'gold'],
  ['female_14', '楚绯', 'gold'],
  ['female_15', '虞清歌', 'red'],
  ['female_16', '温知遥', 'gold'],
  ['female_17', '沈灼', 'gold'],
  ['female_18', '林初九', 'gold'],
  ['female_19', '宋星晚', 'gold'],
  ['female_20', '白露', 'red'],
  ['female_21', '周予安', 'purple'],
  ['female_22', '程嘉禾', 'purple'],
  ['female_23', '梁思齐', 'purple'],
  ['female_24', '孟晚晴', 'purple'],
  ['female_25', '贺知微', 'purple'],
  ['female_26', '乔楚楚', 'purple'],
  ['female_27', '秦悦然', 'purple'],
  ['female_28', '陈小芸', 'blue'],
  ['female_29', '刘敏敏', 'blue'],
  ['female_30', '张晓涵', 'blue'],
  ['female_31', '王佳怡', 'blue'],
  ['female_32', '李思琪', 'blue'],
  ['female_33', '赵欣怡', 'blue'],
  ['female_34', '孙梦洁', 'blue'],
  ['female_35', '吴翠翠', 'normal'],
  ['female_36', '郑美丽', 'normal'],
  ['female_37', '冯婷婷', 'normal'],
  ['female_38', '黄艳红', 'normal'],
  ['female_39', '邓芳芳', 'normal'],
  ['female_40', '曹小娟', 'normal'],
  ['female_41', '柳如烟', 'purple'],
  ['female_42', '苏苏', 'purple'],
  ['female_43', '白薇薇', 'purple'],
  ['female_44', '曼曼', 'purple'],
  ['female_45', '乔安娜', 'purple'],
  ['female_46', '林小甜', 'blue'],
  ['female_47', '赵丽娜', 'blue'],
  ['female_48', '陈菲儿', 'blue'],
  ['female_49', '孙小妖', 'normal'],
  ['female_50', '周小淼', 'normal'],
] as const

export const hostesses: readonly Hostess[] = rawHostesses.map(([id, name, tier]) => {
  const cfg = hostessTierById[tier]
  const bluff = +(cfg.bluffRange[0] + hash01(id, 17) * (cfg.bluffRange[1] - cfg.bluffRange[0])).toFixed(3)
  const caution = +(cfg.cautionRange[0] + hash01(id, 31) * (cfg.cautionRange[1] - cfg.cautionRange[0])).toFixed(3)
  return {
    id,
    name,
    tier,
    portrait: `./art/hostess/${id}.png`,
    altPortrait: `./art/hostess_alt/${id}.png`,
    faceBox: { x: 50, y: 18, size: 22 },
    ai: { bluff, caution },
  }
})

export const hostessById = Object.fromEntries(hostesses.map(h => [h.id, h])) as Record<string, Hostess>
export const hostessesByTier: Record<NpcTier, readonly Hostess[]> = {
  normal: hostesses.filter(h => h.tier === 'normal'),
  blue: hostesses.filter(h => h.tier === 'blue'),
  purple: hostesses.filter(h => h.tier === 'purple'),
  gold: hostesses.filter(h => h.tier === 'gold'),
  red: hostesses.filter(h => h.tier === 'red'),
}
