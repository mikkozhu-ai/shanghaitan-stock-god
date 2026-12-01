type Sound = 'buy' | 'sell' | 'bell' | 'paper' | 'win' | 'alarm'
type Note = [frequency: number, start: number, duration: number, wave: OscillatorType, volume: number]
const sounds: Record<Sound, Note[]> = {
  buy: [[523,0,.09,'square',.035],[784,.075,.12,'triangle',.11]],
  sell: [[780,0,.09,'triangle',.09],[520,.08,.19,'sine',.11]],
  bell: [[587,0,.75,'sine',.13],[1187,0,.41,'sine',.06],[1740,0,.22,'sine',.026],[590,.28,.62,'sine',.07]],
  paper: [[980,0,.045,'square',.03],[880,.06,.05,'square',.028],[1190,.13,.075,'triangle',.06]],
  win: [[523,0,.17,'triangle',.11],[659,.10,.17,'triangle',.1],[784,.20,.19,'triangle',.1],[1046,.31,.4,'sine',.14]],
  alarm: [[440,0,.17,'sawtooth',.06],[300,.22,.20,'sawtooth',.065],[220,.47,.32,'triangle',.11]],
}
let context: AudioContext | undefined

export async function play(sound: Sound, muted: boolean) {
  if (muted) return
  try {
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Audio) return
    context ??= new Audio()
    if (context.state !== 'running') await context.resume()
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
