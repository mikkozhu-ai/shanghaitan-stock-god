export * from './rng'
export * from './cards'
export * from './liarsDice/rules'
export * from './liarsDice/probability'
export * from './zhaJinHua/rules'

export interface AiPersonality {
  bluff: number
  caution: number
}

export {
  createLiarsDiceGame,
  legalActions as legalLiarsDiceActions,
  applyAction as applyLiarsDiceAction,
  LiarsDiceError,
  type LiarsDiceConfig,
  type LiarsDiceState,
  type LiarsDiceAction,
  type LiarsDiceEvent,
} from './liarsDice/game'
export * from './liarsDice/ai'
export * from './mengZha/rules'
export {
  createMengZhaGame,
  legalActions as legalMengZhaActions,
  applyAction as applyMengZhaAction,
  minimumOpenCount,
  MengZhaError,
  type MengZhaConfig,
  type MengZhaState,
  type MengZhaAction,
  type MengZhaEvent,
} from './mengZha/game'
export * from './mengZha/ai'
