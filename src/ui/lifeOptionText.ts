import type { LifeOption } from '../content/lifeLines/types'
const duration = (weeks?: number) => weeks ? '（'+weeks+'周）' : ''
const signed = (n:number) => (n>0?'+':'')+n.toLocaleString('zh-CN')
export function lifeOptionText(o: LifeOption) {
  const parts:string[]=[]
  if(o.cash) parts.push('现金'+signed(o.cash))
  if(o.severance) parts.push('补偿'+o.severance+'个月工资')
  if(o.unpaid) parts.push('停薪'+o.unpaid+'周')
  if(o.salary!==undefined) parts.push('工资×'+o.salary+duration(o.salaryWeeks))
  if(o.fixedPay) parts.push('按固定工资结算')
  if(o.december) parts.push('年终奖多'+o.december+'个月')
  if(o.living) parts.push('月生活费'+signed(o.living)+duration(o.livingWeeks))
  if(o.income) parts.push((o.incomeDelay?o.incomeDelay+'周后':'')+'每月收入'+signed(o.income)+(o.incomeMax?'至'+o.incomeMax:''))
  if(o.management) parts.push('月管理费为声望×'+o.management)
  if(o.capacity) parts.push('精力上限'+signed(o.capacity))
  if(o.recovery) parts.push('日回复'+signed(o.recovery)+duration(o.recoveryWeeks))
  if(o.ability) parts.push('能力经验'+signed(o.ability))
  if(o.charm) parts.push('魅力经验'+signed(o.charm))
  if(o.vitality) parts.push('体力经验'+signed(o.vitality))
  if(o.standing) parts.push('声望'+signed(o.standing))
  if(o.introduction) parts.push('认识一位普卡或蓝卡')
  if(o.crewFavor) parts.push('班底每人人情'+signed(o.crewFavor))
  if(o.settlement) {
    const [weeks,chance,min,max]=o.settlement
    parts.push(weeks+'周后'+Math.round(chance*100)+'%机会结算'+signed(min)+(min===max?'元':'至'+signed(max)+'元'))
  }
  return parts.join(' · ')
}
