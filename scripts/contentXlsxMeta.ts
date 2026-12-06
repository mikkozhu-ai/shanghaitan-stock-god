import type ExcelJS from 'exceljs'
import type { BondChoice } from '../src/content/bonds'
import type { FiveStats, Stat } from '../src/content/places'

export const XLSX_PATH = 'docs/内容配置总表.xlsx'

export const TIER_CN: Record<string, string> = {
  red: '红卡',
  gold: '金卡',
  purple: '紫卡',
  blue: '蓝卡',
  normal: '普卡',
}

export const DISTRICT_CN: Record<string, string> = {
  bund: '外滩',
  lujiazui: '陆家嘴',
  jingan: '静安寺',
  wutong: '梧桐区',
  zhangjiang: '张江',
  qiantan: '前滩',
}

export const STAT_CN: Record<Stat, string> = {
  background: '背景',
  ability: '能力',
  wealth: '财力',
  charm: '魅力',
  vitality: '体力',
}

export type ColRole = 'readonly' | 'text' | 'number' | 'note' | 'warn'

export interface SheetColSpec {
  header: string
  key: string
  width: number
  role: ColRole
}

export const FILLS = {
  header: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF1B3B2F' } },
  readonly: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFEEF2F5' } },
  readonlyAlt: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFE5EBF0' } },
  text: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFFFFFFF' } },
  textAlt: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFF7F9FB' } },
  number: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFFFFDF2' } },
  numberAlt: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFFAF6E4' } },
  note: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFF5F3FF' } },
  warn: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFFEF3C7' } },
  blank: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFF3F7F4' } },
}

export const BORDER_THIN: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFD6DCE2' } },
  bottom: { style: 'thin', color: { argb: 'FFD6DCE2' } },
  left: { style: 'thin', color: { argb: 'FFD6DCE2' } },
  right: { style: 'thin', color: { argb: 'FFD6DCE2' } },
}

export function styleSheet(
  ws: ExcelJS.Worksheet,
  cols: readonly SheetColSpec[],
  rowMeta?: (rowIndex: number) => { groupAlt?: boolean; blank?: boolean; warn?: boolean },
) {
  ws.views = [{ state: 'frozen', ySplit: 1 }]
  ws.columns = cols.map(c => ({ header: c.header, key: c.key, width: c.width }))

  const headerRow = ws.getRow(1)
  headerRow.height = 28
  headerRow.eachCell((cell) => {
    cell.fill = FILLS.header
    cell.font = { name: 'Microsoft YaHei', size: 10, bold: true, color: { argb: 'FFF4E7C1' } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = BORDER_THIN
  })

  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return
    const meta = rowMeta?.(rowNumber) ?? {}
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const spec = cols[colNumber - 1]
      if (!spec) return
      cell.border = BORDER_THIN
      cell.font = {
        name: 'Microsoft YaHei',
        size: 10,
        color: { argb: spec.role === 'readonly' ? 'FF475569' : 'FF111827' },
      }
      cell.alignment = {
        vertical: 'middle',
        horizontal: spec.role === 'number' ? 'right' : 'left',
        wrapText: true,
      }
      if (meta.warn && (spec.role === 'warn' || spec.key === 'label')) {
        cell.fill = FILLS.warn
      } else if (meta.blank) {
        cell.fill = spec.role === 'readonly' ? FILLS.readonly : FILLS.blank
      } else if (spec.role === 'readonly') {
        cell.fill = meta.groupAlt ? FILLS.readonlyAlt : FILLS.readonly
      } else if (spec.role === 'number') {
        cell.fill = meta.groupAlt ? FILLS.numberAlt : FILLS.number
      } else if (spec.role === 'note') {
        cell.fill = FILLS.note
      } else if (spec.role === 'warn') {
        cell.fill = FILLS.text
      } else {
        cell.fill = meta.groupAlt ? FILLS.textAlt : FILLS.text
      }
    })
  })
}

