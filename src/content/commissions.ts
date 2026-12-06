import { personalJobs } from './personalJobs'
import { socialRules } from './social'
import type { ItemId } from './cards'
import type { DistrictId } from './places'

export type CommissionKind =
  | 'inspectAsset'
  | 'holdAssetValue'
  | 'visitDistrictWeekend'
  | 'pokerStraight'
  | 'profitableTrades'
  | 'strollDistrict'

export interface CommissionReward {
  label: string
  cash?: number
  rentCutMonths?: number
  rentCutAmount?: number
  cardTier?: 2 | 3
  fixedCard?: ItemId
  favor?: number
  reputation?: number
  rumorCategory?: 'alt' | 'cn' | 'global'
}

export interface CommissionTemplate {
  id: string
  npcId: string
  title: string
  desc: string
  kind: CommissionKind
  assetId?: string
  districtId?: DistrictId
  targetAmount?: number
  durationWeeks: number
  reward: CommissionReward
}

/** T026 §4.3 人物委托模板（最多同时进行 3 个，显示在情报网“来信”页顶部） */
const authored: readonly CommissionTemplate[] = [
  {
    id: 'cm_fang_house',
    npcId: 'n08',
    title: '方姨的看房嘱托',
    desc: '帮我盯着张江地铁一居的行情，两周内点开看一次走势告诉我就行。',
    kind: 'inspectAsset',
    assetId: 'al1',
    durationWeeks: 2,
    reward: { label: '房租 −¥500/月（持续 3 个月）', rentCutMonths: 3, rentCutAmount: 500, favor: 1 },
  },
  {
    id: 'cm_akai_chip',
    npcId: 'n03',
    title: '阿凯的芯片信心单',
    desc: '两周内持有宇腾科技仓位 ≥ ¥3 万，看看咱们硬科技的成色。',
    kind: 'holdAssetValue',
    assetId: 'cn5',
    targetAmount: 30_000,
    durationWeeks: 2,
    reward: { label: '对子品质道具卡 1 张', cardTier: 2, favor: 1 },
  },
  {
    id: 'cm_sophie_art',
    npcId: 'n11',
    title: '苏菲的西岸看画委托',
    desc: '周末帮我去前滩转一圈看看艺博会氛围，回来告诉我值不值得拍。',
    kind: 'visitDistrictWeekend',
    districtId: 'qiantan',
    durationWeeks: 2,
    reward: { label: '人情 +2 · 藏品传闻 1 条', favor: 2, rumorCategory: 'alt' },
  },
  {
    id: 'cm_zhao_poker',
    npcId: 'n12',
    title: '老赵的牌桌挑战',
    desc: '一个月内在牌局（梦幻扎金花）里开 3 家并全赢给我开开眼。',
    kind: 'pokerStraight',
    durationWeeks: 4,
    reward: { label: '现金 ¥8,000 · 人情 +1', cash: 8000, favor: 1 },
  },
  {
    id: 'cm_xiaoman_retail',
    npcId: 'n04',
    title: '林小满的消费观察',
    desc: '两周内关注一次七宝熊猫盘面，帮我掂量掂量今年消费股的风口。',
    kind: 'inspectAsset',
    assetId: 'cn1',
    durationWeeks: 2,
    reward: { label: '现金 ¥3,500 · 人情 +1', cash: 3500, favor: 1 },
  },
  {
    id: 'cm_zhou_trades',
    npcId: 'n01',
    title: '小周的实战考核',
    desc: '三周内完成 2 笔盈利平仓，营业部给你记一笔优秀客户奖励。',
    kind: 'profitableTrades',
    targetAmount: 2,
    durationWeeks: 3,
    reward: { label: '现金 ¥6,000 · 声望 +3', cash: 6000, reputation: 3 },
  },
  {
    id: 'cm_chen_jingan',
    npcId: 'n02',
    title: '老陈托你去静安寺带茶',
    desc: '两周内去静安寺逛一次，顺道帮我打听老字号新茶行情。',
    kind: 'strollDistrict',
    districtId: 'jingan',
    durationWeeks: 2,
    reward: { label: '现金 ¥4,000 · 人情 +1', cash: 4000, favor: 1 },
  },
  {
    id: 'cm_song_bond',
    npcId: 'b01',
    title: '宋明哲的固收配置单',
    desc: '三周内持有投资级科技债或国债 ≥ ¥3 万，检验一下防震效果。',
    kind: 'holdAssetValue',
    assetId: 'fi6',
    targetAmount: 30_000,
    durationWeeks: 3,
    reward: { label: '顺子品质道具卡 1 张', cardTier: 3, favor: 1 },
  },
  {
    id: 'cm_gao_semi',
    npcId: 'b05',
    title: '高思远的张江调研约',
    desc: '周末去张江走一趟，感受一下硬科技圈的最新热度。',
    kind: 'visitDistrictWeekend',
    districtId: 'zhangjiang',
    durationWeeks: 2,
    reward: { label: '人情 +2 · 内股传闻 1 条', favor: 2, rumorCategory: 'cn' },
  },
  {
    id: 'cm_fang_consume',
    npcId: 'b03',
    title: '方知行的外滩夜话',
    desc: '两周内去外滩逛一次，顺带聊聊消费渠道的真实回暖速度。',
    kind: 'strollDistrict',
    districtId: 'bund',
    durationWeeks: 2,
    reward: { label: '现金 ¥5,000 · 声望 +3', cash: 5000, reputation: 3 },
  },
] as const

