type Sound = 'buy' | 'sell' | 'bell' | 'paper' | 'alarm'
type Note = [frequency: number, start: number, duration: number, wave: OscillatorType, volume: number]
const sounds: Record<Sound, Note[]> = {
  buy: [[523,0,.09,'square',.035],[784,.075,.12,'triangle',.11]],
  sell: [[780,0,.09,'triangle',.09],[520,.08,.19,'sine',.11]],
  bell: [[587,0,.44,'sine',.075],[1187,0,.22,'sine',.023],[784,.13,.32,'sine',.04]],
  paper: [[980,0,.045,'square',.03],[880,.06,.05,'square',.028],[1190,.13,.075,'triangle',.06]],
  alarm: [[440,0,.17,'sawtooth',.06],[300,.22,.20,'sawtooth',.065],[220,.47,.32,'triangle',.11]],
}
let context: AudioContext | undefined

export async function unlockAudio() {
  try {
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Audio) return
    context ??= new Audio()
    if (context.state !== 'running') await context.resume()
  } catch { /* Audio may be unavailable or blocked. */ }
}

export function play(sound: Sound, muted: boolean) {
  if (muted || context?.state !== 'running') return
  try {
    const start = context.currentTime
    for (const [frequency, delay, duration, wave, volume] of sounds[sound]) {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const at = start + delay
      oscillator.type = wave
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(.0001, at)
      gain.gain.exponentialRampToValueAtTime(volume, at + .008)
      gain.gain.exponentialRampToValueAtTime(.0001, at + duration)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(at)
      oscillator.stop(at + duration + .02)
    }
  } catch { /* A suspended or unavailable audio context is safe to ignore. */ }
}
