import fs from 'node:fs'
import type ExcelJS from 'exceljs'

export function cellStr(row: ExcelJS.Row, colIdx: number): string {
  const v = row.getCell(colIdx).value
  if (v === null || v === undefined) return ''
  if (typeof v === 'object' && 'richText' in v && Array.isArray(v.richText)) {
    return v.richText.map(t => t.text).join('').trim()
  }
  if (typeof v === 'object' && 'result' in v) return String(v.result ?? '').trim()
  return String(v).trim()
}

export function cellNum(row: ExcelJS.Row, colIdx: number, fallback = 0): number {
  const s = cellStr(row, colIdx)
  if (s === '') return fallback
  const n = Number(s)
  if (!Number.isFinite(n)) throw new Error(`第 ${row.number} 行第 ${colIdx} 列不是有效数字: "${s}"`)
  return n
}

export function cellOptNum(row: ExcelJS.Row, colIdx: number): number | undefined {
  const s = cellStr(row, colIdx)
  if (s === '') return undefined
  const n = Number(s)
  if (!Number.isFinite(n)) throw new Error(`第 ${row.number} 行第 ${colIdx} 列不是有效数字: "${s}"`)
  return n
}

export function q(s: string): string {
  return `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n')}'`
}

export function replaceBlock(src: string, startMarker: string, endMarker: string, replacement: string, label: string): string {
  const start = src.indexOf(startMarker)
  if (start < 0) throw new Error(`找不到区块起始标记 (${label}): ${startMarker}`)
  const end = src.indexOf(endMarker, start)
  if (end < 0) throw new Error(`找不到区块结束标记 (${label}): ${endMarker}`)
  return src.slice(0, start) + replacement + src.slice(end + endMarker.length)
}

export function formatStatsObj(stats: Record<string, number | undefined>): string {
  const entries = Object.entries(stats).filter(([, v]) => v !== undefined && v !== 0)
  if (!entries.length) return '{}'
  return `{ ${entries.map(([k, v]) => `${k}: ${v}`).join(', ')} }`
}

function formatVenueLine(row: ExcelJS.Row): string {
  const id = cellStr(row, 2)
  const districtId = cellStr(row, 3)
  const kind = cellStr(row, 5)
  const name = cellStr(row, 6)
  const price = cellNum(row, 7)
  const energy = cellNum(row, 8)
  const xp = formatStatsObj({
    background: cellOptNum(row, 9),
    ability: cellOptNum(row, 10),
    wealth: cellOptNum(row, 11),
    charm: cellOptNum(row, 12),
    vitality: cellOptNum(row, 13),
  })
  const recover = cellNum(row, 14)
  const encounterMul = cellNum(row, 15)
  const nightOnly = cellStr(row, 16).toUpperCase() === 'TRUE'
  const limit = cellStr(row, 17)
  const reqNetWorth = cellOptNum(row, 18)
  const reqAbility = cellOptNum(row, 19)
  const minTier = cellStr(row, 20)
  const shopId = cellStr(row, 21)
  const special = cellStr(row, 22)
  const effectDesc = cellStr(row, 23)
  const stylePlace = cellStr(row, 24)

  const parts = [
    `id: ${q(id)}`,
    `districtId: ${q(districtId)}`,
    `kind: ${q(kind)}`,
    `name: ${q(name)}`,
    `price: ${price}`,
    `energy: ${energy}`,
    `xp: ${xp}`,
    `recover: ${recover}`,
    `encounterMul: ${encounterMul}`,
  ]
  if (nightOnly) parts.push('nightOnly: true')
  if (limit) parts.push(`limit: ${q(limit)}`)
  if (reqNetWorth !== undefined || reqAbility !== undefined) {
    const reqParts: string[] = []
    if (reqNetWorth !== undefined) reqParts.push(`netWorth: ${reqNetWorth}`)
    if (reqAbility !== undefined) reqParts.push(`ability: ${reqAbility}`)
    parts.push(`require: { ${reqParts.join(', ')} }`)
  }
  if (minTier) parts.push(`minTier: ${q(minTier)}`)
  if (shopId) parts.push(`shopId: ${q(shopId)}`)
  if (special) parts.push(`special: ${q(special)}`)
  parts.push(`effectDesc: ${q(effectDesc)}`)
  parts.push(`stylePlace: ${q(stylePlace)}`)
  return `  { ${parts.join(', ')} },`
}