export const commissionTemplates = [...authored, ...personalJobs].map(t => {
  const total = socialRules.commissionGain + (t.reward.favor ?? 0)
  const label = t.reward.label.replace(/人情 \+\d+(?: · )?| · $/g, '').replace(/ · $/,'')
  return {...t, reward:{...t.reward, label:label + ' · 人情 +' + total}}
})
export const commissionById = Object.fromEntries(
  commissionTemplates.map(c => [c.id, c]),
) as Record<string, CommissionTemplate>

export interface AchievementDef {
  id: string
  name: string
  desc: string
}

/** T026 §4.4 上海滩名录 · 30 项成就 */
export const achievements: readonly AchievementDef[] = [
  { id: 'ach_first_trade', name: '初入陆家嘴', desc: '完成首笔平仓交易' },
  { id: 'ach_first_win', name: '开门红', desc: '首次平仓录得正收益' },
  { id: 'ach_big_win', name: '一战成名', desc: '单笔平仓净利达到月初净资产的 10%' },
  { id: 'ach_limit_up', name: '首次涨停', desc: '持有多仓期间标的封上涨停板' },
  { id: 'ach_reveal_hit', name: '首次说中', desc: '触发一次金色【预判成功】横幅' },
  { id: 'ach_dodge_default', name: '躲过违约', desc: '持仓或预警期间避开一次债券减记' },
  { id: 'ach_short_win', name: '空头猎手', desc: '融券做空平仓盈利一次' },
  { id: 'ach_btc_win', name: '链上冲浪', desc: '交易比特币盈利平仓一次' },
  { id: 'ach_home_owner', name: '沪上置业', desc: '在魔都购入一套房产' },
  { id: 'ach_weekend', name: '周末生活家', desc: '首次度过一个完整的上海周末' },
  { id: 'ach_meet_10', name: '八面玲珑', desc: '累计结识 10 位上海滩人物' },
  { id: 'ach_meet_12', name: '人脉通达', desc: '集齐 12 位人物，解锁非班底每 4 周恢复人情' },
  { id: 'ach_meet_24', name: '名流满座', desc: '累计结识 24 位上海滩人物' },
  { id: 'ach_lv5_npc', name: '生死之交', desc: '将任意一位人物亲密度提升至 Lv.5' },
  { id: 'ach_commission_1', name: '受人之托', desc: '完成首个来自人物的委托任务' },
  { id: 'ach_commission_5', name: '一诺千金', desc: '累计完成 5 个委托任务' },
  { id: 'ach_poker_straight', name: '顺风顺水', desc: '牌局开出顺子及以上牌型' },
  { id: 'ach_poker_flush', name: '同花顺手', desc: '牌局开出金花及以上牌型' },
  { id: 'ach_cards_10', name: '卡册初成', desc: '累计收集 10 种不同道具卡' },
  { id: 'ach_cards_30', name: '道具大师', desc: '累计收集 30 种不同道具卡' },
  { id: 'ach_set_1', name: '行头齐备', desc: '三个栏位都穿戴上' },
  { id: 'ach_set_4', name: '沪上名流', desc: '集齐 12 件行头' },
  { id: 'ach_familiar_1', name: '地头蛇', desc: '同一城区到访五次' },
  { id: 'ach_city_5', name: '城市漫游', desc: '累计见识 5 个不同城市事件' },
  { id: 'ach_stat_50', name: '半步宗师', desc: '任意五维属性达到 50 门槛' },
  { id: 'ach_stat_100', name: '登峰造极', desc: '任意五维属性达到 100 满阶' },
  { id: 'ach_worth_500k', name: '小康起步', desc: '净资产首次突破 ¥50 万' },
  { id: 'ach_worth_1m', name: '百万身家', desc: '净资产首次突破 ¥100 万' },
  { id: 'ach_worth_10m', name: '千万大户', desc: '净资产首次突破 ¥1,000 万' },
  { id: 'ach_worth_100m', name: '沪上首富', desc: '净资产首次突破 ¥1 亿' },
] as const

export const achievementById = Object.fromEntries(
  achievements.map(a => [a.id, a]),
) as Record<string, AchievementDef>

export const directoryBooks = [
  { id: 'npcs', label: '人物册', reward: '集齐 12 人：非班底每 4 周恢复人情' },
  { id: 'cards', label: '道具卡册', reward: '集齐某品质全部卡：该品质出现权重 +10%' },
  { id: 'gear', label: '装备册', reward: '集齐 12 件行头：解锁“沪上名流”勋章' },
  { id: 'events', label: '城市事件册', reward: '记录六个城区见过的事情' },
  { id: 'achievements', label: '成就册', reward: '每 10 项成就：解锁 1 款手牌卡背皮肤' },
] as const
