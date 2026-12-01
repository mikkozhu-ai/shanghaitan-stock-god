
import type { ContactId } from '../types/game'

export const contacts = [
  { id: 'laolu', name: '老陆', initials: '陆', role: '陆家嘴 · 私募老法师', detail: '研判下周大类资产强弱。好感 Lv.3 起，融资周息降至 1.4%。' },
  { id: 'lin', name: '林总监', initials: '林', role: '外滩源 · 外资投行', detail: '提供海外股票、大宗与数字币研报，交易列表同步标记方向。' },
  { id: 'zhang', name: '张哥', initials: '张', role: '张江科学城 · 产研专家', detail: '追踪沪深 A 股的产业订单、业绩与主力资金。' },
  { id: 'shen', name: '沈先生', initials: '沈', role: '静安 · 古玩拍卖掌眼', detail: '评估藏品真伪，提高下周拍卖利好概率与估值预期。' },
] as const
export const contactById = Object.fromEntries(contacts.map(contact => [contact.id, contact])) as
  Record<ContactId, typeof contacts[number]>
