import { describe, expect, it } from 'vitest';
import { countCup, countFace, createRng, isHigherBid, isScatter, isValidOpeningBid, resolveChallenge, rollCup } from '../index';

const bid = (count: number, face: number, zhai = false) => ({ count, face, zhai });
const cups = [[1, 2, 2, 3, 4], [1, 1, 2, 5, 6]];

describe('cups and counting', () => {
  it('rolls five dice with the injected generator', () => {
    expect(rollCup(() => 0)).toEqual([1, 1, 1, 1, 1]);
    expect(rollCup(() => 0.9999)).toEqual([6, 6, 6, 6, 6]);
    expect(rollCup(createRng(11))).toEqual(rollCup(createRng(11)));
  });
  it('counts ones as wild across cups', () => expect(countFace(cups, 2, false)).toBe(6));
  it('counts only the named face in zhai', () => expect(countFace(cups, 2, true)).toBe(3));
  it('counts each one exactly once when calling ones', () => expect(countFace(cups, 1, false)).toBe(3));
  it('recognizes all six scatters, including nonconsecutive and shuffled faces', () => {
    for (let omitted = 1; omitted <= 6; omitted++) {
      const cup = [5, 1, 6, 3, 4, 2].filter(die => die !== omitted);
      expect(isScatter(cup)).toBe(true);
      for (let face = 1; face <= 6; face++) {
        expect(countCup(cup, face, false)).toBe(0);
        expect(countCup(cup, face, true)).toBe(0);
      }
    }
    expect(isScatter([1, 1, 2, 3, 4])).toBe(false);
    expect(isScatter([1, 2, 3, 4, 4])).toBe(false);
  });
  it.each([2, 3])('applies the scatter roll policy at %i seats', seats => {
    const rng = createRng(717);
    let scatters = 0;
    for (let i = 0; i < 10_000; i++) {
      if (isScatter(rollCup(rng, seats))) scatters++;
    }
    if (seats === 2) expect(scatters).toBe(0);
    else expect(scatters / 10_000).toBeCloseTo(720 / 7776, 1);
  });
  it('scores each special cup before summing the table', () => {
    const ones = [1, 1, 1, 1, 1], fours = [4, 4, 4, 4, 4], mixed = [4, 4, 4, 1, 1];
    for (let face = 1; face <= 6; face++) {
      expect(countCup(ones, face, false)).toBe(7);
      expect(countCup(ones, face, true)).toBe(face === 1 ? 7 : 0);
    }
    expect(countCup(fours, 4, false)).toBe(7);
    expect(countCup(fours, 4, true)).toBe(7);
    expect(countCup(mixed, 4, false)).toBe(6);
    expect(countCup(mixed, 4, true)).toBe(3);
    expect(countCup(mixed, 5, false)).toBe(2);
    expect(countFace([ones, fours, mixed], 4, false)).toBe(20);
    expect(resolveChallenge([ones, fours, mixed], bid(11, 4, true))).toBe('challenger_wins');
  });
});

describe('opening bids', () => {
  it.each([2, 3])('uses separate zhai and flying minima at %i seats', seats => {
    expect(isValidOpeningBid(bid(seats, 4, true), seats)).toBe(true);
    expect(isValidOpeningBid(bid(seats - 1, 4, true), seats)).toBe(false);
    expect(isValidOpeningBid(bid(seats, 4), seats)).toBe(false);
    expect(isValidOpeningBid(bid(seats + 1, 4), seats)).toBe(true);
    expect(isValidOpeningBid(bid(seats, 1), seats)).toBe(true);
    expect(isValidOpeningBid(bid(seats - 1, 1), seats)).toBe(false);
  });
  it('keeps the maximum opening count', () => {
    expect(isValidOpeningBid(bid(14, 2, true), 2)).toBe(true);
    expect(isValidOpeningBid(bid(15, 2, true), 2)).toBe(false);
  });
  it('rejects invalid faces and fractional counts', () => {
    expect(isValidOpeningBid(bid(3, 7), 2)).toBe(false);
    expect(isValidOpeningBid(bid(3.5, 5), 2)).toBe(false);
  });
});

describe('raises', () => {
  it.each([
    ['larger count with lower face', bid(3, 6), bid(4, 2), true],
    ['same count with higher face', bid(3, 2), bid(3, 3), true],
    ['same count with lower face', bid(3, 3), bid(3, 2), false],
    ['unchanged bid', bid(3, 2), bid(3, 2), false],
    ['six to one while already zhai', bid(3, 6, true), bid(3, 1), true],
    ['one to six while staying zhai', bid(3, 1), bid(3, 6, true), false],
    ['switch to zhai with lower face', bid(3, 6), bid(3, 2, true), true],
    ['switch to zhai with same face', bid(3, 4), bid(3, 4, true), true],
    ['drop one when switching to zhai', bid(5, 4), bid(4, 2, true), true],
    ['cannot drop two when switching to zhai', bid(5, 4), bid(3, 6, true), false],
    ['leave zhai by raising two', bid(4, 4, true), bid(6, 2), true],
    ['leave declared zhai with higher count', bid(3, 3, true), bid(4, 6), false],
    ['leave automatic zhai with higher count', bid(3, 1), bid(4, 6), false],
    ['stay zhai with higher count', bid(3, 1), bid(4, 2, true), true],
  ] as const)('%s', (_, prev, next, expected) => {
    expect(isHigherBid(prev, next)).toBe(expected);
  });
});

describe('challenges', () => {
  it('awards an exact count to the bidder', () => expect(resolveChallenge(cups, bid(6, 2))).toBe('bidder_wins'));
  it('awards a surplus to the bidder', () => expect(resolveChallenge(cups, bid(5, 2))).toBe('bidder_wins'));
  it('awards a shortfall to the challenger', () => {
    expect(resolveChallenge(cups, bid(4, 2, true))).toBe('challenger_wins');
  });
});
