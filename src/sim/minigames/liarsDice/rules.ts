import { randInt, type Rng } from '../rng';

export interface Bid {
  count: number;
  face: number;
  zhai: boolean;
}

export const DICE_PER_CUP = 5;
export const MAX_CUP_SCORE = 7;

export function validBid({ count, face, zhai }: Bid): boolean {
  return Number.isSafeInteger(count) && count > 0 && Number.isInteger(face) && face >= 1 && face <= 6 &&
    typeof zhai === 'boolean';
}

function isZhai(face: number, declared: boolean): boolean {
  return declared || face === 1;
}

function faceOrder(face: number): number {
  return face === 1 ? 7 : face;
}

type Cups = readonly (readonly number[])[];

export function isScatter(cup: readonly number[]): boolean {
  if (cup.length !== DICE_PER_CUP) return false;
  let seen = 0;
  for (const die of cup) {
    const bit = 1 << die;
    if (seen & bit) return false;
    seen |= bit;
  }
  return true;
}

export function countCup(cup: readonly number[], face: number, zhai: boolean): number {
  if (isScatter(cup)) return 0;
  let ones = 0, matches = 0;
  for (const die of cup) {
    if (die === 1) ones++;
    if (die === face) matches++;
  }
  if (matches === DICE_PER_CUP) return MAX_CUP_SCORE;
  if (isZhai(face, zhai)) return matches;
  if (ones === DICE_PER_CUP) return MAX_CUP_SCORE;
  const total = matches + ones;
  return total === DICE_PER_CUP ? 6 : total;
}

export function countFace(allDice: Cups, face: number, zhai: boolean): number {
  return allDice.reduce((total, cup) => total + countCup(cup, face, zhai), 0);
}

export function isValidOpeningBid(bid: Bid, playerCount: number): boolean {
  return Number.isSafeInteger(playerCount) && playerCount > 0 && validBid(bid) &&
    bid.count >= playerCount + (isZhai(bid.face, bid.zhai) ? 0 : 1) && bid.count <= playerCount * MAX_CUP_SCORE;
}

export function isHigherBid(prev: Bid, next: Bid): boolean {
  if (!validBid(prev) || !validBid(next)) return false;
  const wasZhai = isZhai(prev.face, prev.zhai);
  const nowZhai = isZhai(next.face, next.zhai);
  if (wasZhai !== nowZhai) return next.count >= prev.count + (nowZhai ? -1 : 2);
  if (next.count !== prev.count) return next.count > prev.count;
  return faceOrder(next.face) > faceOrder(prev.face);
}

export function resolveChallenge(allDice: Cups, bid: Bid): 'bidder_wins' | 'challenger_wins' {
  return countFace(allDice, bid.face, bid.zhai) >= bid.count ? 'bidder_wins' : 'challenger_wins';
}

export function isStraight(cup: readonly number[]): boolean {
  return isScatter(cup) && Math.max(...cup) - Math.min(...cup) === DICE_PER_CUP - 1;
}

export function rollCup(rng: Rng, playerCount = 2): number[] {
  let cup: number[];
  do {
    cup = Array.from({ length: DICE_PER_CUP }, () => randInt(rng, 1, 6));
  } while (playerCount === 2 && isScatter(cup));
  return cup;
}
