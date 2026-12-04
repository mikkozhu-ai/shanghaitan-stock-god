import { describe, expect, it } from 'vitest';
import {
  applyLiarsDiceAction as act, createLiarsDiceGame, createRng, decideLiarsDiceAction,
  estimateBidProbability, legalLiarsDiceActions as legal, LiarsDiceError as ErrorCode,
  type LiarsDiceAction, type LiarsDiceState,
} from '../index';

const game = () => createLiarsDiceGame({ playerIds: ['a', 'b', 'c'], firstPlayerId: 'c' }, createRng(7));
const bid = (count: number, face = 2, zhai = false): LiarsDiceAction => ({
  type: 'bid', bid: { count, face, zhai },
});
const challenge = { type: 'challenge' } as const;
function play(state: LiarsDiceState, playerId: string, action: LiarsDiceAction) {
  const result = act(state, playerId, action);
  if (!result.ok) throw new Error(result.error);
  return result;
}

describe('liars dice turns', () => {
  it('keeps a scatter at a three-seat table and reveals zero even on a wild bid', () => {
    const dice = [1, 2, 3, 5, 6, 2, 2, 2, 4, 4, 3, 3, 3, 3, 3];
    let i = 0;
    const state = createLiarsDiceGame({ playerIds: ['a', 'b', 'c'], firstPlayerId: 'a' },
      () => (dice[i++] - 0.5) / 6);
    expect(state.players[0].cup).toEqual([1, 2, 3, 5, 6]);
    const raised = play(state, 'a', bid(4, 2)).state;
    expect(play(raised, 'b', challenge).state).toMatchObject({ winnerId: 'b', loserId: 'a' });
  });
  it('rolls five dice per seat and supports specified and seeded first turns', () => {
    const state = game();
    expect(state.currentPlayerId).toBe('c');
    expect(state.players.map(p => p.cup.length)).toEqual([5, 5, 5]);
    const starts = new Set(Array.from({ length: 20 }, (_, seed) =>
      createLiarsDiceGame({ playerIds: ['a', 'b'] }, createRng(seed)).currentPlayerId));
    expect(starts).toEqual(new Set(['a', 'b']));
    expect(() => createLiarsDiceGame({ playerIds: ['a'] }, createRng(1))).toThrow(RangeError);
  });

  it('rejects wrong turns, early challenges, invalid openings and excessive counts', () => {
    const state = game();
    const before = JSON.stringify(state);
    expect(legal(state, 'a')).toEqual([]);
    for (const [player, action, error] of [
      ['a', bid(4), ErrorCode.NotYourTurn], ['c', challenge, ErrorCode.NoBid],
      ['c', bid(3), ErrorCode.InvalidOpening], ['c', bid(22), ErrorCode.OverLimit],
      ['c', bid(4, 7), ErrorCode.InvalidBid],
    ] as const) expect(act(state, player, action)).toEqual({ ok: false, error });
    expect(JSON.stringify(state)).toBe(before);
  });

  it('advances by seat and accepts only raises permitted by the previous bid', () => {
    const state = game();
    const before = JSON.stringify(state);
    const first = play(state, 'c', bid(4, 3));
    expect(JSON.stringify(state)).toBe(before);
    expect(first.events).toEqual([{ type: 'bid', playerId: 'c', bid: { count: 4, face: 3, zhai: false } }]);
    expect(first.state.currentPlayerId).toBe('a');
    expect(act(first.state, 'a', bid(4, 2))).toEqual({ ok: false, error: ErrorCode.NotHigher });
    const second = play(first.state, 'a', bid(4, 2, true)).state;
    expect(second.currentPlayerId).toBe('b');
    expect(act(second, 'b', bid(5, 6))).toEqual({ ok: false, error: ErrorCode.NotHigher });
    const last = play(second, 'b', bid(21, 1, true)).state;
    expect(legal(last, 'c')).toEqual([challenge]);
  });

  it('enumerates and applies repeated switches and canonicalizes calls of one', () => {
    let state = game();
    for (const [player, count, face, zhai] of [
      ['c', 4, 1, false], ['a', 6, 2, false], ['b', 5, 3, true], ['c', 7, 2, false],
    ] as const) {
      const actions = legal(state, player);
      expect(actions).not.toContainEqual(bid(count, 1, false));
      expect(actions).toContainEqual(bid(count, face, zhai || face === 1));
      const next = play(state, player, bid(count, face, zhai));
      expect(next.state.lastBid?.bid.zhai).toBe(zhai || face === 1);
      expect(next.events[0]).toMatchObject({ type: 'bid', bid: next.state.lastBid?.bid });
      state = next.state;
    }
  });

  it.each([[2, 'a', 'b'], [6, 'b', 'a']])('reveals every cup and settles face %i', (face, winnerId, loserId) => {
    const state = game();
    const fixed = { ...state, players: state.players.map(p => ({ ...p, cup: [2, 2, 2, 2, 2] })) };
    const first = play(fixed, 'c', bid(4)).state;
    const second = play(first, 'a', bid(5, Number(face))).state;
    const end = play(second, 'b', challenge);
    expect(end.state).toMatchObject({ status: 'finished', winnerId, loserId, currentPlayerId: null });
    expect(end.events).toEqual([
      { type: 'challenge', playerId: 'b', bidderId: 'a' }, { type: 'reveal', players: fixed.players },
      { type: 'finished', winnerId, loserId },
    ]);
    expect(legal(end.state, 'b')).toEqual([]);
    expect(act(end.state, 'b', challenge)).toEqual({ ok: false, error: ErrorCode.Finished });
  });
});

