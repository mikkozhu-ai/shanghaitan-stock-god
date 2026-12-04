import { assets } from '../content/assets'
import { TOTAL_WEEKS } from './macro'
import { sequence } from './rng'

const cnIds = assets.filter(a => a.category === 'cn').map(a => a.id)

const themeNames = [
  '国产算力题材', '低空经济题材', '国企改革题材', '消费复苏题材',
  '出海订单题材', '固态电池题材', '并购重组题材', '人工智能应用题材',
] as const

export interface ThemeRun {
  id: string
  assetId: string
  name: string
  startWeek: number
  hypeWeeks: number
  pullbackWeeks: number
  direction: 1 | -1
  /** 炒作期每周目标动量（按日分散，易触发连板） */
  weeklyPush: number
}

let cachedThemes: { seed: number; runs: ThemeRun[] } | undefined

/** P0-2：纯确定性妖股/题材排期（每 6~10 周选一只内股进入 2~3 周炒作期，随后回吐约一半涨幅） */
export function themeSchedule(seed: number): ThemeRun[] {
  if (cachedThemes?.seed === seed) return cachedThemes.runs
  const rng = sequence((seed ^ 0x61c88647) >>> 0)
  const runs: ThemeRun[] = []
  let week = 2 + Math.floor(rng.next() * 4)
  let seq = 0
  while (week < TOTAL_WEEKS - 4) {
    const assetId = cnIds[Math.floor(rng.next() * cnIds.length)]
    const name = themeNames[Math.floor(rng.next() * themeNames.length)]
    const hypeWeeks = rng.next() < 0.55 ? 2 : 3
    const pullbackWeeks = 2
    // 80% 向上主升妖股题材，20% 利空踩踏题材
    const direction: 1 | -1 = rng.next() < 0.8 ? 1 : -1
    const weeklyPush = 0.14 + rng.next() * 0.10
    runs.push({
      id: `theme_${seq++}_${week}_${assetId}`,
      assetId,
      name,
      startWeek: week,
      hypeWeeks,
      pullbackWeeks,
      direction,
      weeklyPush,
    })
    week += 6 + Math.floor(rng.next() * 5) // 6~10 周间隔
  }
  cachedThemes = { seed, runs }
  return runs
}

export interface ThemeEffect {
  run?: ThemeRun
  phase: 'none' | 'hype' | 'pullback'
  volMul: number
  /** 该周第 day 天（0..4）的额外方向动量 */
  dayPush: (day: number) => number
}

export function themeForAssetWeek(seed: number, assetId: string, week: number): ThemeEffect {
  const era = Math.floor(Math.max(0, week) / TOTAL_WEEKS)
  const localWeek = Math.max(0, week) % TOTAL_WEEKS
  const eraSeed = era === 0 ? seed : (seed ^ Math.imul(era, 0x9e3779b1)) >>> 0
  const runs = themeSchedule(eraSeed)
  for (const r of runs) {
    if (r.assetId !== assetId) continue
    if (localWeek >= r.startWeek && localWeek < r.startWeek + r.hypeWeeks) {
      // 炒作期：波动 ×2.5，连续 3~5 天同向动量
      const rng = sequence((eraSeed ^ Math.imul(localWeek + 1, 0x27d4eb2d) ^ 0x517cc1b7) >>> 0)
      const streakDays = 3 + Math.floor(rng.next() * 3) // 3~5 天
      const startDay = Math.floor(rng.next() * (6 - streakDays))
      const perDay = (r.weeklyPush / streakDays) * r.direction
      return {
        run: era === 0 ? r : { ...r, startWeek: r.startWeek + era * TOTAL_WEEKS },
        phase: 'hype',
        volMul: 2.5,
        dayPush: day => (day >= startDay && day < startDay + streakDays ? perDay : 0),
      }
    }
    const pullStart = r.startWeek + r.hypeWeeks
    if (localWeek >= pullStart && localWeek < pullStart + r.pullbackWeeks) {
      // 炒作结束后回吐约八成涨幅，避免题材净漂移把内股基准推得过高
      const totalHype = r.weeklyPush * r.hypeWeeks
      const pullPerDay = -(totalHype * 0.8 / (r.pullbackWeeks * 5)) * r.direction
      return {
        run: era === 0 ? r : { ...r, startWeek: r.startWeek + era * TOTAL_WEEKS },
        phase: 'pullback',
        volMul: 1.5,
        dayPush: () => pullPerDay,
      }
    }
  }
  return { phase: 'none', volMul: 1, dayPush: () => 0 }
}

/** 题材启动前一周预告（供 prepareWeek 发送含“题材”字样的传闻/快讯） */
export function upcomingThemeAt(seed: number, nextWeek: number): ThemeRun | undefined {
  const era = Math.floor(Math.max(0, nextWeek) / TOTAL_WEEKS)
  const localWeek = Math.max(0, nextWeek) % TOTAL_WEEKS
  const eraSeed = era === 0 ? seed : (seed ^ Math.imul(era, 0x9e3779b1)) >>> 0
  const found = themeSchedule(eraSeed).find(r => r.startWeek === localWeek)
  return found && era > 0 ? { ...found, startWeek: found.startWeek + era * TOTAL_WEEKS } : found
}

const mainBoardCnIds = assets.filter(a => a.category === 'cn' && !a.code.startsWith('688')).map(a => a.id)

/**
 * 每周市场自然龙头脉冲：中国 A 股盘面每周通常有 1~2 只强势/弱势异动股触发涨跌停，
 * 保证 ≥90% 的交易周全市场可见涨停/跌停，同时其余 11 只内股保持稳健的常规波动。
 */
export function weeklyBoardPulse(seed: number, assetId: string, week: number): { day: number; push: number } | null {
  const rng = sequence((seed ^ Math.imul(week + 1, 0x9e3779b1) ^ 0x1b873593) >>> 0)
  // 98% 的交易周在主板内股（±10%）中产生 1 次单日龙头异动脉冲
  if (rng.next() > 0.98) return null
  const primaryIdx = Math.floor(rng.next() * mainBoardCnIds.length)
  const day = Math.floor(rng.next() * 5)
  const dir = rng.next() < 0.50 ? 1 : -1
  // 幅度 12.2%~14.8%，确保在当日日内噪声下稳定触发主板 ±10% 涨停/跌停
  const push = (0.122 + rng.next() * 0.026) * dir
  if (mainBoardCnIds[primaryIdx] === assetId) return { day, push }
  return null
}