/** 从 src/sim/cityEvents.ts 逐条摘录的真实代码结算说明与反馈文案，供策划核对与改机制备注 */
export const CITY_EVENT_CODE_LOGIC: Record<string, { logic: string; outcome: string }> = {
  'bund_wallet:police': {
    logic: '声望 +3（上限 100）',
    outcome: '交还巡警，声望 +3',
  },
  'bund_wallet:contact': {
    logic: '50% 概率结识一位符合条件的未结识紫卡人物；否则得现金 ¥2,000',
    outcome: '失主感激相邀，结识紫卡人物 {name} / 失主送上 ¥2,000 谢礼',
  },
  'bund_note:take': {
    logic: '从 [cn1, cn3, cn6, cn10, gl7, gl11] 随机选 1 标的，发 1 条普卡级（2周）街头传闻',
    outcome: '收下纸条，获传闻：{tag}',
  },
  'bund_note:decline': {
    logic: '背景经验 +4',
    outcome: '克制守矩，背景经验 +4',
  },
  'bund_singer:drink': {
    logic: '花费 ¥800；魅力经验 +8',
    outcome: '相谈甚欢，魅力经验 +8',
  },
  'bund_singer:leave': {
    logic: '无任何变动',
    outcome: '{title} · 无事发生',
  },
  'ljz_badge:return': {
    logic: '声望 +3（上限 100）',
    outcome: '归还工牌，声望 +3',
  },
  'ljz_badge:sneak': {
    logic: '从 [cn1, cn5, cn10, fi5, fi7, gl2] 优先挑 2 周内有事件的标的发蓝卡级风声；20% 概率被识破声望 −5',
    outcome: '顺利听到内场风声：{tag} / 拿到风声（{tag}），但出门被安保识破，声望 −5',
  },
  'ljz_ma:eavesdrop': {
    logic: '从 [cn10, cn11, gl7, cn5] 随机挑 1 标的发普卡级（2周）并购传闻',
    outcome: '记下只言片语：{tag}',
  },
  'ljz_ma:headphones': {
    logic: '能力经验 +4',
    outcome: '专注研读财报，能力经验 +4',
  },
  'ljz_headhunter:interview': {
    logic: '消耗 2 精力；标记本月薪资 +30%（salaryBonusMonth）',
    outcome: '面试拿到竞品报价，本月薪资 +30%',
  },
  'ljz_headhunter:decline': {
    logic: '无任何变动',
    outcome: '{title} · 无事发生',
  },
  'ja_queue:queue': {
    logic: '消耗 1 精力；下一件装备 85 折（gearDiscount = 0.85）',
    outcome: '拿到品牌预留凭证，下一件装备享 85 折',
  },
  'ja_queue:scalper': {
    logic: '花费 ¥3,000；直接获得静安寺未持有的第 1 件装备及属性加成；若已集齐则声望 +3',
    outcome: '黄牛交货，直接入手 {gear} / 静安寺装备已集齐，转手加价转出，声望 +3',
  },
  'ja_lot:read': {
    logic: '50% 上上签（下次商K/牌局保底对子 incensePity）；50% 下下签（下一笔交易免佣 perks.fee=global）',
    outcome: '抽得上上签：下次商K/牌局保底对子 / 抽得下下签“破财消灾”：下一笔交易免手续费',
  },
  'ja_lot:skip': {
    logic: '无任何变动',
    outcome: '{title} · 无事发生',
  },
  'ja_press:accept': {
    logic: '声望 +6；若有持仓，市值最大的重仓标的加 1 周 ±3%（50%涨/50%跌）probe 波动',
    outcome: '专访刊出，声望 +6；重仓 {asset} 下周引发关注波动',
  },
  'ja_press:decline': {
    logic: '无任何变动',
    outcome: '{title} · 无事发生',
  },
  'wt_rent:fix': {
    logic: '消耗 1 精力；本月房租减 ¥500（rentDelta -= 500）',
    outcome: '修好水管，方姨乐呵着免了本月 ¥500 房租',
  },
  'wt_rent:argue': {
    logic: '50% 房租不变；50% 本月房租 +¥300',
    outcome: '据理力争，本月房租维持原价 / 没说服方姨，本月房租多交 ¥300',
  },
  'wt_painting:buy': {
    logic: '花费 ¥1,500；30% 概率获真迹并按 al10 当前价 10% 立即兑现现金；70% 仿品无回报',
    outcome: '竟是民国真迹！画廊当场以 ¥{payout} 收购 / 拿回去细看是仿品，权当交了学费',
  },
  'wt_painting:walk': {
    logic: '无任何变动',
    outcome: '{title} · 无事发生',
  },
  'wt_chess:play': {
    logic: '消耗 1 精力；背景经验 +6；20% 概率在满足顾秉诚(r01)门槛且未结识时直接结识',
    outcome: '棋局得老先生赏识，结识红卡人物 顾秉诚！ / 与老先生对弈一盘，背景经验 +6',
  },
  'wt_chess:decline': {
    logic: '无任何变动',
    outcome: '{title} · 无事发生',
  },
  'zj_canteen:treat': {
    logic: '花费 ¥60；50% 宇腾(cn5) / 50% 英伟达系(gl2)，发蓝卡级（2周）传闻',
    outcome: '工程师透了句实话：{tag}',
  },
  'zj_canteen:eat': {
    logic: '体力经验 +2',
    outcome: '踏实吃完午饭，体力经验 +2',
  },
  'zj_angel:invest': {
    logic: '花费 ¥50,000；挂入延迟投资队列，12 周后 10% 概率 8 倍回报（¥400,000），90% 归零并发来信',
    outcome: '签下 ¥5 万天使投资协议，12 周后见分晓',
  },
  'zj_angel:decline': {
    logic: '无任何变动',
    outcome: '{title} · 无事发生',
  },
  'zj_subway:taxi': {
    logic: '花费 ¥120；无其他变动',
    outcome: '打车顺利回城，保存了精力',
  },
  'zj_subway:walk': {
    logic: '体力经验 +4；当前精力 −1（最低 0）',
    outcome: '走回市区，体力经验 +4，精力 −1',
  },
  'qt_tennis:match': {
    logic: '消耗 1 精力；75% 结识 1 位符合条件的前滩未结识人物；否则随机 1 位前滩熟人亲密 +1；再否则体力 +6',
    outcome: '三盘激战结缘，结识前滩人物 {name} / 球场切磋加温，与 {name} 亲密度 +1 / 酣畅三盘，体力经验 +6',
  },
  'qt_tennis:leave': {
    logic: '无任何变动',
    outcome: '{title} · 无事发生',
  },
  'qt_run:join': {
    logic: '当月精力上限 +1（extraEnergyMonth）且立刻回复 1 点精力',
    outcome: '加入滨江跑团，本月精力上限 +1',
  },
  'qt_run:solo': {
    logic: '体力经验 +5',
    outcome: '独自完成沿江慢跑，体力经验 +5',
  },
  'qt_museum:stay': {
    logic: '消耗 1 精力；魅力经验 +6 且 背景经验 +6',
    outcome: '听完压轴导览，魅力经验 +6 · 背景经验 +6',
  },
  'qt_museum:leave': {
    logic: '无任何变动',
    outcome: '{title} · 无事发生',
  },
}

