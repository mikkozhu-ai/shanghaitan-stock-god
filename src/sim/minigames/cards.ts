import { shuffle, type Rng } from './rng';

const suits = ['spade', 'heart', 'club', 'diamond'] as const;
const ranks = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;

export type Suit = typeof suits[number];
export type Rank = typeof ranks[number];
export interface Card {
  suit: Suit;
  rank: Rank;
}

export function createDeck(): Card[] {
  return suits.flatMap(suit => ranks.map(rank => ({ suit, rank })));
}

export function dealHands(rng: Rng, players: number, cardsEach: number): Card[][] {
  const deck = createDeck();
  if (!Number.isSafeInteger(players) || players < 0 ||
      !Number.isSafeInteger(cardsEach) || cardsEach < 0 || players * cardsEach > deck.length) {
    throw new RangeError('Invalid deal size');
  }
  const shuffled = shuffle(rng, deck);
  return Array.from({ length: players }, (_, i) => shuffled.slice(i * cardsEach, (i + 1) * cardsEach));
}
