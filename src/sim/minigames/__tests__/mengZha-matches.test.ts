import { expect, it } from 'vitest';
import { fullStats, sampleCount } from './stats';
import {
  applyMengZhaAction, createMengZhaGame, createRng, decideMengZhaAction, legalMengZhaActions, simpleBankerPolicy,
  type MengZhaAction, type MengZhaEvent, type MengZhaState,
} from '../index';

const profiles = {
  cautious: { bluff: 0.1, caution: 0.9 },
  balanced: { bluff: 0.5, caution: 0.5 },
  aggressive: { bluff: 0.9, caution: 0.1 },
};

const profileOrder = ['cautious', 'balanced', 'aggressive'] as const;

function emptyBets() {
  return { cautious: [0, 0, 0, 0, 0], balanced: [0, 0, 0, 0, 0], aggressive: [0, 0, 0, 0, 0] };
}

function shares(counts: number[]) {
  const total = counts.reduce((sum, n) => sum + n, 0);
  return counts.map(n => n / total);
}

function average(portions: number[]) {
  return portions.reduce((sum, portion, i) => sum + portion * (i + 1), 0);
}

function profile(seed: number, seat: number): keyof typeof profiles {
  return profileOrder[(seat + Math.floor(seed / 7)) % profileOrder.length];
}

function sameAction(a: MengZhaAction, b: MengZhaAction) {
  if (a.type !== b.type) return false;
  switch (a.type) {
    case 'pass':
    case 'discard': return 'card' in b && a.card.rank === b.card.rank && a.card.suit === b.card.suit;
    case 'bet': return b.type === 'bet' && a.amount === b.amount;
    case 'open': return b.type === 'open' && a.playerIds.length === b.playerIds.length &&
      a.playerIds.every((id, i) => id === b.playerIds[i]);
    default: return true;
  }
}

function checkTable(s: MengZhaState, seed: number) {
  const seen = new Set<string>();
  for (const p of s.players) {
    const passing = s.phase === 'passing' || s.phase === 'bankerDiscard';
    const count = passing && p.id === s.currentPlayerId ? 3 : 2;
    if (p.hand.length !== count) throw new Error('Wrong hand size at seed ' + seed);
    for (const c of p.hand) {
      const key = c.suit + c.rank;
      if (seen.has(key)) throw new Error('Duplicate card at seed ' + seed);
      seen.add(key);
    }
  }
}

function match(seed: number, count: number, record = false) {
  const rng = createRng(seed);
  const players = Array.from({ length: count }, (_, seat) => ({ id: String(seat) }));
  let s = createMengZhaGame({ players, bankerId: '0' }, rng);
  const events: MengZhaEvent[] = [];
  const bets = emptyBets();
  let steps = 0;
  checkTable(s, seed);
  while (s.phase !== 'finished') {
    const id = s.currentPlayerId;
    const a = id === s.bankerId ? simpleBankerPolicy(s) : decideMengZhaAction(s, id, profiles[profile(seed, +id)], rng);
    if (!legalMengZhaActions(s, id).some(b => sameAction(a, b)) || ++steps > (2 * count + 2) * s.maxRounds) {
      throw new Error('Invalid action or nonterminating match at seed ' + seed);
    }
    const next = applyMengZhaAction(s, id, a, rng);
    if (!next.ok) throw new Error(next.error + ' at seed ' + seed);
    if (a.type === 'bet') bets[profile(seed, +id)][a.amount - 1]++;
    if (record) events.push(...next.events);
    s = next.state;
    checkTable(s, seed);
  }
  return { s, bets, events };
}

it('reproduces every event with the same seed and strategies', () => {
  expect(match(73, 8, true).events).toEqual(match(73, 8, true).events);
});

it('finishes seeded matches with legal actions and unique cards at every step', () => {
  const matches = sampleCount(1000);
  let rounds = 0, opened = 0;
  const bets = [0, 0, 0, 0, 0];
  const byProfile = emptyBets();
  const drinks = { aggressive: 0, cautious: 0, balanced: 0 }, seats = { ...drinks };
  for (let seed = 0; seed < matches; seed++) {
    const count = 4 + seed % 7;
    const { s, bets: amounts } = match(seed, count);
    rounds += s.round;
    opened += s.history.reduce((n, r) => n + r.opened.length, 0);
    for (const group of profileOrder) {
      amounts[group].forEach((n, i) => {
        byProfile[group][i] += n;
        bets[i] += n;
      });
    }
    for (let seat = 1; seat < count; seat++) {
      const group = profile(seed, seat);
      seats[group]++;
      drinks[group] += s.drinks[String(seat)];
    }
  }
  if (!fullStats) return;
  console.info('mengZha', { matches, rounds, opened, bets, byProfile, drinks, seats });
  const portions = shares(bets);
  expect(average(portions)).toBeGreaterThanOrEqual(2.6);
  expect(average(portions)).toBeLessThanOrEqual(3.1);
  const bounds = [[0.15, 0.22], [0.20, 0.25], [0.22, 0.28], [0.15, 0.22], [0.10, 0.18]];
  bounds.forEach(([min, max], i) => {
    expect(portions[i]).toBeGreaterThanOrEqual(min);
    expect(portions[i]).toBeLessThanOrEqual(max);
  });
  const cautious = average(shares(byProfile.cautious)), balanced = average(shares(byProfile.balanced));
  const aggressive = shares(byProfile.aggressive);
  expect(balanced - cautious).toBeGreaterThan(0.2);
  expect(average(aggressive) - balanced).toBeGreaterThan(0.2);
  expect(aggressive[0] + aggressive[1]).toBeGreaterThan(0.30);
  expect(aggressive[3] + aggressive[4]).toBeGreaterThan(0.40);
});
