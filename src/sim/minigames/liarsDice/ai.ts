import type { AiPersonality } from '../index';
import { randInt, type Rng } from '../rng';
import { legalActions, type LiarsDiceAction, type LiarsDiceState } from './game';
import { estimateBidProbability } from './probability';
import { DICE_PER_CUP } from './rules';

export { cupDistribution, estimateBidProbability } from './probability';

export function decideLiarsDiceAction(
  state: LiarsDiceState, playerId: string, personality: AiPersonality, rng: Rng,
): LiarsDiceAction {
  const actions = legalActions(state, playerId);
  if (!actions.length) throw new RangeError('Expected an active turn');
  const cup = state.players.find(player => player.playerId === playerId)!.cup;
  const unknownDice = (state.players.length - 1) * DICE_PER_CUP;
  if (state.lastBid) {
    const probability = estimateBidProbability(cup, unknownDice, state.lastBid.bid);
    if (probability < 0.15 + 0.30 * personality.caution || actions.length === 1) return { type: 'challenge' };
  }

  // Within one face and mode, raising the count can only lower the probability.
  // Score the cheapest legal bid for each pair before comparing across modes.
  const seen = new Set<number>();
  const candidates = [];
  for (const action of actions) {
    if (action.type !== 'bid') continue;
    const key = action.bid.face + (action.bid.zhai ? 6 : 0);
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push({ action, probability: estimateBidProbability(cup, unknownDice, action.bid) });
  }
  const best = Math.max(...candidates.map(candidate => candidate.probability));
  const bluffing = rng() < personality.bluff * 0.4;
  const choices = candidates.filter(candidate => candidate.probability >= best * (bluffing ? 0.55 : 1));
  return choices[randInt(rng, 0, choices.length - 1)].action;
}