describe('dice estimates and private information', () => {
  it('offers a two-zhai opening to the AI and accepts its choice', () => {
    const state = createLiarsDiceGame({ playerIds: ['a', 'b'], firstPlayerId: 'a' }, () => 0.55);
    const opening = bid(2, 4, true);
    const actions = legal(state, 'a');
    expect(actions).toContainEqual(opening);
    expect(actions).not.toContainEqual(bid(2, 4));
    const choice = decideLiarsDiceAction(state, 'a', { bluff: 0, caution: 1 }, () => 0);
    expect(choice).toEqual(opening);
    expect(play(state, 'a', choice).state.lastBid).toEqual({ playerId: 'a', bid: { count: 2, face: 4, zhai: true } });
  });
  it('combines the known score with the distribution for the table size', () => {
    const cup = [4, 4, 4, 1, 1];
    const prob = (count: number, face: number, zhai: boolean, unknownDice = 5) =>
      estimateBidProbability(cup, unknownDice, { count, face, zhai });
    const kept = 6 ** 5 - 6 * 120;
    expect(prob(6, 4, false, 0)).toBe(1);
    expect(prob(4, 4, true, 0)).toBe(0);
    expect(prob(14, 4, false)).toBe(0);
    expect(prob(13, 4, false)).toBeCloseTo(2 / kept, 12);
    expect(prob(9, 1, false)).toBeCloseTo(1 / kept, 12);
    expect(prob(17, 4, true, 10)).toBeCloseTo((1 / 6 ** 5) ** 2, 14);
  });

  it('uses wild ones on opening and cuts the count to switch to a supported zhai', () => {
    const initial = createLiarsDiceGame({ playerIds: ['a', 'b'], firstPlayerId: 'a' }, createRng(7));
    const state = { ...initial, players: [
      { playerId: 'a', cup: [1, 1, 2, 3, 4] }, { playerId: 'b', cup: [4, 4, 4, 2, 3] },
    ] };
    const personality = { bluff: 0, caution: 0 };
    expect(decideLiarsDiceAction(state, 'a', personality, createRng(5))).toMatchObject({
      type: 'bid', bid: { count: 3, zhai: false },
    });
    const raised = play(state, 'a', bid(5, 4)).state;
    expect(decideLiarsDiceAction(raised, 'b', personality, createRng(1))).toEqual(bid(4, 4, true));
  });

  it('gives the same decision when opponents hold different dice', () => {
    const state = play(game(), 'c', bid(4, 2)).state;
    const changed = { ...state, players: state.players.map(p =>
      p.playerId === 'a' ? p : { ...p, cup: [6, 6, 6, 6, 6] }) };
    for (let seed = 0; seed < 12; seed++) {
      const personality = { bluff: 0.7, caution: 0.4 };
      expect(decideLiarsDiceAction(state, 'a', personality, createRng(seed))).toEqual(
        decideLiarsDiceAction(changed, 'a', personality, createRng(seed)));
    }
  });
});
