import { chooseLife } from './lifeLine'
import { approach, introduce, attendDinner } from './introductions'
import { observe } from './fieldResearch'
import { attendCalendar } from './calendarVisit'
import { freshOuting, equip } from './outingClock'
import { requestCard, setCrew, startingFavor, treatMeal, relationship } from './relationships'
import { resolveHardship } from './hardship'
import { assets } from '../content/assets'
import type { SideHustleId } from '../content/career'
import type { HostessTier } from '../content/hostesses'
import { origins } from '../content/origins'
import type { PlaceId } from '../content/places'
import { npcById } from '../content/roster'
import { netWorthMilestones } from '../content/tradeTitles'
import { discardCard, useItem } from './actions'
import { archiveStatement, newLedger, performSideHustle } from './billing'
import { checkAchievements, progressCommissions, resolveBondMail } from './bonds'
import { resolveCityEvent } from './cityEvents'
import { initialDividendRates } from './dividends'
import { generateMacro, TOTAL_MONTHS } from './macro'
import { readMail, replyMail, sendMail } from './mail'
import { confirmStatement, continueEndless, jumpToNextEvent, nextDay, nextMonth, openNextSession, prepareWeek, tickMarket } from './market'
import {
  collectOfferCard, replaceCard, resolveKtvMinigame, resolveTableMinigame, startKtvSession, startTableSession, toggleHostessAlt,
} from './minigameFlow'
import type { LiarsDiceAction } from './minigames/liarsDice/game'
import type { MengZhaAction } from './minigames/mengZha/game'
import { weeklyMinigameCap, type Game, type Leverage, type Profile, type Side } from './model'
import { interactNpc, strollPlace, visitCompany } from './social'
import { passedGates, refreshDerivedStats, startingStats } from './derivedStats'
import { maxEnergy, zeroStats } from './stats'
import { buyHome, closePosition, netWorth, profit, sellHome, trade, type Size } from './trading'

export function startingAge(id: Profile['origin'], value: number) {
  const { minAge, maxAge, defaultAge } = origins[id]
  return Number.isFinite(value) ? Math.min(maxAge, Math.max(minAge, Math.trunc(value))) : defaultAge
}

