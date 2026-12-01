import type { StockId } from '../types/game'

export const newsTemplates: Record<StockId, { up: string; down: string }> = {
  '600601': { up: '真空器件厂接到一笔急单，电子车间已加开夜班', down: '进口器件压价，电子厂新订单暂缓落笔' },
  '600602': { up: '金柜前排起长队，老字号节庆备货提前告罄', down: '金饰批发走淡，老字号下调本月进货预期' },
  '600603': { up: '隔江传来开工炮，浦东一批基建项目加速到位', down: '江东工地暂缓招标，施工款拨付延期' },
  '600604': { up: '纱厂拿下外贸订单，十几箱样衣今晨装船', down: '外贸买家重议汇率，几张纺织订单撤回' },
  '600605': { up: '外滩几处优质物业完成签约，大户席位交投活跃', down: '洋行融资谈判破裂，外滩地产圈骤然降温' },
  '600606': { up: '市内医院新增采购，申江药厂调高出货计划', down: '医药采购延后，药厂渠道库存开始上升' },
}

export function moodHeadline(mood: number) {
  if (mood > .01) return { title: '西康路人气回暖', detail: '营业部开门前已排起长队，增量资金有望入场。', label: '偏多' }
  if (mood < -.01) return { title: '资金面露出寒意', detail: '拆借趋紧，高弹性题材面临抛压，防御板块受关注。', label: '偏空' }
  return { title: '沪上交投分化', detail: '营业部多空各执一词，行业消息比大盘风向更值得留意。', label: '震荡' }
}
