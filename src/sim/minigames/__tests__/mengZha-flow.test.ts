import { expect, it } from 'vitest';
import {
  applyMengZhaAction as act, createDeck, createMengZhaGame, createRng, legalMengZhaActions as legal,
  MengZhaError as ErrorCode, simpleBankerPolicy, type Card, type MengZhaAction, type MengZhaState,
} from '../index';

function game(count: number, maxRounds = 20) {
  const players = Array.from({ length: count }, (_, i) => ({ id: String(i) }));
  return createMengZhaGame({ players, bankerId: '0', minBet: 2, maxBet: 4, maxRounds }, createRng(31));
}

function play(s: MengZhaState, action: MengZhaAction) {
  const before = JSON.stringify(s);
  const next = act(s, s.currentPlayerId!, action);
  expect(JSON.stringify(s)).toBe(before);
  if (!next.ok) throw new Error(next.error);
  expect(JSON.parse(JSON.stringify(next.state))).toEqual(next.state);
  return next;
}

function advance(s: MengZhaState, phase: MengZhaState['phase']) {
  while (s.phase !== phase) {
    const action = legal(s, s.currentPlayerId!)[0];
    if (!action) throw new Error('Unexpected terminal state');
    s = play(s, action).state;
  }
  return s;
}

function expectError(s: MengZhaState, id: string, action: MengZhaAction, error: ErrorCode) {
  expect(act(s, id, action)).toEqual({ ok: false, error });
}

it('requires at least four seats including the banker', () => {
  expect(() => game(3)).toThrow(RangeError);
});

it('rotates the supplied circle to the banker and passes the same hidden card one seat at a time', () => {
  const ids = ['b', 'c', 'a', 'd'];
  let s = createMengZhaGame({ players: ids.map(id => ({ id })), bankerId: 'c' }, createRng(3));
  expect(s.players.map(p => p.hand.length)).toEqual([3, 2, 2, 2]);
  const card = s.players[0].hand[1];
  for (const [from, to] of [['c', 'a'], ['a', 'd'], ['d', 'b'], ['b', 'c']]) {
    expect(s.currentPlayerId).toBe(from);
    expect(legal(s, to)).toEqual([]);
    expectError(s, to, { type: 'pass', card }, ErrorCode.NotYourTurn);
    const next = play(s, { type: 'pass', card: { ...card } });
    expect(next.events).toEqual([{ type: 'pass', from, to, card, visibleTo: [from, to] }]);
    s = next.state;
    expect(s.players.find(p => p.id === to)!.hand).toContainEqual(card);
    expect(s.players.find(p => p.id === from)!.hand).not.toContainEqual(card);
  }
  expect(s.phase).toBe('bankerDiscard');
  s = play(s, { type: 'discard', card }).state;
  expect(s.players.every(p => p.hand.length === 2)).toBe(true);
  expect(s.players.flatMap(p => p.hand)).not.toContainEqual(card);
  expect(s.currentPlayerId).toBe('a');
});

it('validates the phase, ownership, integer bet bounds and public betting order', () => {
  let s = game(4);
  expectError(s, '0', { type: 'leave' }, ErrorCode.InvalidAction);
  expectError(s, '0', { type: 'pass', card: s.players[1].hand[0] }, ErrorCode.CardNotInHand);
  s = advance(s, 'bankerDiscard');
  expectError(s, '0', { type: 'discard', card: s.players[1].hand[0] }, ErrorCode.CardNotInHand);
  s = advance(s, 'betting');
  for (const amount of [1, 5, 2.5, NaN]) expectError(s, '1', { type: 'bet', amount }, ErrorCode.InvalidBet);
  for (const [id, amount] of [['1', 2], ['2', 4], ['3', 3]] as const) {
    expect(s.currentPlayerId).toBe(id);
    expect(legal(s, id)).toEqual([2, 3, 4].map(amount => ({ type: 'bet', amount })));
    const next = play(s, { type: 'bet', amount });
    expect(next.events).toEqual([{ type: 'bet', playerId: id, amount }]);
    s = next.state;
  }
  expect(s.phase).toBe('bankerChoose');
  expect(s.players.map(p => p.bet)).toEqual([null, 2, 4, 3]);
});

it.each([[4, 2], [6, 2], [10, 4]])('enumerates all legal open sets for %i seats (minimum %i)', (count, min) => {
  const s = advance(game(count), 'bankerChoose');
  const ids = s.players.slice(1).map(p => p.id);
  const actions = legal(s, '0');
  const actual = new Set(actions.map(a => a.type === 'open' && a.playerIds.join(',')));
  let total = 0;
  for (let mask = 0; mask < 2 ** ids.length; mask++) {
    const subset = ids.filter((_, i) => (mask & 2 ** i) !== 0);
    expect(actual.has(subset.join(','))).toBe(subset.length >= min);
    if (subset.length >= min) total++;
  }
  expect(actions).toHaveLength(total);
  expectError(s, '0', { type: 'open', playerIds: ids.slice(0, min - 1) }, ErrorCode.TooFewTargets);
  for (const extra of ['0', 'absent', ids[0]]) {
    expectError(s, '0', { type: 'open', playerIds: [...ids, extra] }, ErrorCode.InvalidTarget);
  }
  expect(play(s, { type: 'open', playerIds: [...ids].reverse() }).state.history[0].opened).toHaveLength(count - 1);
});