export function createGame(profile: Profile, seed: number, totalMonths = TOTAL_MONTHS): Game {
  const origin = origins[profile.origin]
  const quotes = Object.fromEntries(assets.map(a => {
    return [a.id, { price: a.price, open: a.price, weekOpen: a.price, history: [a.price], steps: [], defaultLoss: 0, creditSpread: 0, insight: '', limitState: null, carryShock: 0 }]
  }))
  const startingWorth = origin.cash + (origin.home ? quotes[origin.home].price : 0)
  const stats = startingStats(profile.origin)
  const initialMilestones = netWorthMilestones.filter(m => m.amount <= startingWorth).map(m => m.amount)
  const cap = weeklyMinigameCap({ unlockedMilestones: initialMilestones })
  const g: Game = {
    pendingLifeEvent: null, lifeChoices: [],
    seed: seed >>> 0, rng: seed >>> 0, person: { ...profile, age: startingAge(profile.origin, profile.age) },
    cash: origin.cash, startingWorth, week: 0, tick: 0, closed: false, ended: false, endless: false, session: 'day', phase: 'trading',
    totalMonths: Math.max(12, Math.min(TOTAL_MONTHS, Math.trunc(totalMonths || TOTAL_MONTHS))),
    dividendRates: initialDividendRates(),
    factorStartWeek: 0, script: generateMacro(seed), quotes, positions: {}, homes: {}, energy: 0,
    ktvLeft: cap, tableLeft: cap, activeMinigame: null, pendingOffer: null,
    hostessStreaks: {}, unlockedHostessAlts: [], hostessAltActive: {},
    circle: 0, gatesPassed: passedGates(stats), weeklyTraining: { ability: 0, charm: 0, vitality: 0 },
    exerciseWeeks: 0, lastExerciseWeek: -1, winningYears: 0, predictionHits: 0,
    crew: [...origin.contacts], relations: {}, socialPrices: {},
    favor: Object.fromEntries(origin.contacts.map(id => [id, 1])), stats, xp: zeroStats(), equipment: [], contacts: Object.fromEntries(origin.contacts.map(id => [id, 1])),
    reputation: origin.stats.background, inbox: [], effects: [], insights: {}, lastClue: null, creditRescued: false,
    signals: [], npcRecord: {},
    unlockedStatTiers: [],
    districtVisits: { bund: 0, lujiazui: 0, jingan: 0, wutong: 0, zhangjiang: 0, qiantan: 0 },
    visitedVenues: [], seenCityEvents: [], commissions: [], completedCommissions: 0,
    bondStoriesSent: [], storyFlags: {}, achievements: [],
    venueLog: { daily: {}, monthly: {}, strollCount: 0 }, pendingCityEvent: null, pendingInvestments: [], cityBuffs: {},
    unlockedMilestones: initialMilestones, worthHistory: [{ week: 0, worth: Math.round(startingWorth) }], bannerSeenDay: {},
    milestones: { fiPeak: 0, commodityTrades: 0, foreignProfit: 0, techProfit: 0 }, pendingCard: null, pendingStatement: null,
    collection: [],
    ledger: newLedger(stats, startingWorth, quotes),
    outing: freshOuting(), inventory: [], perks: {}, bills: [], news: [], notice: '', noticeId: 0
  }
  if (origin.home) g.homes[origin.home] = { basis: quotes[origin.home].price, loan: 0, principal: 0 }
  for (const id of g.crew) { g.favor[id] = startingFavor(g); relationship(g, id) }
  refreshDerivedStats(g, true)
  g.energy = maxEnergy(g)
  for (const id of origin.contacts) sendMail(g, {
    category: 'npc', npcId: id, title: npcById[id].name + ' · 老朋友来信', body: npcById[id].mailTopic,
    assetId: npcById[id].companyAssetId, choices: [{ id: 'study', label: '请教近况', effect: 'training', value: 10 }]
  })
  prepareWeek(g)
  return g
}

export function cumulativeSalaryIncome(g: Game): number {
  return g.bills.reduce((sum, b) => sum + b.income.salary, 0) + (g.pendingStatement?.income.salary ?? 0)
}

export function cumulativeInvestmentProfit(g: Game): number {
  let total = 0
  for (const b of g.bills) {
    total += b.income.trading + b.income.dividend + b.income.coupon + b.income.rent - b.expenses.fees - b.expenses.interest
  }
  if (g.pendingStatement) {
    const b = g.pendingStatement
    total += b.income.trading + b.income.dividend + b.income.coupon + b.income.rent - b.expenses.fees - b.expenses.interest
  } else {
    total += g.ledger.trading - g.ledger.fees - g.ledger.interest
  }
  for (const [id, p] of Object.entries(g.positions)) {
    total += profit(p, g.quotes[id].price)
  }
  for (const [id, h] of Object.entries(g.homes)) {
    total += g.quotes[id].price - h.basis
  }
  return total
}

export const rankings = [
  [25, '陆家嘴股神'], [10, '外滩大鳄'], [4, '浦江新贵'], [1, '稳健理财家'], [0, '沪上小散'], [-Infinity, '外滩吹风人'],
] as const

export function titleFor(g: Game) {
  if (netWorth(g) >= 100_000_000 || g.unlockedMilestones?.includes(100_000_000)) return '沪上首富'
  const inv = cumulativeInvestmentProfit(g)
  const hasTraded =
    Object.keys(g.positions).length > 0 ||
    g.ledger.trading !== 0 ||
    g.ledger.fees > 0 ||
    g.bills.some(b => b.income.trading !== 0 || b.expenses.fees > 0)
  const raw = rankings.find(([multiple]) => inv >= g.startingWorth * multiple)![1]
  if (!hasTraded && (raw === '陆家嘴股神' || raw === '外滩大鳄' || raw === '浦江新贵')) return '稳健理财家'
  return raw
}

