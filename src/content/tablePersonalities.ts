import type { NpcTier } from './roster'

export interface TablePersonality {
  bluffRate: number
  caution: number
  boldness: number
  styleLabel: string
}

/** T027 §2.2：蒙炸同桌人物 AI 性格按品级划分（普卡大胆、红卡谨慎） */
export const tablePersonalityByTier: Record<NpcTier, TablePersonality> = {
  normal: { bluffRate: 0.45, caution: 0.25, boldness: 0.78, styleLabel: '激进爱冲' },
  blue: { bluffRate: 0.34, caution: 0.40, boldness: 0.62, styleLabel: '直觉出击' },
  purple: { bluffRate: 0.24, caution: 0.56, boldness: 0.48, styleLabel: '稳健均衡' },
  gold: { bluffRate: 0.16, caution: 0.70, boldness: 0.36, styleLabel: '老谋深算' },
  red: { bluffRate: 0.10, caution: 0.82, boldness: 0.24, styleLabel: '滴水不漏' },
}

export function tablePersonalityFor(tier: NpcTier): { bluff: number; caution: number } {
  const p = tablePersonalityByTier[tier] ?? tablePersonalityByTier.normal
  return { bluff: p.bluffRate, caution: p.caution }
}
