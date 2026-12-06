import { circles, growth, trainableStats, reputationFromXp } from '../content/growth'
import { origins, type OriginId } from '../content/origins'
import { npcById } from '../content/roster'
import { assetById, report, type Game } from './model'
import { checkStatUnlocks } from './statUnlocks'
import { checkGrowthGates, gateId, xpCost } from './training'
import { netWorth } from './trading'

const bounded = (n: number) => Math.max(0, Math.min(100, Math.floor(n)))
export function wealthFor(worth: number) {
  const anchors = growth.wealthAnchors
  if (worth <= anchors[0][0]) return 0
  for (let i = 1; i < anchors.length; i++) {
    const [hi, points] = anchors[i], [lo, base] = anchors[i - 1]
    if (worth === hi) return points
    if (worth < hi) return bounded(base + (points - base) * Math.log(worth / lo) / Math.log(hi / lo))
  }
  return 100
}

export function circleFor(worth: number, reputation: number) {
  let level = 0
  circles.forEach((c, i) => { if (worth >= c.worth && reputation >= c.reputation) level = i })
  return level
}

export function networkScore(contacts: Game['contacts'], seats: number) {
  return Object.entries(contacts).map(([id, level]) => growth.network[npcById[id].tier] * level)
    .sort((a, b) => b - a).slice(0, seats).reduce((a, b) => a + b, 0) / growth.intimacyScale
}
export function backgroundParts(g: Pick<Game, 'person' | 'contacts' | 'crew' | 'reputation'>) {
  return { origin: origins[g.person.origin].stats.background, network: g.crew.reduce((sum, id) => sum + growth.network[npcById[id].tier] * g.contacts[id] / growth.intimacyScale, 0),
    reputation: g.reputation / growth.reputationDivisor }
}
export function startingStats(origin: OriginId) {
  const o = origins[origin], worth = o.cash + (o.home ? assetById[o.home].price : 0)
  const contacts = Object.fromEntries(o.contacts.map(id => [id, 1]))
  const base = o.stats.background
  const network = networkScore(contacts, circles[0].seats)
  return { ...o.stats, wealth: wealthFor(worth), background: bounded(base + network + base / growth.reputationDivisor) }
}
export function refreshDerivedStats(g: Game, silent = false) {
  const parts = backgroundParts(g)
  g.stats.background = bounded(parts.origin + parts.network + parts.reputation)
  g.stats.wealth = bounded(wealthFor(netWorth(g)))
  checkGrowthGates(g)
  checkStatUnlocks(g, silent)
}
export function checkCircle(g: Game) {
  const level = circleFor(netWorth(g), g.reputation)
  if (level > g.circle) {
    g.worthHistory.push({ week:g.week, worth:Math.round(netWorth(g)), event:'晋入'+circles[level].title })
    g.circle = level
    report(g, '圈层晋升 · ' + circles[level].title)
  }
  refreshDerivedStats(g)
}

export function changeReputation(g: Game, delta: number, reason: string) {
  const before = g.reputation
  g.reputation = bounded(before + delta)
  if (before === g.reputation) return
  const changes = g.ledger.reputationChanges ??= {}
  changes[reason] = (changes[reason] ?? 0) + g.reputation - before
  refreshDerivedStats(g)
}

export function convertedReward(g: Game, stat: 'wealth' | 'background', xp: number) {
  if (stat === 'background') changeReputation(g, reputationFromXp(xp), '社交往来')
  else {
    const cash = xp * growth.cashPerWealthXp
    g.cash += cash
    g.ledger.incidental += cash
  }
}

export function passedGates(stats: Game['stats']) {
  return trainableStats.flatMap(key => growth.gates.filter(n => stats[key] >= n).map(n => gateId(key, n)))
}
export function initializeGrowth(g: Game) {
  g.gatesPassed = passedGates(g.stats)
  for (const key of trainableStats) {
    g.xp[key] = g.stats[key] === 100 ? 0 : Math.min(xpCost(g.stats[key]), Math.max(0, g.xp[key]))
  }
  g.xp.wealth = g.xp.background = 0
  g.circle = circleFor(netWorth(g), g.reputation)
  g.exerciseWeeks = g.winningYears = g.predictionHits = 0
  g.lastExerciseWeek = -1
  g.weeklyTraining = { ability: 0, charm: 0, vitality: 0 }
}
