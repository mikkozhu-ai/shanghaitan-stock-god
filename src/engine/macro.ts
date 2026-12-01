import { sequence } from './rng'

export type MacroRegime = { name: string; duration: number; leaders: string[]; mood: number; shock: number; startMonth: number }
const templates = [
  ['宽松流动性潮', ['国债', '房产', '消费'], .04, -.01], ['信贷紧缩寒冬', ['国债', '黄金'], -.045, -.03],
  ['硬科技与算力爆发', ['科技股', '数字币'], .07, .02], ['能源与大宗滞胀', ['原油', '黄金', '铜'], -.01, .025],
  ['消费与藏品狂热', ['消费股', '藏品'], .045, .01], ['浦东基建与楼市扩张', ['房产', '铜', '银行'], .04, .02],
  ['跨市场黑天鹅闪崩', ['国债', '黄金'], -.065, -.06], ['低波动震荡修复', ['医疗', '国债'], .018, .004],
] as const

/** Seeded fictional cycle script; month 0 is November 2008. */
export function generateMacro(seed: number, months = 206): MacroRegime[] {
  const rng = sequence(seed ^ 0x5f3759df)
  const result: MacroRegime[] = []
  let cursor = 0
  let previous = -1
  while (cursor < months) {
    let index = Math.floor(rng.next() * templates.length)
    if (index === previous) index = (index + 1 + Math.floor(rng.next() * (templates.length - 1))) % templates.length
    previous = index
    const remaining = months - cursor
    const maxDuration = remaining <= 14 ? remaining : Math.min(14, remaining - 6)
    const duration = remaining <= 14 ? remaining : 6 + Math.floor(rng.next() * (maxDuration - 5))
    const [name, leaders, mood, shock] = templates[index]
    result.push({ name, leaders: [...leaders], mood, shock, duration, startMonth: cursor })
    cursor += duration
  }
  return result
}
export function macroAt(script: MacroRegime[], monthIndex: number) {
  return script.find(regime => monthIndex >= regime.startMonth && monthIndex < regime.startMonth + regime.duration) ?? script.at(-1)!
}
export function timelineDate(week: number) {
  const monthIndex = Math.min(205, Math.max(0, Math.floor((week - 1) / 4)))
  const absolute = 2008 * 12 + 10 + monthIndex
  return { year: Math.floor(absolute / 12), month: absolute % 12 + 1, weekOfMonth: (week - 1) % 4 + 1, monthIndex }
}
export const TOTAL_MONTHS = 206
export const TOTAL_WEEKS = TOTAL_MONTHS * 4
