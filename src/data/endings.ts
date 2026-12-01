import type { AchievementId, EndingId } from '../types/game'

export const endings: { id: EndingId; floor: number; title: string; seal: string; detail: string }[] = [
  { id: 'legend', floor: 500000, title: '一代传奇', seal: '上海滩股神', detail: '明早西康路开门前，卖报的会把你的故事念给整条街听。' },
  { id: 'tycoon', floor: 150000, title: '黄河路大鳄', seal: '宝总再世', detail: '至真园那间靠窗的包厢，今晚留给你。' },
  { id: 'elite', floor: 50000, title: '西康路中户', seal: '沪上新贵', detail: '营业部的红马甲记住了你的名字，大户室已有人递来名片。' },
  { id: 'steady', floor: 15000, title: '稳健老法师', seal: '平安落地', detail: '收市后你把账本合上，手里有盈余，心里有分寸。' },
  { id: 'rookie', floor: 0, title: '弄堂套牢客', seal: '交足学费', detail: '弄堂口的热汤还在冒气。带上剩下的本钱，改日再来。' },
  { id: 'bust', floor: -Infinity, title: '外滩吹风人', seal: '爆仓出局', detail: '钟声散了，红马甲收走欠条。你走到江边，风吹了一夜。' },
]

export const achievements: { id: AchievementId; title: string; glyph: string; detail: string }[] = [
  { id: 'profit', title: '第一桶金', glyph: '金', detail: '一次卖出实现正收益' },
  { id: 'red', title: '红盘收官', glyph: '红', detail: '完赛净资产高于初始资金' },
  { id: 'lottery', title: '认购证锦鲤', glyph: '鲤', detail: '累计中签 3 张认购证' },
  { id: 'leverage', title: '杠杆魔术师', glyph: '杠', detail: '使用过配资且净资产达到 ¥50,000' },
  { id: 'debtfree', title: '零负债赢家', glyph: '清', detail: '零负债且至少盈利 ¥5,000 完赛' },
  { id: 'social', title: '黄河路交际花', glyph: '花', detail: '达到 15 点海派声望' },
  { id: 'daily', title: '单日暴赚', glyph: '涨', detail: '单次收盘净资产较上次增加 ¥5,000' },
  { id: 'legend', title: '上海滩传奇', glyph: '神', detail: '拿到「上海滩股神」结局' },
]
