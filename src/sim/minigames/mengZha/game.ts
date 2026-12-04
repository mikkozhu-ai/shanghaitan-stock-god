import { createDeck, type Card } from '../cards';
import { createRng, randInt, shuffle, type Rng } from '../rng';
import { resolveVsBanker } from './rules';

export interface MengZhaConfig {
  players: readonly { id: string }[];
  bankerId: string;
  minBet?: number;
  maxBet?: number;
  maxRounds?: number;
  minOpen?: number;
}

interface Seat {
  readonly id: string;
  readonly hand: readonly Card[];
  readonly bet: number | null;
}

interface Duel {
  readonly playerId: string;
  readonly winnerId: string;
  readonly drinkerId: string;
  readonly cups: number;
}

interface RoundResult {
  readonly round: number;
  readonly opened: readonly Duel[];
}

type FinishReason = 'bankerWonAll' | 'bankerLostAll' | 'maxRounds' | 'leave';
type Phase = 'passing' | 'bankerDiscard' | 'betting' | 'bankerChoose' | 'roundResult';

export type MengZhaState = {
  readonly players: readonly Seat[]; // Banker first, then seats in passing order.
  readonly bankerId: string;
  readonly round: number;
  readonly minBet: number;
  readonly maxBet: number;
  readonly maxRounds: number;
  readonly minOpen?: number;
  readonly nextDealSeed: number;
  readonly drinks: Readonly<Record<string, number>>;
  readonly history: readonly RoundResult[];
} & (
  | { readonly phase: Phase; readonly currentPlayerId: string }
  | { readonly phase: 'finished'; readonly currentPlayerId: null; readonly reason: FinishReason }
);

export type MengZhaAction =
  | { type: 'pass' | 'discard'; card: Card }
  | { type: 'bet'; amount: number }
  | { type: 'open'; playerIds: readonly string[] }
  | { type: 'nextRound' | 'leave' };

export type MengZhaEvent =
  | { type: 'pass'; from: string; to: string; card: Card; visibleTo: readonly [string, string] }
  | { type: 'discard'; playerId: string; card: Card; visibleTo: readonly [string] }
  | { type: 'bet'; playerId: string; amount: number }
  | { type: 'roundResult'; result: RoundResult }
  | { type: 'round'; round: number }
  | { type: 'finished'; reason: FinishReason };

export enum MengZhaError {
  Finished = 'finished',
  NotYourTurn = 'not_your_turn',
  InvalidAction = 'invalid_action',
  CardNotInHand = 'card_not_in_hand',
  InvalidBet = 'invalid_bet',
  TooFewTargets = 'too_few_targets',
  InvalidTarget = 'invalid_target',
}

type Result = { ok: true; state: MengZhaState; events: MengZhaEvent[] }
  | { ok: false; error: MengZhaError };

function deal(players: readonly Seat[], fresh: ReadonlySet<string>, rng: Rng): Seat[] {
  const cardKey = (card: Card) => card.suit + card.rank;
  const reserved = new Set(players.filter(p => !fresh.has(p.id)).flatMap(p => p.hand.map(cardKey)));
  const deck = shuffle(rng, createDeck().filter(card => !reserved.has(cardKey(card))));
  let offset = 0;
  return players.map(({ id, hand }, i) => {
    if (fresh.has(id)) {
      const count = i === 0 ? 3 : 2;
      hand = deck.slice(offset, offset + count);
      offset += count;
    }
    return { id, hand, bet: null };
  });
}

export function createMengZhaGame(config: MengZhaConfig, rng: Rng): MengZhaState {
  const { players, bankerId, minBet = 1, maxBet = 5, maxRounds = 20, minOpen } = config;
  const ids = new Set(players.map(p => p.id));
  if (players.length < 4 || players.length > 10 || ids.size !== players.length || !ids.has(bankerId)) {
    throw new RangeError('Expected four to ten distinct seats including the banker');
  }
  if (!Number.isSafeInteger(minBet) || !Number.isSafeInteger(maxBet) || minBet < 1 ||
      maxBet < minBet || !Number.isSafeInteger(maxRounds) || maxRounds < 1) {
    throw new RangeError('Invalid bets or round limit');
  }
  if (minOpen !== undefined && (!Number.isSafeInteger(minOpen) || minOpen < 1 || minOpen >= players.length)) {
    throw new RangeError('Invalid minOpen count');
  }
  const first = players.findIndex(p => p.id === bankerId);
  const seats = [...players.slice(first), ...players.slice(0, first)]
    .map(({ id }) => ({ id, hand: [], bet: null }));
  return {
    players: deal(seats, ids, rng), bankerId, minBet, maxBet, maxRounds, minOpen, round: 1,
    phase: 'passing', currentPlayerId: bankerId, history: [],
    drinks: Object.fromEntries(seats.map(p => [p.id, 0])), nextDealSeed: randInt(rng, 0, 0xffffffff),
  };
}

export function minimumOpenCount(state: MengZhaState): number {
  return state.minOpen ?? Math.ceil(state.players.length / 3);
}

