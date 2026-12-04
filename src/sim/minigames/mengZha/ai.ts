import type { Card } from '../cards';
import type { AiPersonality } from '../index';
import type { Rng } from '../rng';
import { minimumOpenCount, type MengZhaAction, type MengZhaState } from './game';
import { bestTwoOfThree, tablePercentile } from './rules';

function weakestDrop(hand: readonly Card[]): Card {
  // bestTwoOfThree tries dropping c, b, a in order and keeps the first tie.
  const [a, b, c] = [...hand].sort((left, right) => right.rank - left.rank);
  return bestTwoOfThree([a, b, c]).drop;
}

export function decideMengZhaAction(
  state: MengZhaState, playerId: string, { bluff, caution }: AiPersonality, rng: Rng,
): MengZhaAction {
  if (state.currentPlayerId !== playerId || playerId === state.bankerId) {
    throw new RangeError('Expected an active guest turn');
  }
  const { hand } = state.players.find(p => p.id === playerId)!;
  if (state.phase === 'passing') return { type: 'pass', card: weakestDrop(hand) };
  if (state.phase !== 'betting') throw new RangeError('Expected a guest bet');
  const strength = tablePercentile([hand[0], hand[1]]);
  let fraction: number;
  if (strength < 0.35) {
    const bluffChance = bluff * (1 - caution) * 0.55;
    if (rng() < bluffChance) fraction = 0.7 + rng() * 0.3;
    else fraction = rng() * 0.34 * (1 - caution * 0.7);
  } else if (strength < 0.70) {
    fraction = strength + (rng() - 0.5) * 0.40 - 0.18 * caution - 0.07 - 0.13 * bluff;
  } else {
    fraction = strength + (rng() - 0.5) * 0.65 - 0.16 * caution - 0.035;
  }
  const range = state.maxBet - state.minBet;
  return { type: 'bet', amount: state.minBet + Math.round(range * Math.max(0, Math.min(1, fraction))) };
}

// Deterministic stand-in for the human banker in simulations.
export function simpleBankerPolicy(state: MengZhaState): MengZhaAction {
  if (state.currentPlayerId !== state.bankerId) throw new RangeError('Expected an active banker turn');
  const { hand } = state.players[0];
  switch (state.phase) {
    case 'passing': return { type: 'pass', card: hand.reduce((a, b) => a.rank <= b.rank ? a : b) };
    case 'bankerDiscard': return { type: 'discard', card: weakestDrop(hand) };
    case 'bankerChoose': {
      const guests = state.players.slice(1);
      const cheapest = [...guests].sort((a, b) => a.bet! - b.bet!).slice(0, minimumOpenCount(state));
      return { type: 'open', playerIds: guests.filter(p => cheapest.includes(p)).map(p => p.id) };
    }
    case 'roundResult': return { type: 'nextRound' };
    default: throw new RangeError('Expected a banker action');
  }
}
