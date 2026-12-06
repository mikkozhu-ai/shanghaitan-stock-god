export const trainableStats = ['ability', 'charm', 'vitality'] as const
export type TrainableStat = typeof trainableStats[number]

export const growth = {
  originBudgets: {
    heir: { cash: 600_000, living: 15_300 }, prodigy: { living: 380, allowance: 330, graduateLiving: 4_830 },
    coder: { living: 5_900 }, retiree: { living: 3_950 },
  },
  costs: [{ from: 0, xp: 65 }, { from: 25, xp: 100 }, { from: 50, xp: 200 }, { from: 75, xp: 400 }],
  fatigue: [1, .6, .3], prodigyMultiplier: 2,
  gates: [50, 75, 100],
  examChance: .6, winningYears: 1, predictionHits: 20,
  friends: 3, friendLevel: 3, commissions: 10, closeFriendLevel: 5,
  exerciseWeeks: 8, enduranceWeeks: 96,
  marathon: { energy: 4, price: 300, minVitality: 60, xp: 40 },
  venueXp: {
    schoolHouseTour: { charm: 6 }, coffee: { charm: 10 }, cfaNight: { ability: 28 }, alleyWonton: { vitality: 3 },
    antiqueMarket: { ability: 10 }, techSalon: { charm: 10 }, hackathon: { ability: 45, vitality: -5 },
    training: { vitality: 15 }, jiuguangTea: { charm: 10 }, chipNightTalk: { ability: 24 },
    teaTalk: { charm: 12 }, jazzBar: { charm: 20 }, privateBanquet: { charm: 20 }, villaTea: { charm: 16 },
    tennisClub: { vitality: 10, charm: 6 }, shiliupuNight: { charm: 14 }, ifcSkyLounge: { charm: 12 },
    juluGallery: { charm: 10 }, riverYacht: { vitality: 10, charm: 6 },
  },
  wealthAnchors: [[10_000, 0], [100_000, 15], [1_000_000, 40], [10_000_000, 70], [100_000_000, 100]],
  network: { normal: 2, blue: 4, purple: 8, gold: 14, red: 20 }, intimacyScale: 5, reputationDivisor: 4,
  favor: { cap: 3, initial: 1, study: 1 },
  formerXp: { teaNote: 4, chess: 6, museum: 6,
    bonds: {
      n01: { low: 8 },
      n02: { drink: 8, meet: 10, accept: 12 },
      n03: { equity: 10, bond: 12 },
      n04: { intro: 10 },
      n05: { note: 8 },
      n06: { method: 10, opt: 8 },
      n07: { fund: 10, circle: 12 },
      n08: { chat: 8, legal: 12, family: 12 },
      n09: { help: 8, upgrade: 12, macro: 10, vip: 12 },
      n10: { connect: 10, partner: 10 },
      n11: { go: 12, seat: 12 },
      n12: { attend: 10 },
      b01: { discuss: 10, listen: 12 },
      b02: { promote: 12, quota: 14 },
      b03: { mingle: 12 },
      b04: { backup: 12 },
      b05: { ask: 10, social: 12 },
      b06: { join: 14 },
    } },
  backgroundXpPerReputation: 10, cashPerWealthXp: 200,
  energyBase: 10, vitalityPerEnergy: 10, energyAt25: 1, energyAt75: 2, runningBuffEnergy: 1,
  salary: { cap: 2, base: .4, years: 5, annual: .04 },
  reputation: { monthLead: 5, monthLag: 10, win: 1, loss: -1, year: 1, bigWinFraction: .1, bigWin: 1, forced: -3, debt: -2 },
} as const

export const circles = [
  { title: '散户厅', worth: 0, reputation: 0, seats: 3, cardCapMul: 1 },
  { title: '大户室', worth: 500_000, reputation: 20, seats: 4, cardCapMul: 2 },
  { title: '私行客户', worth: 5_000_000, reputation: 40, seats: 5, cardCapMul: 4 },
  { title: '私董会', worth: 20_000_000, reputation: 65, seats: 6, cardCapMul: 8 },
  { title: '上海滩', worth: 100_000_000, reputation: 85, seats: 6, cardCapMul: 15 },
] as const

export const reputationFromXp = (xp: number) => Math.max(1, Math.floor(xp / growth.backgroundXpPerReputation))
