// Vite 在构建时检测 public/bgm/main.mp3。未提供音轨时不发起媒体请求。
declare const __HAS_BGM__: boolean
export const hasBgm = __HAS_BGM__
let player: HTMLAudioElement | undefined
let intent = 0
export async function playBgm(): Promise<boolean> {
  if (!hasBgm) return false
  const request = ++intent
  try {
    player ??= new Audio('./bgm/main.mp3')
    player.loop = true
    player.volume = .45
    await player.play()
    return request === intent
  } catch { return false }
}
export function muteBgm() {
  intent++
  player?.pause()
}
