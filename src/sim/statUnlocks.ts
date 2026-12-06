import { growth } from '../content/growth'
import type { Stat } from '../content/places'
import { statUnlocks, statUnlocksByStat, type StatTierThreshold, type StatUnlock } from '../content/statUnlocks'
import type { Game } from './model'

export function hasStatUnlock(g: Pick<Game, 'stats' | 'unlockedStatTiers'>, stat: Stat, threshold: StatTierThreshold): boolean {
  return (g.stats?.[stat] ?? 0) >= threshold || statUnlocksByStat[stat].some(u => u.threshold === threshold && g.unlockedStatTiers?.includes(u.id))
}

export function nextStatUnlock(g: Pick<Game, 'stats' | 'unlockedStatTiers'>, stat: Stat): { unlock: StatUnlock; remaining: number } | null {
  const cur = g.stats?.[stat] ?? 0
  const next = statUnlocksByStat[stat].find(u => !hasStatUnlock(g, stat, u.threshold))
  return next ? { unlock: next, remaining: next.threshold - cur } : null
}

/** T026 §4.2：五维属性每次跨越 25 / 50 / 75 / 100 门槛时触发 1.5s 解锁提示 */
export function checkStatUnlocks(g: Game, silent = false): StatUnlock | null {
  g.unlockedStatTiers ??= []
  let latest: StatUnlock | null = null
  for (const u of statUnlocks) {
    if (g.stats[u.stat] >= u.threshold && !g.unlockedStatTiers.includes(u.id)) {
      g.unlockedStatTiers.push(u.id)
      latest = u
      if (!silent) {
        g.statUnlockBanner = {
          id: ++g.noticeId,
          stat: u.stat,
          threshold: u.threshold,
          label: u.label,
        }
      }
    }
  }
  return latest
}

/** T026 §3 + §4.2：体力 50 每日精力回复 +1（基础 2） */
export function dailyEnergyGain(g: Pick<Game, 'stats' | 'unlockedStatTiers'>): number {
  return 2 + (hasStatUnlock(g, 'vitality', 50) ? 1 : 0)
}

/** T026 §3 + §4.2：体力 100 周末精力 +3（基础 4） */
export function weekendEnergyGain(g: Pick<Game, 'stats' | 'unlockedStatTiers'>): number {
  return 4 + (hasStatUnlock(g, 'vitality', 100) ? 3 : 0)
}

/** T026 §4.2：体力 25 精力上限 +1，体力 75 精力上限再 +2 */
export function vitalityCapBonus(g: Pick<Game, 'stats' | 'unlockedStatTiers'>): number {
  return (hasStatUnlock(g, 'vitality', 25) ? growth.energyAt25 : 0) + (hasStatUnlock(g, 'vitality', 75) ? growth.energyAt75 : 0)
}

/** T026 §4.2：能力 50 情报卡显示 2 档幅度区间 */
export function magnitudeBandText(direction: 1 | -1 | 0, strength: 1 | 2 | 3): string {
  if (direction === 0) return '±1%~2%'
  const sign = direction > 0 ? '+' : '−'
  if (strength === 1) return `${sign}2%~5%`
  if (strength === 2) return `${sign}5%~12%`
  return `${sign}12%~25%`
}

/** T026 §4.2：能力 75 道具卡效果 +20% */
export function cardEffectBoost(g: Pick<Game, 'stats' | 'unlockedStatTiers'>): number {
  return hasStatUnlock(g, 'ability', 75) ? 1.2 : 1
}

/** T026 §4.2：魅力 100 人物主动来信频率 ×2 */
export function proactiveMailMultiplier(g: Pick<Game, 'stats' | 'unlockedStatTiers'>): number {
  return hasStatUnlock(g, 'charm', 100) ? 2 : 1
}