export function legalActions(state: MengZhaState, playerId: string): MengZhaAction[] {
  if (state.phase === 'finished' || playerId !== state.currentPlayerId) return [];
  switch (state.phase) {
    case 'passing':
    case 'bankerDiscard': {
      const type = state.phase === 'passing' ? 'pass' : 'discard';
      return state.players.find(p => p.id === playerId)!.hand.map(card => ({ type, card }));
    }
    case 'betting':
      return Array.from({ length: state.maxBet - state.minBet + 1 },
        (_, i) => ({ type: 'bet', amount: state.minBet + i }));
    case 'bankerChoose': {
      const ids = state.players.slice(1).map(p => p.id);
      const minimum = minimumOpenCount(state);
      const actions: MengZhaAction[] = [];
      for (let mask = 1; mask < 1 << ids.length; mask++) {
        const playerIds = ids.filter((_, i) => (mask & (1 << i)) !== 0);
        if (playerIds.length >= minimum) actions.push({ type: 'open', playerIds });
      }
      return actions;
    }
    case 'roundResult': return [{ type: 'nextRound' }, { type: 'leave' }];
  }
}

function finish(state: MengZhaState, reason: FinishReason, events: MengZhaEvent[] = []): Result {
  return {
    ok: true, state: { ...state, phase: 'finished', currentPlayerId: null, reason },
    events: [...events, { type: 'finished', reason }],
  };
}

function settle(state: MengZhaState, targets: readonly string[]): Result {
  const guests = state.players.slice(1);
  const ids = new Set(targets);
  const chosen = guests.filter(p => ids.has(p.id));
  if (chosen.length !== targets.length) return { ok: false, error: MengZhaError.InvalidTarget };
  if (chosen.length < minimumOpenCount(state)) return { ok: false, error: MengZhaError.TooFewTargets };
  const banker = state.players[0];
  const drinks = { ...state.drinks };
  const opened = chosen.map(guest => {
    const guestWins = resolveVsBanker([guest.hand[0], guest.hand[1]], [banker.hand[0], banker.hand[1]]) === 'player';
    const winnerId = guestWins ? guest.id : banker.id;
    const drinkerId = guestWins ? banker.id : guest.id;
    const cups = guest.bet!;
    drinks[drinkerId] += cups;
    return { playerId: guest.id, winnerId, drinkerId, cups };
  });
  const result = { round: state.round, opened };
  const settled = { ...state, phase: 'roundResult' as const, currentPlayerId: banker.id,
    drinks, history: [...state.history, result] };
  const events: MengZhaEvent[] = [{ type: 'roundResult', result }];
  if (state.round > 1) {
    if (opened.every(d => d.winnerId === banker.id)) return finish(settled, 'bankerWonAll', events);
    if (opened.every(d => d.drinkerId === banker.id)) return finish(settled, 'bankerLostAll', events);
  }
  if (state.round >= state.maxRounds) return finish(settled, 'maxRounds', events);
  return { ok: true, state: settled, events };
}

export function applyAction(state: MengZhaState, playerId: string, action: MengZhaAction, rng?: Rng): Result {
  if (state.phase === 'finished') return { ok: false, error: MengZhaError.Finished };
  if (playerId !== state.currentPlayerId) return { ok: false, error: MengZhaError.NotYourTurn };
  const wrongPhase = { ok: false, error: MengZhaError.InvalidAction } as const;
  const index = state.players.findIndex(p => p.id === playerId);
  const actor = state.players[index];
  switch (action.type) {
    case 'pass':
    case 'discard': {
      if (state.phase !== (action.type === 'pass' ? 'passing' : 'bankerDiscard')) return wrongPhase;
      const at = actor.hand.findIndex(c => c.rank === action.card?.rank && c.suit === action.card.suit);
      if (at < 0) return { ok: false, error: MengZhaError.CardNotInHand };
      const card = actor.hand[at];
      const players = [...state.players];
      players[index] = { ...actor, hand: actor.hand.filter((_, i) => i !== at) };
      if (action.type === 'discard') {
        return {
          ok: true, state: { ...state, players, phase: 'betting', currentPlayerId: players[1].id },
          events: [{ type: 'discard', playerId, card, visibleTo: [playerId] }],
        };
      }
      const next = (index + 1) % players.length;
      const recipient = players[next];
      players[next] = { ...recipient, hand: [...recipient.hand, card] };
      return {
        ok: true,
        state: { ...state, players, phase: next === 0 ? 'bankerDiscard' : 'passing', currentPlayerId: recipient.id },
        events: [{ type: 'pass', from: playerId, to: recipient.id, card, visibleTo: [playerId, recipient.id] }],
      };
    }
    case 'bet': {
      if (state.phase !== 'betting') return wrongPhase;
      if (!Number.isSafeInteger(action.amount) || action.amount < state.minBet || action.amount > state.maxBet) {
        return { ok: false, error: MengZhaError.InvalidBet };
      }
      const players = [...state.players];
      players[index] = { ...actor, bet: action.amount };
      const next = (index + 1) % players.length;
      return {
        ok: true, events: [{ type: 'bet', playerId, amount: action.amount }],
        state: { ...state, players, currentPlayerId: players[next].id, phase: next === 0 ? 'bankerChoose' : 'betting' },
      };
    }
    case 'open': return state.phase === 'bankerChoose' ? settle(state, action.playerIds) : wrongPhase;
    case 'leave': return state.phase === 'roundResult' ? finish(state, 'leave') : wrongPhase;
    case 'nextRound': {
      if (state.phase !== 'roundResult') return wrongPhase;
      const fresh = new Set(state.history[state.history.length - 1].opened.map(d => d.playerId));
      fresh.add(state.bankerId);
      const source = rng ?? createRng(state.nextDealSeed);
      const round = state.round + 1;
      return {
        ok: true, events: [{ type: 'round', round }],
        state: { ...state, round, players: deal(state.players, fresh, source), phase: 'passing',
          currentPlayerId: state.bankerId, nextDealSeed: randInt(source, 0, 0xffffffff) },
      };
    }
    default: return wrongPhase;
  }
}
