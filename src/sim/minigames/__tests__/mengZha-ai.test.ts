import { expect, it } from 'vitest';
import { fullStats, sampleCount } from './stats';
import {
  compareMengZha, createDeck, createMengZhaGame, createRng, decideMengZhaAction, evaluateMengZha,
  handPercentile, legalMengZhaActions, tablePercentile, type Card, type MengZhaState, type Rank,
} from '../index';

const heart = (rank: Rank): Card => ({ suit: 'heart', rank });
const baseline = createMengZhaGame({ players: ['a', 'b', 'c', 'd'].map(id => ({ id })), bankerId: 'a' }, createRng(1));

function guestTurn(phase: 'passing' | 'betting', hand: Card[]): MengZhaState {
  return { ...baseline, phase, currentPlayerId: 'b', players: baseline.players.map(p => p.id === 'b' ? { ...p, hand } : p) };
}

it('preserves input order and isolates cached strengths from changes to returned evaluations', () => {
  const a = heart(12), b = heart(14);
  const first = evaluateMengZha([a, b]);
  first.scores[0] = 0;
  first.best[2].rank = 2;
  const reversed = evaluateMengZha([b, a]);
  expect(reversed.best).toEqual([b, a, heart(13)]);
  expect(reversed.scores).toEqual([14]);
});

it('matches exact average percentile ranks including ties and reversed cards', () => {
  const deck = createDeck();
  const pairs = deck.flatMap((a, i) => deck.slice(i + 1).map(b => [a, b] as const));
  expect(pairs).toHaveLength(1326);
  for (const pair of [pairs[0], pairs[111], pairs[712], pairs[1311]]) {
    const comparisons = pairs.map(p => compareMengZha(p, pair));
    const lower = comparisons.filter(result => result < 0).length;
    const tied = comparisons.filter(result => result === 0).length;
    const rank = (lower + (tied - 1) / 2) / (pairs.length - 1);
    expect(handPercentile(pair)).toBe(rank);
    expect(handPercentile([pair[1], pair[0]])).toBe(rank);
  }
});

it('ranks pairs against the strongest pair in each of the 22100 triples', () => {
  const deck = createDeck();
  const raw = deck.map((a, i) => deck.map((b, j) => i < j ? handPercentile([a, b]) : 0));
  const selected: number[] = [];
  for (let i = 0; i < deck.length; i++) {
    for (let j = i + 1; j < deck.length; j++) {
      for (let k = j + 1; k < deck.length; k++) {
        selected.push(Math.max(raw[i][j], raw[i][k], raw[j][k]));
      }
    }
  }
  expect(selected).toHaveLength(22100);
  const midranks = new Map<number, number>();
  let pairIndex = 0;
  for (const [i, a] of deck.entries()) {
    for (let j = i + 1; j < deck.length; j++) {
      if (!fullStats && pairIndex++ % 10 !== 0) continue;
      const strength = raw[i][j];
      if (!midranks.has(strength)) {
        const lower = selected.filter(s => s < strength).length;
        const ties = selected.filter(s => s === strength).length;
        midranks.set(strength, (lower + Math.max(0, ties - 1) / 2) / (selected.length - 1));
      }
      expect(tablePercentile([a, deck[j]])).toBe(midranks.get(strength));
      expect(tablePercentile([deck[j], a])).toBe(midranks.get(strength));
    }
  }
});

it('passes the lowest dropped rank among equally strong keeps, in every input position', () => {
  for (const ranks of [[12, 13, 14], [14, 12, 13], [13, 14, 12]] as const) {
    const s = guestTurn('passing', ranks.map(heart));
    expect(decideMengZhaAction(s, 'b', { bluff: 0, caution: 0 }, createRng(1)))
      .toEqual({ type: 'pass', card: heart(12) });
  }
  const pair = guestTurn('passing', [heart(2), { suit: 'club', rank: 2 }, heart(14)]);
  expect(decideMengZhaAction(pair, 'b', { bluff: 0, caution: 0 }, createRng(1)))
    .toEqual({ type: 'pass', card: heart(14) });
});

it.each(['passing', 'betting'] as const)('never reads opponents’ hands when %s', phase => {
  const s = guestTurn(phase, phase === 'betting' ? [heart(4), heart(8)] : [heart(4), heart(8), heart(5)]);
  const personality = { bluff: 0.6, caution: 0.2 };
  const hidden = { ...s, players: s.players.map(p => p.id === 'b' ? p : {
    ...p, get hand(): Card[] { throw new Error('Read another seat’s hand'); },
  }) };
  const expected = decideMengZhaAction(s, 'b', personality, createRng(42));
  expect(decideMengZhaAction(hidden, 'b', personality, createRng(42))).toEqual(expected);
  expect(legalMengZhaActions(s, 'b')).toContainEqual(expected);
});

it('varies strong bets and sometimes bluffs weak hands while cautious weak hands bet the minimum', () => {
  const weak = guestTurn('betting', [heart(2), { rank: 5, suit: 'spade' }]);
  const strong = guestTurn('betting', [heart(14), { rank: 14, suit: 'spade' }]);
  const bets = (s: MengZhaState, bluff: number, caution: number) => {
    const rng = createRng(31);
    return Array.from({ length: sampleCount(100) }, () => {
      const a = decideMengZhaAction(s, 'b', { bluff, caution }, rng);
      if (a.type !== 'bet') throw new Error('Expected bet');
      return a.amount;
    });
  };
  expect(new Set(bets(weak, 0, 1))).toEqual(new Set([1]));
  const bluffs = bets(weak, 1, 0);
  expect(Math.max(...bluffs)).toBeLessThanOrEqual(5);
  expect(Math.min(...bluffs)).toBeGreaterThanOrEqual(1);
  const high = bets(strong, 0.5, 0.5);
  expect(Math.min(...high)).toBeGreaterThanOrEqual(3);
  expect(Math.max(...high)).toBeLessThanOrEqual(5);
  if (fullStats) {
    expect(Math.max(...bluffs)).toBe(5);
    expect(Math.min(...bluffs)).toBe(1);
    expect(new Set(high).size).toBeGreaterThan(1);
  }
});
