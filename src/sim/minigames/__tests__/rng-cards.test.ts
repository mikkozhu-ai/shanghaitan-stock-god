import { describe, expect, it } from 'vitest';
import { createDeck, createRng, dealHands, randInt, shuffle, type Card } from '../index';

function sequence(seed: number) {
  return Array.from({ length: 64 }, createRng(seed));
}

function distinct(cards: Card[]): number {
  return new Set(cards.map(card => card.suit + card.rank)).size;
}

describe('seeded randomness', () => {
  it('repeats the sequence for the same seed', () => {
    expect(sequence(42)).toEqual(sequence(42));
  });
  it('varies the sequence across seeds', () => {
    expect(sequence(42)).not.toEqual(sequence(43));
  });
  it('keeps samples in the half-open unit interval', () => {
    expect(sequence(0).every(n => n >= 0 && n < 1)).toBe(true);
  });
  it('includes both integer bounds', () => {
    expect(randInt(() => 0, -2, 3)).toBe(-2);
    expect(randInt(() => 0.99999, -2, 3)).toBe(3);
  });
  it('shuffles a copy and preserves the input and its multiplicities', () => {
    const original = Object.freeze([1, 1, 2, 3]);
    const result = shuffle(() => 0, original);
    expect(result).toEqual([1, 2, 3, 1]);
    expect([...result].sort()).toEqual(original);
    expect(result).not.toBe(original);
  });
});

describe('cards', () => {
  it('creates a complete deck with thirteen ranks per suit', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(52);
    expect(distinct(deck)).toBe(52);
    const ranks = Array.from({ length: 13 }, (_, i) => i + 2);
    for (const suit of ['spade', 'heart', 'club', 'diamond']) {
      expect(deck.filter(c => c.suit === suit).map(c => c.rank).sort((a, b) => a - b)).toEqual(ranks);
    }
  });
  it('deals the requested hand sizes without replacement', () => {
    const hands = dealHands(createRng(17), 4, 13);
    expect(hands.map(hand => hand.length)).toEqual([13, 13, 13, 13]);
    expect(distinct(hands.flat())).toBe(52);
  });
  it('reproduces a deal from its seed', () => {
    expect(dealHands(createRng(7), 5, 3)).toEqual(dealHands(createRng(7), 5, 3));
  });
  it('rejects a deal larger than one deck', () => {
    expect(() => dealHands(createRng(1), 18, 3)).toThrow(RangeError);
  });
});
