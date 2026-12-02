export const tiers = ['散牌', '对子', '顺子', '金花', '顺金', '豹子'] as const
export const cards = [
  { id: 'fee', tier: 1, name: '免佣交易券', scope: 'global', desc: '下一笔成交免佣金。', effectKind: 'freeFee' },
  { id: 'brief', tier: 1, name: '公开研报简讯', scope: 'target', desc: '揭示本周余下行情方向。', effectKind: 'intel' },
  { id: 'coffee', tier: 1, name: '提神美式', scope: 'global', desc: '立即恢复 3 点精力。', effectKind: 'energy' },
  { id: 'radar', tier: 2, name: '行业资金雷达', scope: 'target', desc: '揭示所选市场全部标的本周方向。', effectKind: 'sectorIntel' },
  { id: 'borrow', tier: 2, name: '免息融券做空卡', scope: 'target', desc: '该标的下一笔空单持有期免融券息。', effectKind: 'freeShort' },
  { id: 'rebate', tier: 2, name: '圈内返佣红包', scope: 'global', desc: '返佣到账 3,000 元。', effectKind: 'rebate' },
  { id: 'eye', tier: 3, name: '单标的天眼卡', scope: 'target', desc: '注入 8% 利好催化，揭示本周余下走势。', effectKind: 'catalyst' },
  { id: 'double', tier: 3, name: '2x免息杠杆卡', scope: 'target', desc: '下一笔该标的 2x 多单持有期免融资息。', effectKind: 'freeDouble' },
  { id: 'credit', tier: 3, name: 'CLO排雷报告', scope: 'target', desc: '查明本周固收减记安排，揭示实际方向。', effectKind: 'creditIntel' },
  { id: 'discount', tier: 4, name: '85折大宗扫货令', scope: 'target', desc: '下次买入该标的按市价 85 折成交。', effectKind: 'discount' },
  { id: 'snipe', tier: 4, name: '做空狙击令', scope: 'target', desc: '立即注入 9% 利空催化。', effectKind: 'bear' },
  { id: 'down', tier: 4, name: '房产首付直降券', scope: 'target', desc: '目标房产首付比例减少 10 个百分点，余款按揭。', effectKind: 'lowDown' },
  { id: 'cycle', tier: 5, name: '宏观周期天眼', scope: 'global', desc: '揭晓下一周期及切换月份。', effectKind: 'macroIntel' },
  { id: 'dividend', tier: 5, name: '私募分红横财', scope: 'global', desc: '现金分红到账 60,000 元。', effectKind: 'dividend' },
  { id: 'shield', tier: 5, name: '月度熔断护盾', scope: 'global', desc: '本月首次触发强平时全额返还该仓保证金。', effectKind: 'shield' },
  { id: 'triple', tier: 6, name: '传奇3x免息杠杆卡', scope: 'target', desc: '下一笔该标的 3x 多单持有期免融资息。', effectKind: 'freeTriple' },
  { id: 'half', tier: 6, name: '世纪半价捡漏令', scope: 'target', desc: '下一笔目标卡牌或画作半价成交。', effectKind: 'halfPrice' },
  { id: 'fortune', tier: 6, name: '股神封神分红', scope: 'global', desc: '现金分红到账 300,000 元。', effectKind: 'fortune' },
] as const
export type ItemId = typeof cards[number]['id']
