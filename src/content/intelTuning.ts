import type { NpcTier } from './roster'

export type IntelTopic = 'fundamental' | 'rumor' | 'risk'

/** §8 信息系统 V2 可调参数总表 */
export const intelTuning = {
  /** 品级基础准确率（T028 抬高人物情报含金量，让养人脉显著优于盲猜） */
  tierBaseAccuracy: {
    normal: 0.64,
    blue: 0.72,
    purple: 0.80,
    gold: 0.88,
    red: 0.94,
  } as Record<NpcTier, number>,
  /** 每级亲密度加成 */
  intimacyBonusPerLevel: 0.035,
  /** 话题准确率修正 */
  topicAccuracyMod: {
    fundamental: 0.05,
    rumor: 0,
    risk: 0.08,
  } as Record<IntelTopic, number>,
  /** 准确率上限 */
  maxAccuracy: 0.98,
  /** 档位误差概率（仅普通、蓝卡） */
  strengthErrorProb: 0.30,
  strengthErrorTiers: ['normal', 'blue'] as readonly NpcTier[],
  /** 档位阈值与持平阈值 */
  flatThreshold: 0.008,
  tier2Threshold: 0.03,
  tier3Threshold: 0.08,
  /** 话题预测时间窗（周） */
  topicWindows: {
    fundamental: 12,
    rumor: 2,
    risk: 4,
  } as Record<IntelTopic, number>,
  /** 话题与被动解锁亲密等级 */
  unlockLevel: {
    fundamental: 1,
    rumor: 2,
    risk: 3,
    entrust: 5,
  },
  /** 同一人物约见冷却（周） */
  meetingCooldownWeeks: 1,
  /** 复盘说中奖励亲密度 */
  hitIntimacyBonus: 1,
  /** 亲密度封顶 */
  maxIntimacy: 5,
  /** 情报上限：有效 / 已到期历史 */
  maxActiveSignals: 40,
  maxExpiredSignals: 120,
} as const
