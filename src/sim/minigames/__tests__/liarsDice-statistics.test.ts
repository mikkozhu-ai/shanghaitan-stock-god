import { expect, it } from 'vitest';
import { fullStats, sampleCount } from './stats';
import {
  applyLiarsDiceAction, countCup, createLiarsDiceGame, createRng, cupDistribution,
  decideLiarsDiceAction, rollCup,
} from '../index';

it.each([2, 3])('counts seeded cups across all faces and modes with %i seats', playerCount => {
  const rng = createRng(4004);
  const samples = sampleCount(200_000);
  const cases = Array.from({ length: 12 }, (_, i) => ({
    face: 1 + i % 6, zhai: i >= 6, hits: Array<number>(8).fill(0),
  }));
  for (let i = 0; i < samples; i++) {
    const cup = rollCup(rng, playerCount);
    for (const entry of cases) entry.hits[countCup(cup, entry.face, entry.zhai)]++;
  }
  for (const { face, zhai, hits } of cases) {
    const mass = cupDistribution(face, zhai, playerCount);
    expect(hits).toHaveLength(mass.length);
    expect(hits.reduce((sum, n) => sum + n, 0)).toBe(samples);
    expect(mass.reduce((sum, p) => sum + p, 0)).toBeCloseTo(1, 12);
    if (!fullStats) continue;
    for (let i = 0; i < mass.length; i++) expect(Math.abs(hits[i] / samples - mass[i])).toBeLessThan(0.01);
  }
});

it('finishes seeded games across two to six seats', () => {
  const matches = sampleCount(1000);
  const stats = Array.from({ length: 5 }, () => ({
    games: 0, steps: 0, longest: 0, raises: 0, toZhai: 0, toFei: 0,
  }));
  for (let seed = 0; seed < matches; seed++) {
    const seats = 2 + seed % 5;
    const group = stats[seats - 2];
    const rng = createRng(seed);
    const playerIds = Array.from({ length: seats }, (_, i) => String(i));
    let state = createLiarsDiceGame({ playerIds }, rng);
    let steps = 0;
    while (state.status === 'playing') {
      const id = state.currentPlayerId;
      const personality = Number(id) % 2 === 0 ? { bluff: 0.9, caution: 0.1 } : { bluff: 0.1, caution: 0.9 };
      const action = decideLiarsDiceAction(state, id, personality, rng);
      if (state.lastBid && action.type === 'bid') {
        group.raises++;
        if (action.bid.zhai !== state.lastBid.bid.zhai) {
          if (action.bid.zhai) group.toZhai++;
          else group.toFei++;
        }
      }
      const next = applyLiarsDiceAction(state, id, action);
      if (!next.ok || ++steps > 100) throw new Error('Invalid match at seed ' + seed);
      state = next.state;
    }
    group.games++;
    group.steps += steps;
    group.longest = Math.max(group.longest, steps);
  }
  if (!fullStats) return;
  console.info('Dice house rules by seat count (2..6)', stats);
  for (const [index, min, max] of [[0, 4, 8], [4, 6, 14]]) {
    const mean = stats[index].steps / stats[index].games;
    expect(mean).toBeGreaterThanOrEqual(min);
    expect(mean).toBeLessThanOrEqual(max);
  }
  expect(stats.some(group => group.toZhai > 0)).toBe(true);
  expect(stats.some(group => group.toFei > 0)).toBe(true);
});