export type Command =
  | { type: 'CONFIRM_STATEMENT' | 'CONTINUE_ENDLESS' }
  | { type: 'STROLL_PLACE'; placeId: PlaceId; activityId: string }
  | { type: 'SIDE_HUSTLE'; hustleId: SideHustleId }
  | { type: 'RESOLVE_CITY_EVENT'; choiceId: string }
  | { type: 'CHOOSE_LIFE'; index: number }
  | { type: 'SET_CREW'; ids: string[] }
  | { type: 'TREAT_MEAL' | 'REQUEST_CARD'; npcId: string }
  | { type: 'INTERACT_NPC'; npcId: string; topicIndex: number; assetId?: string }
  | { type: 'VISIT_COMPANY'; assetId: string; topicIndex?: number }
  | { type: 'READ_MAIL'; mailId: string }
  | { type: 'REPLY_MAIL'; mailId: string; choiceId: string }
  | { type: 'DISCARD_CARD'; slot: number }
  | { type: 'REPLACE_CARD'; slot: number | null }
  | { type: 'START_MINIGAME'; kind: 'ktv'; tier: HostessTier; hostessId?: string }
  | { type: 'START_MINIGAME'; kind: 'table' }
  | { type: 'MINIGAME_RESULT'; kind: 'ktv'; rounds: LiarsDiceAction[][]; forfeited?: boolean }
  | { type: 'MINIGAME_RESULT'; kind: 'table'; actions: MengZhaAction[]; forfeited?: boolean }
  | { type: 'TOGGLE_HOSTESS_ALT'; hostessId: string }
  | { type: 'collect'; index: number }
  | { type: 'tick' | 'openSession' | 'openDay' | 'startNextWeek' | 'nextDay' | 'jumpEvent' | 'retire' | 'month' }
  | { type: 'INSPECT_ASSET'; assetId: string }
  | { type: 'EQUIP' | 'OBSERVE' | 'ATTEND_CALENDAR'; id: string }
  | { type: 'APPROACH'; venueId: string; npcId: string }
  | { type: 'INTRODUCE'; host: string; npcId: string }
  | { type: 'ATTEND_DINNER'; venueId: string; npcId: string; topic: number }
  | { type: 'item'; id: string; slot: number; direction?: 1 | -1 }
  | { type: 'trade'; id: string; side: Side; lev: Leverage; size: Size }
  | { type: 'close' | 'mortgage' | 'buyHome' | 'sellHome'; id: string }

