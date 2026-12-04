/**
 * P1-2 一次性短音效（成交、大赚）。
 * 严格遵守 AGENTS.md：行情实时跳价时零音效，本模块仅在玩家手动成交或触发大赚/里程碑时播放一次短音。
 */

const SFX_KEY = 'shgs.sfx-enabled'
const listeners = new Set<() => void>()
let enabled = true
try {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(SFX_KEY) : null
  if (saved === 'false') enabled = false
} catch { /* ignore */ }

let ctx: AudioContext | null = null

function audioContext(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) ctx = new Ctor()
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  return ctx
}

function toneNote(ac: AudioContext, freq: number, start: number, duration: number, gainPeak: number, type: OscillatorType = 'triangle') {
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(gain)
  gain.connect(ac.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

/** 成交短音（清脆的一次性下单确认音） */
export function playTradeSfx() {
  try {
    const ac = audioContext()
    if (!ac) return
    const now = ac.currentTime
    toneNote(ac, 660, now, 0.06, 0.06, 'square')
    toneNote(ac, 880, now + 0.045, 0.08, 0.05, 'triangle')
  } catch { /* ignore audio errors in headless envs */ }
}

/** 大赚 / 预判成功 / 里程碑短音（克制的暗金三音琶音） */
export function playBigWinSfx() {
  try {
    const ac = audioContext()
    if (!ac) return
    const now = ac.currentTime
    toneNote(ac, 523.25, now, 0.09, 0.07, 'triangle')
    toneNote(ac, 659.25, now + 0.07, 0.09, 0.07, 'triangle')
    toneNote(ac, 783.99, now + 0.14, 0.16, 0.08, 'triangle')
    toneNote(ac, 1046.5, now + 0.22, 0.22, 0.06, 'sine')
  } catch { /* ignore */ }
}

export function getSfxEnabled() { return enabled }

export function toggleSfx() {
  enabled = !enabled
  try { localStorage.setItem(SFX_KEY, String(enabled)) } catch { /* ignore */ }
  for (const fn of listeners) fn()
}

export function subscribeSfx(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
