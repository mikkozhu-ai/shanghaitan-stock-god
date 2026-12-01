
import type { AchievementId, EndingId } from '../types/game'

export const endings: readonly { id: EndingId; floor: number; title: string; note: string }[] = [
  { id: 'legend', floor: 2_000_000, title: '一代传奇 · 陆家嘴股神', note: '二十倍净值写入陆家嘴财经特刊。' },
  { id: 'tycoon', floor: 800_000, title: '外滩大鳄 · 资本巨擘', note: '你的投资组合成了外滩源闭门会的谈资。' },
  { id: 'elite', floor: 300_000, title: '浦江新贵 · 财务自由', note: '跨过几个周期，你有了从容安排下一步的资本。' },
  { id: 'steady', floor: 140_000, title: '稳健理财家 · 跑赢时代', note: '你守住了本金，也攒下了一笔可观的收益。' },
  { id: 'rookie', floor: 0, title: '沪上小散 · 交足学费', note: '熬过四轮周期，这本交易账还有不少值得复盘的页码。' },
  { id: 'bust', floor: -Infinity, title: '外滩吹风人 · 爆仓出局', note: '融资风控已强制平仓，投资组合提前收官。' },
]
export const achievements: readonly { id: AchievementId; title: string; detail: string }[] = [
  { id: 'diversified', title: '四类全配', detail: '同时持有四大类资产' },
  { id: 'coupons', title: '国债收息达人', detail: '累计取得 ¥500 国债票息' },
  { id: 'crypto', title: '数字币弄潮儿', detail: '一笔比特链卖出净赚 ¥5,000' },
  { id: 'collector', title: '藏品大藏家', detail: '同时持有四种藏品' },
  { id: 'debtfree', title: '零杠杆赢家', detail: '全程无融资且以 ¥140,000 或以上收官' },
  { id: 'social', title: '浦江人脉王', detail: '四位联系人好感均达到 Lv.5' },
  { id: 'million', title: '百万俱乐部', detail: '净资产达到 ¥1,000,000' },
  { id: 'legend', title: '陆家嘴股神', detail: '取得股神称号' },
]
