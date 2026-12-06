export type OutingSlot = 'evening' | 'dawn' | 'weekend'
export const slotNames = { evening: '傍晚', dawn: '凌晨', weekend: '周末' }
export const outingRules = {
  cityChance: .2, rumorChance: .2, dawnPenalty: 1, approach: .125, familiarity: .15, charm: .005, wealth: .05, neighbor: .1,
  cap: .9, coat: .08, suit: .1, shoes: 1.25, band: .8, headphones: 1.2, wallet: .9, brooch: .25,
  research: .6, ability: .0025, researchCap: .85, gearAccuracy: .1, horizon: [4, 8],
  readingCuts: [-.08, -.015, .015, .08], cooldown: 8, dinnerFactor: 2,
  dinnerBase: .3, marketAbility: .004, reputation: .002, industryAbility: .002, profitable: .35,
  friendCharm: .004, intimacy: .04, marathonInterval: 12, sale: .7, fairEnergy: 2,
  introductionCircle: { normal: 0, blue: 0, purple: 1, gold: 2, red: 3 },
} as const