// The four hands make a banker pair, a guest tie, a guest leopard, and an unopened hand.
const hands: Card[][] = [
  [{ rank: 13, suit: 'heart' }, { rank: 5, suit: 'spade' }],
  [{ rank: 13, suit: 'club' }, { rank: 5, suit: 'diamond' }],
  [{ rank: 7, suit: 'heart' }, { rank: 7, suit: 'club' }],
  [{ rank: 3, suit: 'diamond' }, { rank: 4, suit: 'heart' }],
];

function showdown(s: MengZhaState) {
  s = advance(s, 'bankerChoose');
  return { ...s, players: s.players.map((p, i) => ({ ...p, hand: hands[i], bet: i === 0 ? null : i + 1 })) };
}

it('records each duel, charges ties to the guest, and redeals around retained cards', () => {
  const open: MengZhaAction = { type: 'open', playerIds: ['2', '1'] };
  let s = play(showdown(game(4)), open).state;
  expect(s.drinks).toEqual({ 0: 3, 1: 2, 2: 0, 3: 0 });
  expect(s.history).toEqual([{ round: 1, opened: [
    { playerId: '1', winnerId: '0', drinkerId: '1', cups: 2 },
    { playerId: '2', winnerId: '2', drinkerId: '0', cups: 3 },
  ] }]);
  // A shuffle picking i at every step leaves the eligible deck in its original order.
  const retained = s.players[3].hand;
  const deck = createDeck().filter(c => !retained.some(r => r.rank === c.rank && r.suit === c.suit));
  const next = act(s, '0', { type: 'nextRound' }, () => 0.999999);
  if (!next.ok) throw new Error(next.error);
  s = next.state;
  expect(s.players.map(p => p.hand)).toEqual([deck.slice(0, 3), deck.slice(3, 5), deck.slice(5, 7), retained]);
  expect(s.players.every(p => p.bet === null)).toBe(true);
  for (const id of ['0', '1', '2']) s = play(s, legal(s, id)[0]).state;
  expect(s.currentPlayerId).toBe('3');
  expect(s.players[3].hand).toHaveLength(3);
  s = play(s, { type: 'pass', card: retained[0] }).state;
  expect(s.players[3].hand).not.toContainEqual(retained[0]);
  s = play(showdown(s), open).state;
  expect(s.phase).toBe('roundResult');
  expect(s.drinks).toEqual({ 0: 6, 1: 4, 2: 0, 3: 0 });
  expect(s.history.map(r => r.round)).toEqual([1, 2]);
});

it.each([['1', 'bankerWonAll'], ['2', 'bankerLostAll']])('allows a first sweep but ends on the second (%s)', (id, reason) => {
  const open: MengZhaAction = { type: 'open', playerIds: [id, '3'] };
  const sweep = (s: MengZhaState) => {
    const ready = showdown(s);
    const hand: Card[] = id === '1' ? [{ rank: 12, suit: 'heart' }, { rank: 4, suit: 'club' }]
      : [{ rank: 8, suit: 'club' }, { rank: 8, suit: 'diamond' }];
    return { ...ready, players: ready.players.map(p => p.id === '3' ? { ...p, hand } : p) };
  };
  const first = play(sweep(game(4)), open).state;
  expect(first.phase).toBe('roundResult');
  const second = play(first, { type: 'nextRound' }).state;
  expect(play(first, { type: 'nextRound' }).state).toEqual(second);
  const final = play(sweep(second), open);
  expect(final.state).toMatchObject({ phase: 'finished', currentPlayerId: null, reason, round: 2 });
  expect(final.events.map(e => e.type)).toEqual(['roundResult', 'finished']);
});

it('honors the round cap and a voluntary leave immediately after settlement', () => {
  const open: MengZhaAction = { type: 'open', playerIds: ['1', '2'] };
  const first = play(showdown(game(4)), open).state;
  const left = play(first, { type: 'leave' }).state;
  expect(left).toMatchObject({ phase: 'finished', reason: 'leave', history: first.history, drinks: first.drinks });
  expect(legal(left, '0')).toEqual([]);
  expectError(left, '0', { type: 'nextRound' }, ErrorCode.Finished);
  expect(play(showdown(game(4, 1)), open).state).toMatchObject({ phase: 'finished', reason: 'maxRounds' });
});

it('uses lowest public bets, breaking ties in seat order, for the simulation banker', () => {
  const s = advance(game(6), 'bankerChoose');
  const bets = [null, 3, 4, 2, 2, 2];
  expect(simpleBankerPolicy({ ...s, players: s.players.map((p, i) => ({ ...p, bet: bets[i] })) }))
    .toEqual({ type: 'open', playerIds: ['3', '4'] });
});
