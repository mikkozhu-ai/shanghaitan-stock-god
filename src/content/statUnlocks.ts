import type { Stat } from './places'

export type StatTierThreshold = 25 | 50 | 75 | 100

export interface StatUnlock {
  stat: Stat
  threshold: StatTierThreshold
  id: string
  label: string
  detail: string
}

export const statColors: Record<Stat, string> = {
  background: '#D4AE62',
  ability: '#79A5B9',
  wealth: '#E39B4B',
  charm: '#E8C39E',
  vitality: '#A8B86A',
}

export const statUnlocks: readonly StatUnlock[] = [
  // 背景
  { stat: 'background', threshold: 25, id: 'bg_25', label: '风声提前 1 天', detail: '圈内重要事件风声至少提前 1 个交易日送达' },
  { stat: 'background', threshold: 50, id: 'bg_50', label: '私行晚宴门票', detail: '免资产门槛进入陆家嘴私行闭门晚宴' },
  { stat: 'background', threshold: 75, id: 'bg_75', label: '风声提前 3 天', detail: '圈内重要事件风声提前 3 个交易日送达' },
  { stat: 'background', threshold: 100, id: 'bg_100', label: '每月一封红卡人物密信', detail: '每月月初自动收到一封红卡圈层的高价值密信' },
  // 能力
  { stat: 'ability', threshold: 25, id: 'ab_25', label: '交易台显示 5 日均线', detail: '左侧交易台走势图叠加 5 日均线参考' },
  { stat: 'ability', threshold: 50, id: 'ab_50', label: '情报卡显示 2 档幅度区间', detail: '人物情报卡附带预估波动幅度区间参考' },
  { stat: 'ability', threshold: 75, id: 'ab_75', label: '道具卡效果 +20%', detail: '道具卡收益与资金推涨效果额外提升 20%' },
  { stat: 'ability', threshold: 100, id: 'ab_100', label: '交易台显示主力资金流向', detail: '左侧交易台实时展示当前标的的主力资金流向指示' },
  // 财力
  { stat: 'wealth', threshold: 25, id: 'wl_25', label: '偶遇率 +5%', detail: '逛逛各城区场所偶遇新人物概率额外 +5%' },
  { stat: 'wealth', threshold: 50, id: 'wl_50', label: '金卡人物门槛 −20%', detail: '金卡人物的结识资产与属性门槛再降 20%' },
  { stat: 'wealth', threshold: 75, id: 'wl_75', label: '手牌上限 +1', detail: '行动栏可同时持有的行动卡上限额外 +1' },
  { stat: 'wealth', threshold: 100, id: 'wl_100', label: '每季度免费大宗折价', detail: '每季度自动获得一次大宗折价 95 折建仓机会' },
  // 魅力
  { stat: 'charm', threshold: 25, id: 'ch_25', label: '约见亲密 +1 概率翻倍', detail: '约见人物时额外触发亲密度 +1 的概率翻倍' },
  { stat: 'charm', threshold: 50, id: 'ch_50', label: '一次约见聊两个话题', detail: '同一人物每周可连续约见聊 2 个不同话题' },
  { stat: 'charm', threshold: 75, id: 'ch_75', label: '所有消费 −15%', detail: '逛逛场所消费与装备购置价格额外减免 15%' },
  { stat: 'charm', threshold: 100, id: 'ch_100', label: '人物主动来信频率 ×2', detail: '熟识人物主动发送风声与复盘来信的概率翻倍' },
  // 体力
  { stat: 'vitality', threshold: 25, id: 'vt_25', label: '精力上限 +1', detail: '可积攒的精力条上限额外 +1' },
  { stat: 'vitality', threshold: 50, id: 'vt_50', label: '每日精力回复 +1', detail: '每个交易日开盘自动回复的精力由 +2 提升至 +3' },
  { stat: 'vitality', threshold: 75, id: 'vt_75', label: '精力上限 +2', detail: '可积攒的精力条上限再额外 +2' },
  { stat: 'vitality', threshold: 100, id: 'vt_100', label: '周末精力 +3', detail: '每逢周末自动回复的精力额外 +3' },
] as const

export const statUnlocksByStat: Record<Stat, readonly StatUnlock[]> = {
  background: statUnlocks.filter(u => u.stat === 'background'),
  ability: statUnlocks.filter(u => u.stat === 'ability'),
  wealth: statUnlocks.filter(u => u.stat === 'wealth'),
  charm: statUnlocks.filter(u => u.stat === 'charm'),
  vitality: statUnlocks.filter(u => u.stat === 'vitality'),
}

export function buildStatRuleText(stat: Stat): string {
  return statUnlocksByStat[stat].map(u => `${u.threshold}：${u.label}`).join('；') + '。'
}
