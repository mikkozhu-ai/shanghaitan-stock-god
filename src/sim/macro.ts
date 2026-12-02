import { regimes } from '../content/macro'
import { sequence } from './rng'
export const TOTAL_MONTHS = 206
export const TOTAL_WEEKS = TOTAL_MONTHS * 4
export interface Period { regime: number; start: number; months: number }
export function generateMacro(seed: number): Period[] {
  const rng = sequence(seed ^ 0x5f3759df)
  const script: Period[] = []
  let bag: number[] = []
  let start = 0
  while (start < TOTAL_MONTHS) {
    if (!bag.length) {
      bag = regimes.map((_, i) => i)
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1))
        ;[bag[i], bag[j]] = [bag[j], bag[i]]
      }
      if (bag.at(-1) === script.at(-1)?.regime) [bag[0], bag[7]] = [bag[7], bag[0]]
    }
    const months = Math.min(TOTAL_MONTHS - start, 5 + Math.floor(rng.next() * 7))
    script.push({ regime: bag.pop()!, start, months })
    start += months
  }
  return script
}
export function periodAt(script: Period[], week: number) {
  return script.find(p => week < (p.start + p.months) * 4)!
}
export function dateAt(week: number) {
  const absolute = 2008 * 12 + 10 + Math.floor(week / 4)
  return { year: Math.floor(absolute / 12), month: absolute % 12 + 1, w: week % 4 + 1 }
}
export function stamp(week: number) {
  const { year, month, w } = dateAt(week)
  return year + '.' + String(month).padStart(2, '0') + ' · W' + w
}
