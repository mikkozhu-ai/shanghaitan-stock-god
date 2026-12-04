declare const __HAS_BGM__: boolean
export const hasBgm = __HAS_BGM__

export interface BgmTrack {
  readonly id: string
  readonly title: string
  readonly src: string
  /** 仅在欠债或没钱（财务吃紧）时加入随机曲库 */
  readonly distressedOnly?: boolean
}

export const BGM_TRACKS: readonly BgmTrack[] = [
  { id: 'dashanghai', title: '大上海', src: './bgm/01-dashanghai.mp3' },
  { id: 'jufuchang', title: '巨富长', src: './bgm/02-jufuchang.mp3' },
  { id: 'rooftop', title: 'Rooftop', src: './bgm/03-rooftop.mp3' },
  { id: 'recovery', title: '走出危机', src: './bgm/04-recovery.mp3' },
  { id: 'bund-elegy', title: '外滩之殇', src: './bgm/05-bund-elegy.mp3' },
  { id: 'focused', title: '全神贯注', src: './bgm/06-focused.mp3' },
  { id: 'old-xuhui', title: '老徐汇', src: './bgm/07-old-xuhui.mp3' },
  { id: 'margin-call', title: 'Margin Call', src: './bgm/08-margin-call.mp3', distressedOnly: true },
] as const

export const BGM_ATTENUATION_DB = -14
export const BGM_TARGET_VOLUME = Number(Math.pow(10, BGM_ATTENUATION_DB / 20).toFixed(4))
export const BGM_BROKE_WORTH_THRESHOLD = 10_000

const muteKey = 'shanghaitan.bgm.muted'
const fadeMs = 700
let muted = false
try { muted = window.localStorage.getItem(muteKey) === 'true' } catch { /* Storage is optional. */ }

function rememberMute(value: boolean) {
  muted = value
  try { window.localStorage.setItem(muteKey, String(value)) } catch { /* Keep the session preference. */ }
}

export function isBgmDistressed(cash: number, worth: number, debtMonths = 0): boolean {
  return cash < 0 || debtMonths > 0 || worth <= BGM_BROKE_WORTH_THRESHOLD
}

let distressed = false
let pickedInitial = false

export function eligibleBgmIndices(inDistress = distressed): number[] {
  const result: number[] = []
  for (let i = 0; i < BGM_TRACKS.length; i++) {
    if (!BGM_TRACKS[i].distressedOnly || inDistress) result.push(i)
  }
  return result
}

function pickRandomIndex(exclude?: number): number {
  const pool = eligibleBgmIndices(distressed)
  const candidates = pool.length > 1 && exclude !== undefined
    ? pool.filter(i => i !== exclude)
    : pool
  const pick = Math.floor(Math.random() * candidates.length)
  return candidates[Math.min(pick, candidates.length - 1)]
}

type Status = 'paused' | 'starting' | 'playing'
let state = { index: 0, status: 'paused' as Status }
const listeners = new Set<() => void>()
export const getBgmState = () => state
export const currentBgmTrack = () => BGM_TRACKS[state.index]
export function subscribeBgm(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function update(status: Status, index = state.index) {
  if (state.status === status && state.index === index) return
  state = { index, status }
  listeners.forEach(listener => listener())
}

export function setBgmDistressed(next: boolean) {
  if (distressed === next) return
  distressed = next
  if (!distressed && state.status === 'paused' && BGM_TRACKS[state.index]?.distressedOnly) {
    update('paused', pickRandomIndex(state.index))
  }
}

let player: HTMLAudioElement | undefined
let intent = 0
let fadeTimer: ReturnType<typeof setInterval> | undefined
function clearFade() {
  clearInterval(fadeTimer)
  fadeTimer = undefined
}
function fadeIn(audio: HTMLAudioElement) {
  const start = performance.now()
  fadeTimer = setInterval(() => {
    const progress = Math.min(1, (performance.now() - start) / fadeMs)
    audio.volume = BGM_TARGET_VOLUME * progress
    if (progress === 1) clearFade()
  }, 25)
}

function createPlayer() {
  const audio = new Audio()
  audio.addEventListener('ended', () => {
    if (audio.ended && state.status === 'playing') void nextBgmTrack()
  })
  audio.addEventListener('error', () => { if (audio.error) pauseBgm() })
  return audio
}
async function startTrack(index: number): Promise<boolean> {
  if (!hasBgm) return false
  const request = ++intent
  clearFade()
  update('starting', index)
  try {
    const audio = player ??= createPlayer()
    audio.volume = 0
    const { src } = currentBgmTrack()
    if (audio.getAttribute('src') !== src) audio.src = src
    await audio.play()
    if (request !== intent) return false
    fadeIn(audio)
    update('playing')
    return true
  } catch {
    if (request === intent) pauseBgm()
    return false
  }
}

function resolveStartIndex(): number {
  if (!pickedInitial) {
    pickedInitial = true
    return pickRandomIndex()
  }
  if (BGM_TRACKS[state.index]?.distressedOnly && !distressed) {
    return pickRandomIndex(state.index)
  }
  return state.index
}

export function playBgm() {
  rememberMute(false)
  return startTrack(resolveStartIndex())
}
export function playBgmOnEntry() {
  return muted ? Promise.resolve(false) : startTrack(resolveStartIndex())
}
export function pauseBgm() {
  intent++
  clearFade()
  if (player) {
    player.volume = 0
    player.pause()
  }
  update('paused')
}
export function muteBgm() {
  rememberMute(true)
  pauseBgm()
}
export function nextBgmTrack() {
  pickedInitial = true
  const next = pickRandomIndex(state.index)
  if (state.status !== 'paused') return startTrack(next)
  update('paused', next)
  return Promise.resolve(false)
}
