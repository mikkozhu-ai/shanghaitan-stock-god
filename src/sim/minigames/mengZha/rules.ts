import { createDeck, type Card } from '../cards';
import { compareHands, evaluateHand, HandType, type EvaluatedHand } from '../zhaJinHua/rules';

export enum MengZhaHandType {
  Pair = HandType.Pair,
  Straight = HandType.Straight,
  Flush = HandType.Flush,
  StraightFlush = HandType.StraightFlush,
  Leopard = HandType.ThreeOfAKind,
}

type TwoCards = readonly [Card, Card];

export interface MengZhaHand {
  type: MengZhaHandType;
  best: Card[];
  scores: number[];
}

const dreamTypes = {
  [HandType.Pair]: MengZhaHandType.Pair,
  [HandType.Straight]: MengZhaHandType.Straight,
  [HandType.Flush]: MengZhaHandType.Flush,
  [HandType.StraightFlush]: MengZhaHandType.StraightFlush,
  [HandType.ThreeOfAKind]: MengZhaHandType.Leopard,
};
const comparison = { special235: false };
const deck = createDeck();
const suitOffset = { spade: 0, heart: 13, club: 26, diamond: 39 };
const cardIndex = (card: Card) => suitOffset[card.suit] + card.rank - 2;
const evaluations = new Map<number, MengZhaHand>();

function pairKey([a, b]: TwoCards): number {
  const first = cardIndex(a), second = cardIndex(b);
  return Math.min(first, second) * 52 + Math.max(first, second);
}

function cachedHand(cards: TwoCards): MengZhaHand {
  const key = pairKey(cards);
  const cached = evaluations.get(key);
  if (cached) return cached;
  let strongest: EvaluatedHand | undefined;
  let completion: Card | undefined;
  for (const third of deck) {
    if (cards.some(card => card.rank === third.rank && card.suit === third.suit)) continue;
    const candidate = evaluateHand([...cards, third]);
    if (!strongest || compareHands(candidate, strongest, comparison) > 0) {
      strongest = candidate;
      completion = third;
    }
  }
  // Matching either held rank always produces at least a pair.
  if (!strongest || !completion || strongest.type === HandType.HighCard) {
    throw new Error('Expected a completion worth at least a pair');
  }
  const result = {
    type: dreamTypes[strongest.type],
    best: [deck[cardIndex(cards[0])], deck[cardIndex(cards[1])], completion],
    scores: strongest.scores,
  };
  evaluations.set(key, result);
  return result;
}

export function evaluateMengZha(cards: TwoCards): MengZhaHand {
  const { type, best, scores } = cachedHand(cards);
  return { type, best: [...cards, { ...best[2] }], scores: [...scores] };
}

type Hand = TwoCards | MengZhaHand;

export function compareMengZha(a: Hand, b: Hand): 1 | -1 | 0 {
  const first = 'best' in a ? a : cachedHand(a);
  const second = 'best' in b ? b : cachedHand(b);
  if (first.type !== second.type) return first.type > second.type ? 1 : -1;
  for (let i = 0; i < first.scores.length; i++) {
    if (first.scores[i] !== second.scores[i]) return first.scores[i] > second.scores[i] ? 1 : -1;
  }
  return 0;
}

function buildPercentiles(afterSelection: boolean): Map<number, number> {
  const pairs: TwoCards[] = [];
  const weights = new Map<number, number>();
  let total = 0;
  for (let i = 0; i < deck.length; i++) {
    for (let j = i + 1; j < deck.length; j++) {
      pairs.push([deck[i], deck[j]]);
      if (!afterSelection) continue;
      for (let k = j + 1; k < deck.length; k++) {
        const { keep } = bestTwoOfThree([deck[i], deck[j], deck[k]]);
        const key = pairKey(keep);
        weights.set(key, (weights.get(key) ?? 0) + 1);
        total++;
      }
    }
  }
  if (!afterSelection) total = pairs.length;
  pairs.sort(compareMengZha);
  const result = new Map<number, number>();
  let lower = 0;
  for (let start = 0; start < pairs.length;) {
    let end = start, tied = 0;
    do {
      tied += afterSelection ? weights.get(pairKey(pairs[end])) ?? 0 : 1;
      end++;
    } while (end < pairs.length && compareMengZha(pairs[start], pairs[end]) === 0);
    // All physical pairs of equal strength share the midrank of their observations.
    const percentile = Math.min(1, (lower + Math.max(0, tied - 1) / 2) / (total - 1));
    for (let i = start; i < end; i++) result.set(pairKey(pairs[i]), percentile);
    lower += tied;
    start = end;
  }
  return result;
}

let rawRanks: Map<number, number> | undefined;
let tableRanks: Map<number, number> | undefined;

export function handPercentile(cards: TwoCards): number {
  rawRanks ??= buildPercentiles(false);
  return rawRanks.get(pairKey(cards))!;
}

export function tablePercentile(cards: TwoCards): number {
  tableRanks ??= buildPercentiles(true);
  return tableRanks.get(pairKey(cards))!;
}

export function resolveVsBanker(player: Hand, banker: Hand): 'banker' | 'player' {
  return compareMengZha(player, banker) > 0 ? 'player' : 'banker';
}

export function bestTwoOfThree([a, b, c]: readonly [Card, Card, Card]): { keep: [Card, Card]; drop: Card } {
  const ab = cachedHand([a, b]), ac = cachedHand([a, c]), bc = cachedHand([b, c]);
  if (compareMengZha(ac, ab) > 0) {
    if (compareMengZha(bc, ac) > 0) return { keep: [b, c], drop: a };
    return { keep: [a, c], drop: b };
  }
  if (compareMengZha(bc, ab) > 0) return { keep: [b, c], drop: a };
  return { keep: [a, b], drop: c };
}