/** 合并 BondChoice 中的单属性与多属性为统一五维对象 */
export function mergeBondStats(c: BondChoice): Partial<FiveStats> {
  const out: Partial<FiveStats> = { ...(c.stats ?? {}) }
  if (c.stat && c.statXp) {
    out[c.stat] = (out[c.stat] ?? 0) + c.statXp
  }
  return out
}

/** 自动检测羁绊选项文案与真实数值之间的不一致 */
export function detectBondMismatch(c: BondChoice): string {
  const stats = mergeBondStats(c)
  const issues: string[] = []
  const statPairs: [Stat, string][] = [
    ['background', '背景'],
    ['ability', '能力'],
    ['wealth', '财力'],
    ['charm', '魅力'],
    ['vitality', '体力'],
  ]
  for (const [k, cn] of statPairs) {
    const m = c.label.match(new RegExp(`${cn}\\s*\\+?(\\d+)`))
    const actual = stats[k] ?? 0
    if (m && Number(m[1]) !== actual) {
      issues.push(`文案写${cn}+${m[1]}，实际为${actual}`)
    }
  }
  const repM = c.label.match(/声望\s*\+?(\d+)/)
  if (repM && Number(repM[1]) !== (c.reputation ?? 0)) {
    issues.push(`文案写声望+${repM[1]}，实际为${c.reputation ?? 0}`)
  } else if (!repM && (c.reputation ?? 0) > 0 && issues.length > 0) {
    issues.push(`代码实际给了声望+${c.reputation}（文案未写）`)
  }
  return issues.join('；')
}
