import type { AchievementId, Game, Result } from '../types/game'

const KEY = 'shanghaitan-1992-v1'
export type Archive = { game: Game | null; history: Result[]; medals: AchievementId[]; muted: boolean; tutorial: boolean }
export type StoragePort = Pick<Storage, 'getItem' | 'setItem'>
export const emptyArchive = (): Archive => ({ game: null, history: [], medals: [], muted: false, tutorial: false })

export function loadArchive(storage?: StoragePort): Archive {
  try {
    const raw = storage?.getItem(KEY)
    if (!raw) return emptyArchive()
    const { version, archive } = JSON.parse(raw)
    if (version !== 1 || !archive || !Array.isArray(archive.medals) || !Array.isArray(archive.history)) return emptyArchive()
    const game: Game | null = archive.game
    if (game !== null && (!game || !Number.isInteger(game.day) || game.day < 1 || game.day > 30
      || !Number.isFinite(game.cash) || game.cash < 0 || !game.stocks || !Array.isArray(game.curve))) return emptyArchive()
    return { game, history: archive.history, medals: archive.medals, muted: Boolean(archive.muted), tutorial: Boolean(archive.tutorial) }
  } catch {
    return emptyArchive()
  }
}

export function recordGame(archive: Archive, game: Game): Archive {
  const result = game.result
  const history = result && !archive.history.some(item => item.id === result.id) ? [result, ...archive.history] : archive.history
  return { ...archive, game, history, medals: [...new Set([...archive.medals, ...game.achievements])] }
}

export function saveArchive(storage: StoragePort | undefined, archive: Archive) {
  try { storage?.setItem(KEY, JSON.stringify({ version: 1, archive })) } catch { /* private mode or quota */ }
}
