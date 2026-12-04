export function random(seed: number): [value: number, next: number] {
  const next = (seed + 0x6d2b79f5) >>> 0
  let value = Math.imul(next ^ (next >>> 15), next | 1)
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
  return [((value ^ (value >>> 14)) >>> 0) / 4294967296, next]
}

export function sequence(seed: number) {
  let state = seed >>> 0
  return {
    next() {
      const [value, next] = random(state)
      state = next
      return value
    },
    get state() { return state },
  }
}

export function range(g: { rng: number }, low: number, high: number) {
  const [value, next] = random(g.rng)
  g.rng = next
  return low + value * (high - low)
}