function cloneGame(current: Game): Game {
  return {
    ...current,
    lifeChoices: current.lifeChoices.map(c => ({ ...c })),
    person: { ...current.person },
    script: [...current.script],
    quotes: Object.fromEntries(Object.entries(current.quotes).map(([id, q]) => [id, { ...q, history: [...q.history] }])),
    stats: { ...current.stats },
    xp: { ...current.xp },
    gatesPassed: [...current.gatesPassed], weeklyTraining: { ...current.weeklyTraining },
    equipment: [...current.equipment],
    crew: [...current.crew], relations: Object.fromEntries(Object.entries(current.relations).map(([id, r]) => [id, { ...r }])),
    socialPrices: { ...current.socialPrices },
    contacts: { ...current.contacts }, favor: { ...current.favor },
    ledger: { ...current.ledger, reputationChanges: { ...current.ledger.reputationChanges }, realizedByCat: { ...current.ledger.realizedByCat }, trades: [...(current.ledger.trades ?? [])] },
    pendingStatement: current.pendingStatement
      ? { ...current.pendingStatement, income: { ...current.pendingStatement.income }, expenses: { ...current.pendingStatement.expenses } }
      : null,
    effects: current.effects.map(e => ({ ...e })),
    insights: { ...current.insights },
    inbox: [...current.inbox],
    signals: current.signals.map(s => ({ ...s, actualPath: s.actualPath ? [...s.actualPath] : undefined })),
    npcRecord: Object.fromEntries(Object.entries(current.npcRecord).map(([id, r]) => [id, { ...r }])),
    unlockedStatTiers: [...(current.unlockedStatTiers ?? [])],
    districtVisits: { bund: 0, lujiazui: 0, jingan: 0, wutong: 0, zhangjiang: 0, qiantan: 0, ...(current.districtVisits ?? {}) },
    visitedVenues: [...(current.visitedVenues ?? [])],
    seenCityEvents: [...(current.seenCityEvents ?? [])],
    commissions: (current.commissions ?? []).map(c => ({ ...c })),
    bondStoriesSent: [...(current.bondStoriesSent ?? [])],
    storyFlags: { ...(current.storyFlags ?? {}) },
    achievements: [...(current.achievements ?? [])],
    venueLog: {
      daily: { ...current.venueLog.daily },
      monthly: { ...current.venueLog.monthly },
      cityEventDay: current.venueLog.cityEventDay,
      strollCount: current.venueLog.strollCount,
    },
    pendingCityEvent: current.pendingCityEvent ? { ...current.pendingCityEvent } : null,
    pendingInvestments: current.pendingInvestments.map(inv => ({ ...inv })),
    cityBuffs: { ...current.cityBuffs },
    unlockedMilestones: [...current.unlockedMilestones],
    worthHistory: [...current.worthHistory],
    bannerSeenDay: { ...(current.bannerSeenDay ?? {}) },
    activeMinigame: current.activeMinigame
      ? (current.activeMinigame.kind === 'ktv'
        ? { ...current.activeMinigame, roundSeeds: [...current.activeMinigame.roundSeeds] as [number, number, number, number, number] }
        : { ...current.activeMinigame, npcIds: [...current.activeMinigame.npcIds] })
      : null,
    pendingOffer: current.pendingOffer ? { ...current.pendingOffer, offers: [...current.pendingOffer.offers] } : null,
    hostessStreaks: { ...(current.hostessStreaks ?? {}) },
    unlockedHostessAlts: [...(current.unlockedHostessAlts ?? [])],
    hostessAltActive: { ...(current.hostessAltActive ?? {}) },
    collection: [...current.collection],
    milestones: { ...current.milestones },
    positions: Object.fromEntries(Object.entries(current.positions).map(([id, p]) => [id, { ...p, financing: [...p.financing] }])),
    homes: Object.fromEntries(Object.entries(current.homes).map(([id, h]) => [id, { ...h }])),
    outing: { ...current.outing, worn: { ...current.outing.worn }, weekly: { ...current.outing.weekly },
      failed: { ...current.outing.failed }, cooling: { ...current.outing.cooling }, profitable: [...current.outing.profitable],
      dinners: [...current.outing.dinners], attended: { ...current.outing.attended } },
    perks: { ...current.perks },
    inventory: [...current.inventory],
    bills: [...current.bills],
    news: [...current.news],
  }
}

