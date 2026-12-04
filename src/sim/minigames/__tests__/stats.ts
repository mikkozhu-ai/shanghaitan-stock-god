export const fullStats = process.env.FULL_STATS === '1';

export function sampleCount(fullCount: number) {
  return fullStats ? fullCount : Math.ceil(fullCount / 10);
}
