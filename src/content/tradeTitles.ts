/** P1-2 平仓评语表 & P1-3 净资产里程碑表（纯数据） */

export interface MilestoneDef {
  amount: number
  label: string
  headline: string
  unlockText: string
}

export const netWorthMilestones: readonly MilestoneDef[] = [
  { amount: 100_000, label: '10 万', headline: '十万起步 · 初露锋芒', unlockText: '站稳上海滩第一桶金' },
  { amount: 500_000, label: '50 万', headline: '五十万身价 · 跻身中产', unlockText: '净资产首次达到五十万元' },
  { amount: 1_000_000, label: '100 万', headline: '百万大户 · 气势初成', unlockText: '行动手牌上限 3 → 4 张' },
  { amount: 5_000_000, label: '500 万', headline: '五百万席位 · 游资新贵', unlockText: '商K、牌局每周次数各 +1' },
  { amount: 10_000_000, label: '1000 万', headline: '千万大鳄 · 声震浦江', unlockText: '金卡与红卡人物结识门槛降低 20%' },
  { amount: 100_000_000, label: '1 亿', headline: '亿元传奇 · 沪上首富', unlockText: '解锁终局称号“沪上首富”与专属结局报纸' },
] as const

export function milestoneByAmount(amount: number): MilestoneDef | undefined {
  return netWorthMilestones.find(m => m.amount === amount)
}

export function tradeTitleFor(retPct: number, holdDays: number, peakPct = retPct, troughPct = retPct): string {
  if (retPct >= 25 && holdDays <= 10) return '精准狙击'
  if (retPct >= 15 && troughPct <= -6) return '抄底王'
  if (retPct >= 15 && holdDays >= 20) return '价值投资'
  if (retPct >= 10 && holdDays <= 8) return '精准狙击'
  if (retPct >= 8) return '波段猎手'
  if (retPct > 0 && peakPct - retPct >= 8) return '坐过山车'
  if (retPct > 0 && holdDays <= 1) return '一日游'
  if (retPct > 0) return '稳健落袋'
  if (retPct <= -15) return '深套割肉'
  if (retPct <= -6 && peakPct >= 5) return '坐过山车'
  if (retPct <= -5) return '割肉侠'
  if (holdDays <= 1) return '一日游'
  return '及时止损'
}
