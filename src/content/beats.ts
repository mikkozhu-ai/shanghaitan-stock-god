import type { IntelTopic } from './intelTuning'

/** §3.1 人物圈子表：每位人物只谈论自己圈子里的标的，可由制作人随时调整。 */
export const npcBeats: Record<string, readonly string[]> = {
  r01: ['al1', 'al2', 'al3', 'al4', 'al9', 'al10', 'al11', 'al12'],
  r02: ['cn1', 'cn2', 'cn3', 'cn4', 'cn5', 'cn6', 'cn7', 'cn8', 'cn9', 'cn10', 'cn11', 'cn12'],
  g01: ['gl1', 'gl2', 'gl3', 'gl4', 'gl5', 'gl6', 'gl7', 'gl8', 'gl9', 'gl10', 'gl11', 'gl12'],
  g02: ['cm1', 'cm2', 'cm3', 'fi1', 'fi2'],
  g03: ['al9', 'al10', 'al11', 'al12'],
  g04: ['fi3', 'fi4', 'fi5', 'fi6', 'fi7', 'fi8', 'fi9', 'fi10'],
  p01: ['gl1', 'gl2', 'gl3', 'gl5', 'gl6'],
  p02: ['al1', 'al2', 'al3', 'al4', 'cn11'],
  p03: ['cm1', 'cm2', 'cm3', 'cn2', 'gl9'],
  p04: ['cn3', 'fi1', 'fi11', 'fi12'],
  p05: ['cn5', 'cn7', 'cn8', 'cn12'],
  p06: ['al5', 'al6', 'al7', 'al8'],
  b01: ['fi3', 'fi4', 'fi5', 'fi6', 'fi7'],
  b02: ['fi7', 'fi8', 'fi9', 'fi10'],
  b03: ['cn1', 'cn6', 'gl6', 'gl11'],
  b04: ['gl12', 'cn8', 'cm3'],
  b05: ['gl2', 'cn5', 'gl1'],
  b06: ['cn4', 'gl8'],
  b07: ['gl3', 'cn9'],
  b08: ['cm4'],
  b09: ['al2', 'al3', 'al4'],
  b10: ['al10', 'al11'],
  b11: ['cn10', 'cn11', 'gl7'],
  b12: ['gl10', 'cn9', 'cn6'],
  n01: ['cn10', 'cn3'],
  n02: ['gl11', 'cn1'],
  n03: ['cn5', 'gl2'],
  n04: ['cn1', 'cn6'],
  n05: ['cn6', 'gl6'],
  n06: ['fi5', 'fi6'],
  n07: ['al5', 'al7'],
  n08: ['al1', 'al2'],
  n09: ['fi1', 'fi2', 'fi11'],
  n10: ['cm3', 'gl12'],
  n11: ['al9', 'al12'],
  n12: ['gl10', 'cn11'],
}

/** 额外关注宏观周期的联络人 */
export const macroBeatNpcs = new Set<string>(['g02'])

export const topicMeta: readonly { id: IntelTopic; label: string; windowLabel: string; unlockLevel: number }[] = [
  { id: 'fundamental', label: '聊聊基本面', windowLabel: '3个月', unlockLevel: 1 },
  { id: 'rumor', label: '打听风声', windowLabel: '2周', unlockLevel: 2 },
  { id: 'risk', label: '帮我看看仓位', windowLabel: '4周', unlockLevel: 3 },
]

export function beatOf(npcId: string): readonly string[] {
  return npcBeats[npcId] ?? []
}

export function npcCoversAsset(npcId: string, assetId: string): boolean {
  return beatOf(npcId).includes(assetId)
}

export function npcsCoveringAsset(assetId: string): string[] {
  return Object.entries(npcBeats).filter(([, ids]) => ids.includes(assetId)).map(([id]) => id)
}
