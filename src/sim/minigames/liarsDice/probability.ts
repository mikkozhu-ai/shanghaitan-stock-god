import { countCup, DICE_PER_CUP, isScatter, MAX_CUP_SCORE, type Bid } from './rules';

const distributions = new Map<number, readonly number[]>();
const tails = new Map<number, Map<number, readonly number[]>>();

function modeKey(face: number, zhai: boolean): number {
  return face + (zhai || face === 1 ? 6 : 0);
}

/** Probability at each score 0..7, conditional on the rolled cup being kept. */
export function cupDistribution(face: number, zhai: boolean, playerCount = 2): readonly number[] {
  const key = modeKey(face, zhai) + (playerCount === 2 ? 0 : 12);
  const cached = distributions.get(key);
  if (cached) return cached;
  const masses = Array<number>(MAX_CUP_SCORE + 1).fill(0);
  const cup = Array<number>(DICE_PER_CUP);
  let accepted = 0;
  for (let outcome = 0; outcome < 6 ** DICE_PER_CUP; outcome++) {
    let digits = outcome;
    for (let i = 0; i < cup.length; i++) {
      cup[i] = digits % 6 + 1;
      digits = Math.floor(digits / 6);
    }
    if (playerCount === 2 && isScatter(cup)) continue;
    masses[countCup(cup, face, zhai)]++;
    accepted++;
  }
  const result = Object.freeze(masses.map(n => n / accepted));
  distributions.set(key, result);
  return result;
}

function unknownTail(cups: number, face: number, zhai: boolean): readonly number[] {
  const key = modeKey(face, zhai);
  let byCupCount = tails.get(key);
  if (!byCupCount) {
    byCupCount = new Map();
    tails.set(key, byCupCount);
  }
  const cached = byCupCount.get(cups);
  if (cached) return cached;
  const single = cupDistribution(face, zhai, cups + 1);
  let mass = [1];
  for (let i = 0; i < cups; i++) {
    const next = Array<number>(mass.length + MAX_CUP_SCORE).fill(0);
    for (let total = 0; total < mass.length; total++) {
      for (let score = 0; score < single.length; score++) next[total + score] += mass[total] * single[score];
    }
    mass = next;
  }
  for (let i = mass.length - 2; i >= 0; i--) mass[i] += mass[i + 1];
  byCupCount.set(cups, mass);
  return mass;
}

/** Unknown dice belong to unopened five-die cups. */
export function estimateBidProbability(cup: readonly number[], unknownDice: number, bid: Bid): number {
  const cups = unknownDice / DICE_PER_CUP;
  if (!Number.isSafeInteger(cups) || cups < 0) throw new RangeError('Expected whole unknown cups');
  const needed = bid.count - countCup(cup, bid.face, bid.zhai);
  if (needed <= 0) return 1;
  if (needed > cups * MAX_CUP_SCORE) return 0;
  return Math.min(1, unknownTail(cups, bid.face, bid.zhai)[needed]);
}
