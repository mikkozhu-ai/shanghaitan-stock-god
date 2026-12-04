import type { Card } from '../cards';

export enum HandType {
  HighCard,
  Pair,
  Straight,
  Flush,
  StraightFlush,
  ThreeOfAKind,
}

export interface EvaluatedHand {
  type: HandType;
  scores: number[];
}

export function evaluateHand(cards: readonly Card[]): EvaluatedHand {
  if (cards.length !== 3) throw new RangeError('Expected three cards');
  const scores = cards.map(card => card.rank).sort((a, b) => b - a);
  const [high, mid, low] = scores;
  if (high === low) return { type: HandType.ThreeOfAKind, scores: [high] };
  const flush = cards.every(card => card.suit === cards[0].suit);
  const aceLow = high === 14 && mid === 3 && low === 2;
  if (aceLow || (high === mid + 1 && mid === low + 1)) {
    return { type: flush ? HandType.StraightFlush : HandType.Straight, scores: [aceLow ? 3 : high] };
  }
  if (flush) return { type: HandType.Flush, scores };
  if (high === mid) return { type: HandType.Pair, scores: [mid, low] };
  if (mid === low) return { type: HandType.Pair, scores: [mid, high] };
  return { type: HandType.HighCard, scores };
}

function isMixed235(hand: EvaluatedHand): boolean {
  const [high, mid, low] = hand.scores;
  return hand.type === HandType.HighCard && high === 5 && mid === 3 && low === 2;
}

type Hand = readonly Card[] | EvaluatedHand;

export function compareHands(a: Hand, b: Hand, opts?: { special235?: boolean }): 1 | -1 | 0 {
  const first = 'scores' in a ? a : evaluateHand(a);
  const second = 'scores' in b ? b : evaluateHand(b);
  if (opts?.special235 !== false) {
    if (isMixed235(first) && second.type === HandType.ThreeOfAKind) return 1;
    if (isMixed235(second) && first.type === HandType.ThreeOfAKind) return -1;
  }
  if (first.type !== second.type) return first.type > second.type ? 1 : -1;
  for (let i = 0; i < first.scores.length; i++) {
    if (first.scores[i] !== second.scores[i]) return first.scores[i] > second.scores[i] ? 1 : -1;
  }
  return 0;
}
