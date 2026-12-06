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
