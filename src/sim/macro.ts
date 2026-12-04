import { dateAt } from './calendar'
export { dateAt, calendarAt } from './calendar'
import { regimes } from '../content/macro'
import { sequence } from './rng'
export const TOTAL_MONTHS = 206
export const TOTAL_WEEKS = TOTAL_MONTHS * 4
export interface Period { regime: number; start: number; months: number }
export function generateMacro(seed: number, startMonth = 0, prevRegime?: number): Period[] {
  const rng = sequence(seed ^ 0x5f3759df)
  const script: Period[] = []
  let bag: number[] = []
  let start = startMonth
  const endMonth = startMonth + TOTAL_MONTHS
  while (start < endMonth) {
    if (!bag.length) {
      bag = regimes.map((_, i) => i)
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1))
        ;[bag[i], bag[j]] = [bag[j], bag[i]]
      }
      const last = script.at(-1)?.regime ?? prevRegime
      if (bag.at(-1) === last) [bag[0], bag[7]] = [bag[7], bag[0]]
    }
    const months = Math.min(endMonth - start, 5 + Math.floor(rng.next() * 7))
    script.push({ regime: bag.pop()!, start, months })
    start += months
  }
  return script
}
export function scriptEndMonth(script: Period[]): number {
  const last = script.at(-1)
  return last ? last.start + last.months : 0
}
/** 无尽模式下自动向后延展宏观周期（不改变前 17 年结果） */
export function ensureMacroForWeek(script: Period[], seed: number, targetWeek: number): Period[] {
  const needMonth = Math.floor(Math.max(0, targetWeek) / 4) + 1
  let end = scriptEndMonth(script)
  while (end <= needMonth) {
    const era = Math.max(1, Math.floor(end / TOTAL_MONTHS))
    const eraSeed = (seed ^ Math.imul(era, 0x9e3779b1)) >>> 0
    script.push(...generateMacro(eraSeed, end, script.at(-1)?.regime))
    end = scriptEndMonth(script)
  }
  return script
}
export function periodAt(script: Period[], week: number) {
  return script.find(p => week < (p.start + p.months) * 4) ?? script.at(-1)!
}
export function stamp(week: number) {
  const { year, month, w } = dateAt(week)
  return year + '.' + String(month).padStart(2, '0') + ' · W' + w
}
