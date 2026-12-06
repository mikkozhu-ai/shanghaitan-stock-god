export interface CareerTier {
  level: number
  title: string
  minAbility: number
  minReputation: number
  minContacts: number
  /** 每月职级分红/项目津贴（与出身薪资叠加） */
  monthlyBonus: number
  /** 对应圈层每月的体面社交与生活升级开销 */
  circleUpkeep: number
  /** 高阶道具卡额度上限倍率 */
  cardCapMul: number
}

/** 阶梯式上海滩职级跃迁：随能力、声望与人脉提升，主动现金流与圈层开销同步跃升 */
export const CAREER_TIERS: readonly CareerTier[] = [
  { level: 0, title: '初入沪上', minAbility: 0, minReputation: 0, minContacts: 0, monthlyBonus: 0, circleUpkeep: 0, cardCapMul: 1 },
  { level: 1, title: '资深投研', minAbility: 45, minReputation: 20, minContacts: 4, monthlyBonus: 15_000, circleUpkeep: 3_500, cardCapMul: 2 },
  { level: 2, title: '资管总监', minAbility: 65, minReputation: 40, minContacts: 8, monthlyBonus: 55_000, circleUpkeep: 12_000, cardCapMul: 4 },
  { level: 3, title: '基金合伙人', minAbility: 80, minReputation: 65, minContacts: 14, monthlyBonus: 160_000, circleUpkeep: 38_000, cardCapMul: 8 },
  { level: 4, title: '沪上私募掌门', minAbility: 92, minReputation: 85, minContacts: 20, monthlyBonus: 420_000, circleUpkeep: 95_000, cardCapMul: 15 },
] as const

export function careerTierFor(ability: number, reputation: number, contactCount: number): CareerTier {
  let current = CAREER_TIERS[0]
  for (const tier of CAREER_TIERS) {
    if (ability >= tier.minAbility && reputation >= tier.minReputation && contactCount >= tier.minContacts) {
      current = tier
    }
  }
  return current
}

export function nextCareerTier(current: CareerTier): CareerTier | undefined {
  return CAREER_TIERS[current.level + 1]
}

export type SideHustleId = 'delivery' | 'didi' | 'ktvPartTime'

export interface SideHustleDef {
  id: SideHustleId
  title: string
  costText: string
  basePay: number
  vitalityXpCost: number
  energyCost: number
  reputationCost: number
  desc: string
}

/** 月度结算应急打工（现金吃紧或透支时，以体力/精力/声望换应急现金） */
export const SIDE_HUSTLES: readonly SideHustleDef[] = [
  {
    id: 'delivery',
    title: '跑单送外卖',
    costText: '精力 -2 · 体力经验 -3',
    basePay: 3_200,
    vitalityXpCost: 3,
    energyCost: 2,
    reputationCost: 0,
    desc: '风雨无阻穿梭陆家嘴写字楼，稳拿现金渡过难关',
  },
  {
    id: 'didi',
    title: '夜班开滴滴',
    costText: '精力 -2 · 体力经验 -2',
    basePay: 4_200,
    vitalityXpCost: 2,
    energyCost: 2,
    reputationCost: 0,
    desc: '跑机场与外滩夜单，名下有房产/高财力再加 ¥800',
  },
  {
    id: 'ktvPartTime',
    title: '商K 兼职驻场',
    costText: '体力经验 -2 · 声望 -1',
    basePay: 4_800,
    vitalityXpCost: 2,
    energyCost: 0,
    reputationCost: 1,
    desc: '靠人情和酒量赚快钱，魅力越高小费越厚（每点魅力 +¥40）',
  },
] as const

export const sideHustleById = Object.fromEntries(
  SIDE_HUSTLES.map(h => [h.id, h]),
) as Record<SideHustleId, SideHustleDef>
