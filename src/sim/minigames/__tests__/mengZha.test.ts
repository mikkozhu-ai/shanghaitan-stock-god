import { describe, expect, it } from 'vitest';
import {
  bestTwoOfThree, compareMengZha, evaluateMengZha, MengZhaHandType as Type, resolveVsBanker,
  type Card, type Rank, type Suit,
} from '../index';

const suited = (suit: Suit) => (rank: Rank): Card => ({ suit, rank });
const h = suited('heart');
const s = suited('spade');
const d = suited('diamond');
const c = suited('club');
type Two = [Card, Card];

describe('两张牌取最强补牌', () => {
  const cases: [string, Two, Type, number[], Rank][] = [
    ['7♠7♥ 补成豹子', [s(7), h(7)], Type.Leopard, [7], 7],
    ['5♥7♥ 补中张', [h(5), h(7)], Type.StraightFlush, [7], 6],
    ['5♥6♥ 向上补 7', [h(5), h(6)], Type.StraightFlush, [7], 7],
    ['6♥7♥ 向上补 8', [h(6), h(7)], Type.StraightFlush, [8], 8],
    ['K♥A♥ 补 Q', [h(13), h(14)], Type.StraightFlush, [14], 12],
    ['Q♥A♥ 补 K', [h(12), h(14)], Type.StraightFlush, [14], 13],
    ['A♥2♥ 补 3', [h(14), h(2)], Type.StraightFlush, [3], 3],
    ['A♥3♥ 补 2', [h(14), h(3)], Type.StraightFlush, [3], 2],
    ['6♥7♠ 向上补 8', [h(6), s(7)], Type.Straight, [8], 8],
    ['5♥6♠ 向上补 7', [h(5), s(6)], Type.Straight, [7], 7],
    ['5♥7♠ 补中张', [h(5), s(7)], Type.Straight, [7], 6],
    ['K♥A♠ 补 Q', [h(13), s(14)], Type.Straight, [14], 12],
    ['Q♥A♠ 补 K', [h(12), s(14)], Type.Straight, [14], 13],
    ['A♠2♦ 补 3', [s(14), d(2)], Type.Straight, [3], 3],
    ['A♠3♦ 补 2', [s(14), d(3)], Type.Straight, [3], 2],
    ['K♥2♠ 不能用 A 跨端连顺', [h(13), s(2)], Type.Pair, [13, 2], 13],
    ['4♥8♥ 补 A 得金花', [h(4), h(8)], Type.Flush, [14, 8, 4], 14],
    ['A♥5♥ 已有 A，补 K', [h(14), h(5)], Type.Flush, [14, 13, 5], 13],
    ['K♠5♥ 补较大的 K', [s(13), h(5)], Type.Pair, [13, 5], 13],
    ['5♠8♥ 点差三，只能成对子', [s(5), h(8)], Type.Pair, [8, 5], 8],
  ];

  it.each(cases)('%s', (_, cards, type, scores, thirdRank) => {
    const result = evaluateMengZha(cards);
    expect(result.type).toBe(type);
    expect(result.scores).toEqual(scores);
    expect(result.best).toHaveLength(3);
    expect(result.best.slice(0, 2)).toEqual(cards);
    const third = result.best[2];
    expect(third.rank).toBe(thirdRank);
    expect(cards).not.toContainEqual(third);
    if (type === Type.Flush || type === Type.StraightFlush) expect(third.suit).toBe(cards[0].suit);
  });
});

describe('两手比大小', () => {
  const wins: [string, Two, Two][] = [
    ['最小豹子胜最大同花顺', [s(2), h(2)], [h(13), h(14)]],
    ['最小同花顺胜金花', [h(14), h(2)], [s(14), s(9)]],
    ['4♥8♥ 金花胜 6♥7♠ 顺子', [h(4), h(8)], [h(6), s(7)]],
    ['最小顺子胜 A 对', [s(14), d(2)], [h(14), s(9)]],
    ['豹子比点数', [d(8), s(8)], [h(7), c(7)]],
    ['6♥7♥ 同花顺胜 5♥6♥', [h(6), h(7)], [h(5), h(6)]],
    ['6♥7♠ 顺子胜 5♥6♠', [h(6), s(7)], [h(5), s(6)]],
    ['同花顺 2-3-4 胜 A-2-3', [h(2), h(3)], [s(14), s(3)]],
    ['顺子 2-3-4 胜 A-2-3', [h(2), s(3)], [d(14), s(3)]],
    ['A-9-3 金花胜 A-8-4', [s(3), s(9)], [h(4), h(8)]],
    ['金花前两张相同，比第三张', [s(5), s(9)], [h(3), h(9)]],
    ['同为 K 对，比单张 5 和 4', [s(13), h(5)], [d(13), c(4)]],
    ['K 对胜 Q 对，Q♠8♥ 异色点差四', [s(13), h(5)], [s(12), h(8)]],
    ['异色 2、5 即使可补 235 也输给豹子', [h(7), c(7)], [s(2), d(5)]],
  ];
  it.each(wins)('%s', (_, winner, loser) => {
    expect(compareMengZha(winner, loser)).toBe(1);
    expect(compareMengZha(loser, winner)).toBe(-1);
  });

  it('不同手牌补成同点数的同花顺时平局', () => {
    expect(compareMengZha([h(13), h(14)], [s(12), s(14)])).toBe(0);
  });
});

describe('闲家对庄家', () => {
  it('同分归庄', () => {
    expect(resolveVsBanker([s(13), h(5)], [d(13), c(5)])).toBe('banker');
  });
  it('闲家严格胜出', () => {
    expect(resolveVsBanker([s(7), h(7)], [d(13), c(5)])).toBe('player');
  });
  it('庄家严格胜出', () => {
    expect(resolveVsBanker([d(13), c(5)], [s(7), h(7)])).toBe('banker');
  });
});

describe('三张留二', () => {
  it('留两张 7 补豹子', () => {
    expect(bestTwoOfThree([s(7), h(7), d(2)])).toEqual({ keep: [s(7), h(7)], drop: d(2) });
  });
  it('留 5♥6♥ 补同花顺', () => {
    expect(bestTwoOfThree([h(5), h(6), s(13)])).toEqual({ keep: [h(5), h(6)], drop: s(13) });
  });
  it('A♠、K♦、2♣ 留 A 和 K', () => {
    // A-K 补 Q 得最大顺子，A-2 仅得最小顺子，K-2 仅得 K 对。
    expect(bestTwoOfThree([s(14), d(13), c(2)])).toEqual({ keep: [s(14), d(13)], drop: c(2) });
  });
  it('最强组合可以是后两张或首尾两张', () => {
    expect(bestTwoOfThree([s(9), h(5), h(6)])).toEqual({ keep: [h(5), h(6)], drop: s(9) });
    expect(bestTwoOfThree([h(5), s(9), h(6)])).toEqual({ keep: [h(5), h(6)], drop: s(9) });
  });
  it('三组同分时留首组，弃掉的牌也能作为脑补牌', () => {
    const { keep, drop } = bestTwoOfThree([h(12), h(13), h(14)]);
    expect(keep).toEqual([h(12), h(13)]);
    expect(drop).toEqual(h(14));
    expect(evaluateMengZha(keep).best[2]).toEqual(drop);
  });
});
