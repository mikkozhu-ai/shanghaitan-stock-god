import { randInt, type Rng } from '../rng';
import { isHigherBid, isValidOpeningBid, MAX_CUP_SCORE, resolveChallenge, rollCup, validBid, type Bid } from './rules';

export interface LiarsDiceConfig {
  playerIds: readonly string[];
  firstPlayerId?: string;
}

interface DiceSeat {
  readonly playerId: string;
  readonly cup: readonly number[];
}

interface DiceTable {
  readonly players: readonly DiceSeat[];
  readonly lastBid: { readonly playerId: string; readonly bid: Readonly<Bid> } | null;
}

export type LiarsDiceState = DiceTable & (
  | { status: 'playing'; currentPlayerId: string }
  | { status: 'finished'; currentPlayerId: null; winnerId: string; loserId: string }
);

export type LiarsDiceAction = { type: 'bid'; bid: Bid } | { type: 'challenge' };
export type LiarsDiceEvent =
  | { type: 'bid'; playerId: string; bid: Bid }
  | { type: 'challenge'; playerId: string; bidderId: string }
  | { type: 'reveal'; players: readonly DiceSeat[] }
  | { type: 'finished'; winnerId: string; loserId: string };

export enum LiarsDiceError {
  Finished = 'finished',
  NotYourTurn = 'not_your_turn',
  NoBid = 'no_bid',
  OverLimit = 'over_limit',
  InvalidBid = 'invalid_bid',
  InvalidOpening = 'invalid_opening',
  NotHigher = 'not_higher',
  InvalidAction = 'invalid_action',
}

export function createLiarsDiceGame(config: LiarsDiceConfig, rng: Rng): LiarsDiceState {
  const { playerIds, firstPlayerId } = config;
  if (playerIds.length < 2 || playerIds.length > 6 || new Set(playerIds).size !== playerIds.length ||
      (firstPlayerId !== undefined && !playerIds.includes(firstPlayerId))) {
    throw new RangeError('Invalid seats or starting player');
  }
  const players = playerIds.map(playerId => ({ playerId, cup: rollCup(rng, playerIds.length) }));
  const currentPlayerId = firstPlayerId ?? playerIds[randInt(rng, 0, players.length - 1)];
  return { status: 'playing', players, currentPlayerId, lastBid: null };
}

function bidError(state: LiarsDiceState, bid: Bid): LiarsDiceError | null {
  if (!bid || !validBid(bid)) return LiarsDiceError.InvalidBid;
  if (bid.count > state.players.length * MAX_CUP_SCORE) return LiarsDiceError.OverLimit;
  if (state.lastBid) return isHigherBid(state.lastBid.bid, bid) ? null : LiarsDiceError.NotHigher;
  return isValidOpeningBid(bid, state.players.length) ? null : LiarsDiceError.InvalidOpening;
}

export function legalActions(state: LiarsDiceState, playerId: string): LiarsDiceAction[] {
  if (state.status === 'finished' || state.currentPlayerId !== playerId) return [];
  const actions: LiarsDiceAction[] = state.lastBid ? [{ type: 'challenge' }] : [];
  for (let count = 1; count <= state.players.length * MAX_CUP_SCORE; count++) {
    for (let face = 1; face <= 6; face++) {
      for (const zhai of [false, true]) {
        if (face === 1 && !zhai) continue;
        const bid = { count, face, zhai };
        if (!bidError(state, bid)) actions.push({ type: 'bid', bid });
      }
    }
  }
  return actions;
}

type Result = { ok: true; state: LiarsDiceState; events: LiarsDiceEvent[] } |
  { ok: false; error: LiarsDiceError };

export function applyAction(state: LiarsDiceState, playerId: string, action: LiarsDiceAction, _rng?: Rng): Result {
  if (state.status === 'finished') return { ok: false, error: LiarsDiceError.Finished };
  if (state.currentPlayerId !== playerId) return { ok: false, error: LiarsDiceError.NotYourTurn };
  if (action.type === 'bid') {
    const error = bidError(state, action.bid);
    if (error) return { ok: false, error };
    const seat = state.players.findIndex(player => player.playerId === playerId);
    const next = state.players[(seat + 1) % state.players.length];
    const lastBid = { playerId, bid: { ...action.bid, zhai: action.bid.face === 1 || action.bid.zhai } };
    return {
      ok: true,
      state: { ...state, currentPlayerId: next.playerId, lastBid },
      events: [{ type: 'bid', ...lastBid }],
    };
  }
  if (action.type !== 'challenge') return { ok: false, error: LiarsDiceError.InvalidAction };
  if (!state.lastBid) return { ok: false, error: LiarsDiceError.NoBid };
  const { playerId: bidderId, bid } = state.lastBid;
  const bidderWon = resolveChallenge(state.players.map(player => player.cup), bid) === 'bidder_wins';
  const winnerId = bidderWon ? bidderId : playerId;
  const loserId = bidderWon ? playerId : bidderId;
  return {
    ok: true,
    state: { ...state, status: 'finished', currentPlayerId: null, winnerId, loserId },
    events: [
      { type: 'challenge', playerId, bidderId }, { type: 'reveal', players: state.players },
      { type: 'finished', winnerId, loserId },
    ],
  };
}