export function reduceGame(current: Game, cmd: Command): Game {
  if (cmd.type === 'CHOOSE_LIFE') {
    if (!current.pendingLifeEvent || current.ended) return current
    const g = cloneGame(current)
    return chooseLife(g,cmd.index) ? g : current
  }
  if (current.pendingLifeEvent && !current.ended) return current
  if (cmd.type === 'CONTINUE_ENDLESS' && current.ended) {
    const g = cloneGame(current)
    continueEndless(g)
    return g
  }
  if (cmd.type === 'retire' && !current.ended) {
    const g = { ...cloneGame(current), bills: [...current.bills], inbox: [...current.inbox], perks: { ...current.perks }, pendingCard: null, activeMinigame: null, pendingOffer: null }
    if (g.pendingStatement) archiveStatement(g)
    else g.cash -= g.ledger.interest
    g.ended = true
    return g
  }
  if (current.pendingStatement && cmd.type !== 'CONFIRM_STATEMENT' && cmd.type !== 'SIDE_HUSTLE') return current
  if (current.pendingCard && cmd.type !== 'REPLACE_CARD') return current
  if (current.pendingCityEvent && cmd.type !== 'RESOLVE_CITY_EVENT' && cmd.type !== 'REPLACE_CARD') return current
  if (current.ended) return current
  if (current.activeMinigame && cmd.type !== 'MINIGAME_RESULT') return current
  if (current.pendingOffer && cmd.type !== 'collect') return current

  const g = cloneGame(current)
  switch (cmd.type) {
    case 'CONFIRM_STATEMENT': confirmStatement(g); break
    case 'STROLL_PLACE': strollPlace(g, cmd.placeId, cmd.activityId); break
    case 'RESOLVE_CITY_EVENT': resolveCityEvent(g, cmd.choiceId); break
    case 'SIDE_HUSTLE': performSideHustle(g, cmd.hustleId); break
    case 'SET_CREW': setCrew(g, cmd.ids); break
    case 'TREAT_MEAL': treatMeal(g, cmd.npcId); break
    case 'REQUEST_CARD': requestCard(g, cmd.npcId); break
    case 'INTERACT_NPC': interactNpc(g, cmd.npcId, cmd.topicIndex, cmd.assetId); break
    case 'VISIT_COMPANY': visitCompany(g, cmd.assetId, cmd.topicIndex); break
    case 'READ_MAIL': readMail(g, cmd.mailId); break
    case 'REPLY_MAIL': {
      const m = g.inbox.find(x => x.id === cmd.mailId)
      if (m && g.hardship?.mailId === m.id) resolveHardship(g, m.id, cmd.choiceId)
      else if (m?.bondStoryKey) resolveBondMail(g, m, cmd.choiceId)
      else replyMail(g, cmd.mailId, cmd.choiceId)
      break
    }
    case 'INSPECT_ASSET': progressCommissions(g, { type: 'inspectAsset', assetId: cmd.assetId }); break
    case 'DISCARD_CARD': discardCard(g, cmd.slot); break
    case 'REPLACE_CARD': replaceCard(g, cmd.slot); break
    case 'START_MINIGAME':
      if (cmd.kind === 'ktv') startKtvSession(g, cmd.tier, cmd.hostessId)
      else startTableSession(g)
      break
    case 'MINIGAME_RESULT': {
      const ok = cmd.kind === 'ktv'
        ? resolveKtvMinigame(g, cmd.rounds, cmd.forfeited)
        : resolveTableMinigame(g, cmd.actions, cmd.forfeited)
      if (!ok) return current
      break
    }
    case 'TOGGLE_HOSTESS_ALT': toggleHostessAlt(g, cmd.hostessId); break
    case 'collect': collectOfferCard(g, cmd.index); break
    case 'tick': tickMarket(g); break
    case 'openDay': case 'openSession': case 'startNextWeek': openNextSession(g); break
    case 'nextDay': nextDay(g); break
    case 'jumpEvent': jumpToNextEvent(g); break
    case 'month': nextMonth(g); break
    case 'APPROACH': approach(g,cmd.venueId,cmd.npcId); break
    case 'INTRODUCE': introduce(g,cmd.host,cmd.npcId); break
    case 'ATTEND_DINNER': attendDinner(g,cmd.venueId,cmd.npcId,cmd.topic); break
    case 'OBSERVE': observe(g,cmd.id); break
    case 'ATTEND_CALENDAR': attendCalendar(g,cmd.id); break
    case 'EQUIP': equip(g,cmd.id); checkAchievements(g); break
    case 'item': useItem(g, cmd.slot, cmd.id, cmd.direction ?? 1); break
    case 'trade': trade(g, cmd.id, cmd.side, cmd.lev, cmd.size); break
    case 'close': closePosition(g, cmd.id); break
    case 'mortgage': case 'buyHome': buyHome(g, cmd.id, cmd.type === 'mortgage'); break
    case 'sellHome': sellHome(g, cmd.id); break
  }
  return g
}
