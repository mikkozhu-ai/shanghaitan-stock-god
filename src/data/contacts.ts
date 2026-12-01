import type { ContactId } from '../types/game'

export const contacts = [
  { id: 'uncle', name: '爷叔', role: '西康路老法师', glyph: '叔', color: '#d4a56f', fee: 200, action: '请教大势', detail: '看清明日大盘。好感升到 Lv.3，配资日息降至 1.0%。' },
  { id: 'li', name: '李老板', role: '至真园老板娘', glyph: '李', color: '#da827a', fee: 600, action: '至真园宴请', detail: '包厢里有一条个股风声，可信度可达 95%。' },
  { id: 'qiang', name: '红马甲阿强', role: '交易厅线人', glyph: '强', color: '#ed9b75', fee: 300, action: '扫描主力', detail: '盯两只股票的大单，分辨吸筹、拉升和派发。' },
  { id: 'kid', name: '报童小宁波', role: '弄堂百事通', glyph: '宁', color: '#91bcaa', fee: 100, action: '打听风声', detail: '七成把握的行业风声。认购日还能帮你排队。' },
] as const

export const contactById = Object.fromEntries(contacts.map(contact => [contact.id, contact])) as Record<ContactId, typeof contacts[number]>