export function importPlacesAndWeekend(wb: ExcelJS.Workbook, notes: string[]) {
  // 1) places.ts: districts, equipment, equipmentSets, regular venues
  const placesPath = 'src/content/places.ts'
  let placesSrc = fs.readFileSync(placesPath, 'utf8')

  const wsDist = wb.getWorksheet('01_逛逛_城区')!
  const distLines: string[] = []
  wsDist.eachRow((row, i) => {
    if (i === 1) return
    const id = cellStr(row, 1)
    if (!id) return
    distLines.push(`  { id: ${q(id)}, name: ${q(cellStr(row, 2))}, vibe: ${q(cellStr(row, 3))}, scene: scenes.${id}.src, mapPos: { x: ${cellNum(row, 4)}, y: ${cellNum(row, 5)} } },`)
  })
  placesSrc = replaceBlock(
    placesSrc,
    'export const districts: readonly District[] = [',
    '] as const',
    `export const districts: readonly District[] = [\n${distLines.join('\n')}\n] as const`,
    'places.districts',
  )

  const wsGear = wb.getWorksheet('03_逛逛_装备')!
  const gearLines: string[] = []
  wsGear.eachRow((row, i) => {
    if (i === 1) return
    const id = cellStr(row, 1)
    if (!id) return
    const bonus = formatStatsObj({
      background: cellOptNum(row, 6),
      ability: cellOptNum(row, 7),
      wealth: cellOptNum(row, 8),
      charm: cellOptNum(row, 9),
      vitality: cellOptNum(row, 10),
    })
    gearLines.push(`  gear(${q(id)}, ${q(cellStr(row, 4))}, ${cellNum(row, 5)}, ${bonus}, ${q(cellStr(row, 2))}, ${q(cellStr(row, 3))}),`)
  })
  placesSrc = replaceBlock(
    placesSrc,
    'export const equipment: readonly Equipment[] = [',
    '] as const',
    `export const equipment: readonly Equipment[] = [\n${gearLines.join('\n')}\n] as const`,
    'places.equipment',
  )

  const wsSets = wb.getWorksheet('04_逛逛_装备套装')!
  const setLines: string[] = []
  wsSets.eachRow((row, i) => {
    if (i === 1) return
    const id = cellStr(row, 1)
    if (!id) return
    const items = cellStr(row, 3).split(/[,，]/).map(s => s.trim()).filter(Boolean)
    setLines.push(`  { id: ${q(id)}, name: ${q(cellStr(row, 4))}, shopId: ${q(cellStr(row, 2))}, items: [${items.map(q).join(', ')}], desc: ${q(cellStr(row, 5))} },`)
    const note = cellStr(row, 6)
    if (note) notes.push(`[装备套装 ${id}] ${note}`)
  })
  placesSrc = replaceBlock(
    placesSrc,
    'export const equipmentSets: readonly EquipmentSet[] = [',
    '] as const',
    `export const equipmentSets: readonly EquipmentSet[] = [\n${setLines.join('\n')}\n] as const`,
    'places.equipmentSets',
  )

  const wsVenues = wb.getWorksheet('02_逛逛_场所')!
  const regularVenueLines: string[] = []
  const hiddenVenueLines: string[] = []
  wsVenues.eachRow((row, i) => {
    if (i === 1) return
    const source = cellStr(row, 1)
    const id = cellStr(row, 2)
    if (!id) return
    const line = formatVenueLine(row)
    if (source.includes('隐藏')) hiddenVenueLines.push(line)
    else regularVenueLines.push(line)
  })
  placesSrc = replaceBlock(
    placesSrc,
    'export const venues: readonly Venue[] = [',
    '] as const',
    `export const venues: readonly Venue[] = [\n${regularVenueLines.join('\n')}\n] as const`,
    'places.venues',
  )
  fs.writeFileSync(placesPath, placesSrc, 'utf8')

  // 2) weekendSpecials.ts
  const wkPath = 'src/content/weekendSpecials.ts'
  let wkSrc = fs.readFileSync(wkPath, 'utf8')
  const wsWk = wb.getWorksheet('05_逛逛_周末特色')!
  const wkLines: string[] = []
  wsWk.eachRow((row, i) => {
    if (i === 1) return
    const id = cellStr(row, 1)
    if (!id) return
    wkLines.push(`  { id: ${q(id)}, districtId: ${q(cellStr(row, 2))}, title: ${q(cellStr(row, 4))}, badge: ${q(cellStr(row, 5))}, desc: ${q(cellStr(row, 6))}, effect: ${q(cellStr(row, 7))} },`)
  })
  wkSrc = replaceBlock(
    wkSrc,
    'export const weekendSpecialPool: readonly WeekendSpecial[] = [',
    '] as const',
    `export const weekendSpecialPool: readonly WeekendSpecial[] = [\n${wkLines.join('\n')}\n] as const`,
    'weekendSpecials.pool',
  )
  wkSrc = replaceBlock(
    wkSrc,
    'export const hiddenDistrictVenues: readonly Venue[] = [',
    '] as const',
    `export const hiddenDistrictVenues: readonly Venue[] = [\n${hiddenVenueLines.join('\n')}\n] as const`,
    'weekendSpecials.hidden',
  )
  fs.writeFileSync(wkPath, wkSrc, 'utf8')
}

