import fs from 'node:fs'
import path from 'node:path'
import ExcelJS from 'exceljs'
import { XLSX_PATH } from './contentXlsxMeta'
import { importCityEvents, importHostesses, importPlacesAndWeekend } from './importWritersA'
import { importBondsAndRumorLines, importGrowthAndCareer, importMailsAndCommissions, importOrigins, importRoster } from './importWritersB'

async function main() {
  const inputPath = path.resolve(process.argv[2] ?? XLSX_PATH)
  if (!fs.existsSync(inputPath)) {
    throw new Error(`找不到 Excel 文件：${inputPath}`)
  }

  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(inputPath)

  const notes: string[] = []
  importPlacesAndWeekend(wb, notes)
  importCityEvents(wb, notes)
  importHostesses(wb)
  importOrigins(wb)
  importRoster(wb, notes)
  importGrowthAndCareer(wb, notes)
  importMailsAndCommissions(wb)
  const { bondCount } = importBondsAndRumorLines(wb)

  console.log(`回导成功！来源：${inputPath}`)
  console.log(`已同步 12 份 src/content/*.ts 文件（羁绊剧情有效段数：${bondCount} 段）`)
  if (notes.length) {
    console.log('\n检测到以下【机制/收益修改备注】，请同步检查对应的 sim/ 逻辑：')
    for (const n of notes) console.log('  - ' + n)
  } else {
    console.log('未检测到需手动联动 sim/ 的机制修改备注。')
  }
}

main().catch((err) => {
  console.error('回导失败：', err)
  process.exit(1)
})
