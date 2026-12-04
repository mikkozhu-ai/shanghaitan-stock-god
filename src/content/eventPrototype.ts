import type { Category, FactorSector, Sector } from './assets'

export type AssetId = `${'cn' | 'gl' | 'fi' | 'cm' | 'al'}${number}`
export type SpecialGroup = 'govt' | 'cds' | 'lowCredit' | 'homes' | 'collectibles'
export type Exposure = AssetId | Sector | SpecialGroup | FactorSector | Category
export type DigestionCurve = 'instant_gap' | 'front_loaded' | 'linear_decay' | 'bell_lagged' | 'overshoot_revert'
export type RegimeId = 'liquidity' | 'credit' | 'tech' | 'energy' | 'art' | 'build' | 'crash' | 'repair'

export interface ShockVector {
  pct: number
  lagDays?: number
  curve?: DigestionCurve
}
export type MoveSpec = number | ShockVector

export interface Scenario {
  expected: string
  actual: string
  transmission: string
  /** 百分比冲击。单只标的优先于组别。公司事件的首个标的是公告主体。 */
  moves: Partial<Record<Exposure, MoveSpec>>
  /** 公告主体确认的本金减记，包含在 moves 的累计价格冲击中。 */
  defaultLoss?: number
  curve?: DigestionCurve
  durationDays?: [number, number]
  regimeOverrides?: Partial<Record<RegimeId, Partial<Record<Exposure, MoveSpec>>>>
}

export interface EventPrototype {
  id?: string
  number: number
  title: string
  cooldownWeeks?: number
  mutexGroup?: string
  months?: number[]
  regimeWeights?: Partial<Record<RegimeId, number>>
  scenarios: Scenario[]
}

export const movePct = (m: MoveSpec | undefined): number =>
  m === undefined ? 0 : typeof m === 'number' ? m : m.pct

export const moveLag = (m: MoveSpec | undefined): number =>
  m === undefined || typeof m === 'number' ? 0 : m.lagDays ?? 0

export const moveCurve = (m: MoveSpec | undefined, fallback?: DigestionCurve): DigestionCurve =>
  (m !== undefined && typeof m !== 'number' ? m.curve : undefined) ?? fallback ?? 'front_loaded'

export function shock(pct: number, lagDays?: number, curve?: DigestionCurve): ShockVector {
  return { pct, ...(lagDays ? { lagDays } : {}), ...(curve ? { curve } : {}) }
}

export function scenario(
  expected: string,
  actual: string,
  transmission: string,
  moves: Scenario['moves'],
  extra?: number | Pick<Scenario, 'defaultLoss' | 'curve' | 'durationDays' | 'regimeOverrides'>,
): Scenario {
  if (typeof extra === 'number') return { expected, actual, transmission, moves, defaultLoss: extra }
  return { expected, actual, transmission, moves, ...extra }
}

export function prototype(number: number, title: string, ...scenarios: Scenario[]): EventPrototype {
  return { number, title, scenarios }
}

export function template(
  id: string,
  title: string,
  meta: Omit<EventPrototype, 'id' | 'number' | 'title' | 'scenarios'>,
  ...scenarios: Scenario[]
): EventPrototype {
  return { id, number: 0, title, ...meta, scenarios }
}