export function importCityEvents(wb: ExcelJS.Workbook, notes: string[]) {
  const ws = wb.getWorksheet('06_逛逛_城市事件')!
  interface EvAcc {
    id: string
    districtId: string
    title: string
    desc: string
    choices: { id: string; label: string; costText: string; energyCost?: number; cashCost?: number }[]
  }
  const map = new Map<string, EvAcc>()
  const order: EvAcc[] = []
  ws.eachRow((row, i) => {
    if (i === 1) return
    const eventId = cellStr(row, 1)
    if (!eventId) return
    let ev = map.get(eventId)
    if (!ev) {
      ev = {
        id: eventId,
        districtId: cellStr(row, 2),
        title: cellStr(row, 4),
        desc: cellStr(row, 5),
        choices: [],
      }
      map.set(eventId, ev)
      order.push(ev)
    }
    const choiceId = cellStr(row, 6)
    ev.choices.push({
      id: choiceId,
      label: cellStr(row, 7),
      energyCost: cellOptNum(row, 8),
      cashCost: cellOptNum(row, 9),
      costText: cellStr(row, 10),
    })
    const changeNote = cellStr(row, 13)
    if (changeNote) notes.push(`[城市事件 ${eventId}:${choiceId}] ${changeNote}`)
  })

  const blocks = order.map((ev) => {
    const cLines = ev.choices.map((c) => {
      const p = [`id: ${q(c.id)}`, `label: ${q(c.label)}`]
      if (c.costText) p.push(`costText: ${q(c.costText)}`)
      if (c.energyCost !== undefined) p.push(`energyCost: ${c.energyCost}`)
      if (c.cashCost !== undefined) p.push(`cashCost: ${c.cashCost}`)
      return `      { ${p.join(', ')} },`
    })
    return [
      '  {',
      `    id: ${q(ev.id)},`,
      `    districtId: ${q(ev.districtId)},`,
      `    title: ${q(ev.title)},`,
      `    desc: ${q(ev.desc)},`,
      '    choices: [',
      ...cLines,
      '    ],',
      '  },',
    ].join('\n')
  })

  const filePath = 'src/content/cityEvents.ts'
  let src = fs.readFileSync(filePath, 'utf8')
  src = replaceBlock(
    src,
    'export const cityEvents: readonly CityEventDef[] = [',
    '] as const',
    `export const cityEvents: readonly CityEventDef[] = [\n${blocks.join('\n')}\n] as const`,
    'cityEvents',
  )
  fs.writeFileSync(filePath, src, 'utf8')
}

export function importHostesses(wb: ExcelJS.Workbook) {
  const filePath = 'src/content/hostesses.ts'
  let src = fs.readFileSync(filePath, 'utf8')

  const wsTier = wb.getWorksheet('07_商K_档位配置')!
  const tierLines: string[] = []
  wsTier.eachRow((row, i) => {
    if (i === 1) return
    const tier = cellStr(row, 1)
    if (!tier) return
    const bg = cellOptNum(row, 8)
    const xpStr = bg ? `{ charm: ${cellNum(row, 7)}, background: ${bg} }` : `{ charm: ${cellNum(row, 7)} }`
    tierLines.push(
      `  { tier: ${q(tier)}, label: ${q(cellStr(row, 2))}, basePrice: ${cellNum(row, 3)}, rounds: ${cellNum(row, 4)}, minRewardTier: ${cellNum(row, 5)}, offerCount: ${cellNum(row, 6)}, xp: ${xpStr}, aiLabel: ${q(cellStr(row, 9))}, bluffRange: [${cellNum(row, 10)}, ${cellNum(row, 11)}], cautionRange: [${cellNum(row, 12)}, ${cellNum(row, 13)}] },`,
    )
  })
  src = replaceBlock(
    src,
    'export const HOSTESS_TIERS: readonly HostessTierConfig[] = [',
    '] as const',
    `export const HOSTESS_TIERS: readonly HostessTierConfig[] = [\n${tierLines.join('\n')}\n] as const`,
    'hostesses.tiers',
  )

  const wsList = wb.getWorksheet('08_商K_陪侍名录')!
  const rawLines: string[] = []
  wsList.eachRow((row, i) => {
    if (i === 1) return
    const id = cellStr(row, 1)
    if (!id) return
    rawLines.push(`  [${q(id)}, ${q(cellStr(row, 2))}, ${q(cellStr(row, 3))}],`)
  })
  src = replaceBlock(
    src,
    'const rawHostesses: readonly [string, string, NpcTier][] = [',
    '] as const',
    `const rawHostesses: readonly [string, string, NpcTier][] = [\n${rawLines.join('\n')}\n] as const`,
    'hostesses.raw',
  )
  fs.writeFileSync(filePath, src, 'utf8')
}
