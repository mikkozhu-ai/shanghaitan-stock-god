import fs from 'node:fs'
import path from 'node:path'
import ExcelJS from 'exceljs'
import { CAREER_TIERS, SIDE_HUSTLES } from '../src/content/career'
import { cityEvents } from '../src/content/cityEvents'
import { commissionTemplates } from '../src/content/commissions'
import { HOSTESS_TIERS, hostesses } from '../src/content/hostesses'
import { systemMailTemplates } from '../src/content/mailTemplates'
import { origins } from '../src/content/origins'
import { districts, equipment, equipmentSets, venues } from '../src/content/places'
import { roster } from '../src/content/roster'
import { statUnlocks } from '../src/content/statUnlocks'
import { hiddenDistrictVenues, weekendSpecialPool } from '../src/content/weekendSpecials'
import { BORDER_THIN, FILLS, XLSX_PATH, styleSheet, type SheetColSpec } from './contentXlsxMeta'
import { addStrollAndKtvSheets } from './exportSheetsA'
import { addCharactersAndMailSheets } from './exportSheetsB'

async function main() {
  const wb = new ExcelJS.Workbook()
  wb.creator = '上海滩股神内容导出器'
  wb.created = new Date()

  const wsGuide = wb.addWorksheet('00_使用说明')
  const guideCols: SheetColSpec[] = [
    { header: '工作表名称', key: 'sheet', width: 22, role: 'readonly' },
    { header: '对应源码文件', key: 'file', width: 32, role: 'readonly' },
    { header: '当前行数', key: 'rows', width: 12, role: 'number' },
    { header: '内容说明', key: 'desc', width: 42, role: 'text' },
    { header: '导回生效方式', key: 'sync', width: 34, role: 'note' },
  ]
  const guideRows = [
    { sheet: '【颜色图例】浅灰列', file: '只读 ID / 逻辑标识', rows: '', desc: '程序主键或内部枚举，请勿修改（改名请改中文名称列）', sync: '保持原样' },
    { sheet: '【颜色图例】白/淡灰列', file: '可编辑中文文案', rows: '', desc: '标题、描述、选项文字、对话反馈等，随意修改', sync: '运行 npm run content:import 自动生效' },
    { sheet: '【颜色图例】淡黄列', file: '可编辑数值参数', rows: '', desc: '价格、精力、经验、薪资、现金、门槛、概率等', sync: '运行 npm run content:import 自动生效' },
    { sheet: '【颜色图例】淡紫列', file: '机制修改备注', rows: '', desc: '若想改动城市事件或人物被动的底层逻辑，在此写需求', sync: '发给我联动同步 sim/ 代码' },
    { sheet: '【颜色图例】琥珀黄格', file: '现有文案与数值不一致提醒', rows: '', desc: '已自动标出旧代码里按钮文案与实际收益不符的条目', sync: '修改文案或五维数值即可自动拉齐' },
    { sheet: '【颜色图例】浅绿行', file: '高阶人物羁绊预留空行', rows: '', desc: '另外 18 位高阶人物的 Lv.2~5 模板；填了标题和正文就导入，留空自动跳过', sync: '填完运行 content:import 即生效' },
    { sheet: '01_逛逛_城区', file: 'src/content/places.ts', rows: districts.length, desc: '6 大城区名称、气质标签、地图坐标', sync: '一键自动导回' },
    { sheet: '02_逛逛_场所', file: 'places.ts / weekendSpecials.ts', rows: venues.length + hiddenDistrictVenues.length, desc: '18 个常规场所 + 6 个熟络隐藏场所的费用/精力/五维经验/限次/描述', sync: '一键自动导回' },
    { sheet: '03_逛逛_装备', file: 'src/content/places.ts', rows: equipment.length, desc: '12 件装备名称、售价、五维加成', sync: '一键自动导回' },
    { sheet: '04_逛逛_装备套装', file: 'src/content/places.ts', rows: equipmentSets.length, desc: '4 套装备名称与套装效果说明', sync: '一键自动导回（改数值请写备注）' },
    { sheet: '05_逛逛_周末特色', file: 'src/content/weekendSpecials.ts', rows: weekendSpecialPool.length, desc: '12 个周末特色活动标题、角标、描述、效果类型', sync: '一键自动导回' },
    { sheet: '06_逛逛_城市事件', file: 'content/cityEvents.ts + sim/cityEvents.ts', rows: cityEvents.length * 2, desc: '18 个城区偶发事件（每选项 1 行），含实际代码结算与反馈文案对照', sync: '文案/精力/现金自动导回；改机制写备注交我联动' },
    { sheet: '07_商K_档位配置', file: 'src/content/hostesses.ts', rows: HOSTESS_TIERS.length, desc: '商K 5 档台费、局数、经验、说明文案与 AI 性格区间', sync: '一键自动导回' },
    { sheet: '08_商K_陪侍名录', file: 'src/content/hostesses.ts', rows: hostesses.length, desc: '50 位商K陪侍姓名与品级档位', sync: '一键自动导回' },
    { sheet: '09_人物_开局出身', file: 'src/content/origins.ts', rows: Object.keys(origins).length, desc: '6 大出身年龄、卖点、现金/月薪/生活费/房租/佣金/五维/初始人脉', sync: '一键自动导回' },
    { sheet: '10_人物_36人参数', file: 'src/content/roster.ts', rows: roster.length, desc: '36 位人物姓名、品级、身份、城区、解锁门槛、被动说明、来信主题', sync: '文案与门槛自动导回；改被动逻辑写备注' },
    { sheet: '11_人物_五维解锁', file: 'src/content/statUnlocks.ts', rows: statUnlocks.length, desc: '五维 25/50/75/100 共 20 档阶梯解锁文案', sync: '一键自动导回（改机制请备注）' },
    { sheet: '12_人物_职级阶梯', file: 'src/content/career.ts', rows: CAREER_TIERS.length, desc: '5 阶职级称号、晋升门槛、月津贴、圈层开销、道具额度倍率', sync: '一键自动导回' },
    { sheet: '13_人物_应急打工', file: 'src/content/career.ts', rows: SIDE_HUSTLES.length, desc: '3 项月结应急打工名称、基础报酬、精力/体力/声望消耗与说明', sync: '一键自动导回' },
    { sheet: '14_来信_系统通用来信', file: 'src/content/mailTemplates.ts', rows: systemMailTemplates.reduce((s, t) => s + t.choices.length, 0), desc: '开局老朋友/初次结识/线索来信/引荐私函的标题、正文、选项与收益', sync: '一键自动导回' },
    { sheet: '15_来信_人物委托', file: 'src/content/commissions.ts', rows: commissionTemplates.length, desc: '10 个限时人物委托的文案、目标条件、期限与全套奖励参数', sync: '一键自动导回' },
    { sheet: '16_来信_羁绊剧情', file: 'src/content/bonds.ts', rows: roster.length * 4 * 2, desc: '36 位人物 × Lv.2~5 × 双选项（已含现有 72 段 + 18 高阶人物预留空白，支持多属性）', sync: '一键自动导回' },
    { sheet: '17_文案_约见与传闻', file: 'src/content/rumorLines.ts', rows: 0, desc: '各品级约见开场白、传闻可信度开头、平静期台词、涨跌幅度与时间词', sync: '一键自动导回' },
  ]
  wsGuide.columns = guideCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  guideRows.forEach(r => wsGuide.addRow(r))

  addStrollAndKtvSheets(wb)
  const { rumorCount, mismatchCount } = addCharactersAndMailSheets(wb)

  wsGuide.getRow(wsGuide.rowCount).getCell('rows').value = rumorCount
  styleSheet(wsGuide, guideCols, (r) => {
    if (r === 2) return { groupAlt: false }
    if (r === 6) return { warn: true }
    if (r === 7) return { blank: true }
    return { groupAlt: r % 2 === 1 }
  })
  wsGuide.getRow(2).getCell(1).fill = FILLS.readonly
  wsGuide.getRow(3).getCell(1).fill = FILLS.text
  wsGuide.getRow(4).getCell(1).fill = FILLS.number
  wsGuide.getRow(5).getCell(1).fill = FILLS.note
  wsGuide.getRow(6).getCell(1).fill = FILLS.warn
  wsGuide.getRow(7).getCell(1).fill = FILLS.blank
  wsGuide.getRow(1).border = BORDER_THIN

  const outAbs = path.resolve(XLSX_PATH)
  fs.mkdirSync(path.dirname(outAbs), { recursive: true })
  await wb.xlsx.writeFile(outAbs)
  console.log(`已导出内容配置总表：${outAbs}`)
  console.log(`工作表数：${wb.worksheets.length} | 自动检测出羁绊文案/数值不一致：${mismatchCount} 处`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
