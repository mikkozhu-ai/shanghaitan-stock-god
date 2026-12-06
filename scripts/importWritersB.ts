import fs from 'node:fs'
import type ExcelJS from 'exceljs'
import { cellNum, cellOptNum, cellStr, formatStatsObj, q, replaceBlock } from './importWritersA'

const ORIGIN_SCENE_EXPR: Record<string, string> = {
  heir: 'scenes.wutong.src',
  coder: 'scenes.qiantan.src',
  broker: 'scenes.bund.src',
  host: "placeScene('tea')",
  retiree: "placeScene('gallery')",
  prodigy: "placeScene('school')",
}

export function importOrigins(wb: ExcelJS.Workbook) {
  const ws = wb.getWorksheet('09_人物_开局出身')!
  const lines: string[] = []
  ws.eachRow((row, i) => {
    if (i === 1) return
    const id = cellStr(row, 1)
    if (!id) return
    const contacts = cellStr(row, 16).split(/[,，]/).map(s => s.trim()).filter(Boolean)
    const home = cellStr(row, 9)
    const homePart = home ? ` home: ${q(home)},` : ''
    const statsStr = `{ background: ${cellNum(row, 17)}, ability: ${cellNum(row, 18)}, wealth: ${cellNum(row, 19)}, charm: ${cellNum(row, 20)}, vitality: ${cellNum(row, 21)} }`
    lines.push(
      `  ${id}: { minAge: ${cellNum(row, 3)}, maxAge: ${cellNum(row, 4)}, defaultAge: ${cellNum(row, 5)}, ageNote: ${q(cellStr(row, 6))}, benefit: ${q(cellStr(row, 7))},`,
      `    stats: ${statsStr}, contacts: [${contacts.map(q).join(', ')}], name: ${q(cellStr(row, 2))}, cash: ${cellNum(row, 8)},${homePart} income: ${cellNum(row, 10)}, living: ${cellNum(row, 11)}, rent: ${cellNum(row, 12)}, fee: ${cellNum(row, 13)}, wind: ${q(cellStr(row, 14))}, swaps: ${cellNum(row, 15)},`,
      `    avatars: { m: '${id}_m', f: '${id}_f' }, scene: ${ORIGIN_SCENE_EXPR[id] ?? 'scenes.bund.src'} },`,
    )
  })
  const filePath = 'src/content/origins.ts'
  let src = fs.readFileSync(filePath, 'utf8')
  src = replaceBlock(
    src,
    'export const origins: Record<OriginId, Origin> = {',
    '\n}\nexport const allAvatars',
    `export const origins: Record<OriginId, Origin> = {\n${lines.join('\n')}\n}\nexport const allAvatars`,
    'origins',
  )
  fs.writeFileSync(filePath, src, 'utf8')
}

export function importRoster(wb: ExcelJS.Workbook, notes: string[]) {
  const ws = wb.getWorksheet('10_人物_36人参数')!
  const lines: string[] = []
  ws.eachRow((row, i) => {
    if (i === 1) return
    const id = cellStr(row, 1)
    if (!id) return
    const asset = cellStr(row, 7)
    const focus = cellStr(row, 8).split(/[,，]/).map(s => s.trim()).filter(Boolean)
    const unlockRaw = cellStr(row, 9) || '[{}]'
    // Validate JSON syntax cleanly
    const unlockParsed = JSON.parse(unlockRaw)
    const card = cellStr(row, 13)
    const args = [
      q(id), q(cellStr(row, 3)), q(cellStr(row, 4)), q(cellStr(row, 5)), q(cellStr(row, 6)),
      asset ? q(asset) : 'undefined',
      `[${focus.map(q).join(', ')}]`,
      JSON.stringify(unlockParsed),
      q(cellStr(row, 10)),
      q(cellStr(row, 11)),
      q(cellStr(row, 12)),
    ]
    if (card) args.push(q(card))
    lines.push(`  npc(${args.join(', ')}),`)
    const note = cellStr(row, 14)
    if (note) notes.push(`[人物 ${id} ${cellStr(row, 3)}] ${note}`)
  })
  const filePath = 'src/content/roster.ts'
  let src = fs.readFileSync(filePath, 'utf8')
  src = replaceBlock(
    src,
    'export const roster = [',
    '] as const',
    `export const roster = [\n${lines.join('\n')}\n] as const`,
    'roster',
  )
  fs.writeFileSync(filePath, src, 'utf8')
}

export function importGrowthAndCareer(wb: ExcelJS.Workbook, notes: string[]) {
  // statUnlocks.ts
  const wsU = wb.getWorksheet('11_人物_五维解锁')!
  const uLines: string[] = []
  wsU.eachRow((row, i) => {
    if (i === 1) return
    const id = cellStr(row, 1)
    if (!id) return
    uLines.push(`  { stat: ${q(cellStr(row, 2))}, threshold: ${cellNum(row, 4)}, id: ${q(id)}, label: ${q(cellStr(row, 5))}, detail: ${q(cellStr(row, 6))} },`)
    const note = cellStr(row, 7)
    if (note) notes.push(`[五维解锁 ${id}] ${note}`)
  })
  const uPath = 'src/content/statUnlocks.ts'
  let uSrc = fs.readFileSync(uPath, 'utf8')
  uSrc = replaceBlock(
    uSrc,
    'export const statUnlocks: readonly StatUnlock[] = [',
    '] as const',
    `export const statUnlocks: readonly StatUnlock[] = [\n${uLines.join('\n')}\n] as const`,
    'statUnlocks',
  )
  fs.writeFileSync(uPath, uSrc, 'utf8')

  // career.ts
  const cPath = 'src/content/career.ts'
  let cSrc = fs.readFileSync(cPath, 'utf8')
  const wsC = wb.getWorksheet('12_人物_职级阶梯')!
  const cLines: string[] = []
  wsC.eachRow((row, i) => {
    if (i === 1) return
    const title = cellStr(row, 2)
    if (!title) return
    cLines.push(
      `  { level: ${cellNum(row, 1)}, title: ${q(title)}, minAbility: ${cellNum(row, 3)}, minReputation: ${cellNum(row, 4)}, minContacts: ${cellNum(row, 5)}, monthlyBonus: ${cellNum(row, 6)}, circleUpkeep: ${cellNum(row, 7)}, cardCapMul: ${cellNum(row, 8)} },`,
    )
  })
  cSrc = replaceBlock(
    cSrc,
    'export const CAREER_TIERS: readonly CareerTier[] = [',
    '] as const',
    `export const CAREER_TIERS: readonly CareerTier[] = [\n${cLines.join('\n')}\n] as const`,
    'career.tiers',
  )

  const wsH = wb.getWorksheet('13_人物_应急打工')!
  const hLines: string[] = []
  wsH.eachRow((row, i) => {
    if (i === 1) return
    const id = cellStr(row, 1)
    if (!id) return
    hLines.push(
      '  {',
      `    id: ${q(id)},`,
      `    title: ${q(cellStr(row, 2))},`,
      `    costText: ${q(cellStr(row, 3))},`,
      `    basePay: ${cellNum(row, 4)},`,
      `    vitalityXpCost: ${cellNum(row, 5)},`,
      `    energyCost: ${cellNum(row, 6)},`,
      `    reputationCost: ${cellNum(row, 7)},`,
      `    desc: ${q(cellStr(row, 8))},`,
      '  },',
    )
  })
  cSrc = replaceBlock(
    cSrc,
    'export const SIDE_HUSTLES: readonly SideHustleDef[] = [',
    '] as const',
    `export const SIDE_HUSTLES: readonly SideHustleDef[] = [\n${hLines.join('\n')}\n] as const`,
    'career.sideHustles',
  )
  fs.writeFileSync(cPath, cSrc, 'utf8')
}

export function importMailsAndCommissions(wb: ExcelJS.Workbook) {
  // 14_来信_系统通用来信 -> mailTemplates.ts
  const wsM = wb.getWorksheet('14_来信_系统通用来信')!
  interface TplAcc {
    id: string; scene: string; titleTemplate: string; bodyTemplate: string; varsHint: string
    choices: { id: string; label: string; effect: string; value: number; requireCandidate: boolean }[]
  }
  const tplMap = new Map<string, TplAcc>()
  const tplOrder: TplAcc[] = []
  wsM.eachRow((row, i) => {
    if (i === 1) return
    const id = cellStr(row, 1)
    if (!id) return
    let t = tplMap.get(id)
    if (!t) {
      t = {
        id, scene: cellStr(row, 2), titleTemplate: cellStr(row, 3),
        bodyTemplate: cellStr(row, 4), varsHint: cellStr(row, 10), choices: [],
      }
      tplMap.set(id, t)
      tplOrder.push(t)
    }
    t.choices.push({
      id: cellStr(row, 5),
      label: cellStr(row, 6),
      effect: cellStr(row, 7),
      value: cellNum(row, 8),
      requireCandidate: cellStr(row, 9).toUpperCase() === 'TRUE',
    })
  })
  const tplBlocks = tplOrder.map((t) => {
    const cLines = t.choices.map((c) => {
      const p = [`id: ${q(c.id)}`, `label: ${q(c.label)}`, `effect: ${q(c.effect)}`, `value: ${c.value}`]
      if (c.requireCandidate) p.push('requireCandidate: true')
      return `      { ${p.join(', ')} },`
    })
    return [
      '  {',
      `    id: ${q(t.id)},`,
      `    scene: ${q(t.scene)},`,
      `    titleTemplate: ${q(t.titleTemplate)},`,
      `    bodyTemplate: ${q(t.bodyTemplate)},`,
      `    varsHint: ${q(t.varsHint)},`,
      '    choices: [',
      ...cLines,
      '    ],',
      '  },',
    ].join('\n')
  })
  const mPath = 'src/content/mailTemplates.ts'
  let mSrc = fs.readFileSync(mPath, 'utf8')
  mSrc = replaceBlock(
    mSrc,
    'export const systemMailTemplates: readonly SystemMailTemplate[] = [',
    '] as const',
    `export const systemMailTemplates: readonly SystemMailTemplate[] = [\n${tplBlocks.join('\n')}\n] as const`,
    'mailTemplates',
  )
  fs.writeFileSync(mPath, mSrc, 'utf8')

  // 15_来信_人物委托 -> commissions.ts
  const wsCm = wb.getWorksheet('15_来信_人物委托')!
  const cmBlocks: string[] = []
  wsCm.eachRow((row, i) => {
    if (i === 1) return
    const id = cellStr(row, 1)
    if (!id) return
    const rParts = [`label: ${q(cellStr(row, 11))}`]
    const cash = cellOptNum(row, 12); if (cash !== undefined) rParts.push(`cash: ${cash}`)
    const rcm = cellOptNum(row, 13); if (rcm !== undefined) rParts.push(`rentCutMonths: ${rcm}`)
    const rca = cellOptNum(row, 14); if (rca !== undefined) rParts.push(`rentCutAmount: ${rca}`)
    const ct = cellOptNum(row, 15); if (ct !== undefined) rParts.push(`cardTier: ${ct}`)
    const fc = cellStr(row, 16); if (fc) rParts.push(`fixedCard: ${q(fc)}`)
    const inti = cellOptNum(row, 17); if (inti !== undefined) rParts.push(`intimacy: ${inti}`)
    const rep = cellOptNum(row, 18); if (rep !== undefined) rParts.push(`reputation: ${rep}`)
    const rc = cellStr(row, 19); if (rc) rParts.push(`rumorCategory: ${q(rc)}`)

    const fields = [
      `    id: ${q(id)},`,
      `    npcId: ${q(cellStr(row, 2))},`,
      `    title: ${q(cellStr(row, 4))},`,
      `    desc: ${q(cellStr(row, 5))},`,
      `    kind: ${q(cellStr(row, 6))},`,
    ]
    const assetId = cellStr(row, 7); if (assetId) fields.push(`    assetId: ${q(assetId)},`)
    const distId = cellStr(row, 8); if (distId) fields.push(`    districtId: ${q(distId)},`)
    const targetAmt = cellOptNum(row, 9); if (targetAmt !== undefined) fields.push(`    targetAmount: ${targetAmt},`)
    fields.push(`    durationWeeks: ${cellNum(row, 10)},`)
    fields.push(`    reward: { ${rParts.join(', ')} },`)
    cmBlocks.push(`  {\n${fields.join('\n')}\n  },`)
  })
  const cmPath = 'src/content/commissions.ts'
  let cmSrc = fs.readFileSync(cmPath, 'utf8')
  cmSrc = replaceBlock(
    cmSrc,
    'export const commissionTemplates: readonly CommissionTemplate[] = [',
    '] as const',
    `export const commissionTemplates: readonly CommissionTemplate[] = [\n${cmBlocks.join('\n')}\n] as const`,
    'commissions',
  )
  fs.writeFileSync(cmPath, cmSrc, 'utf8')
}

export function importBondsAndRumorLines(wb: ExcelJS.Workbook): { bondCount: number } {
  // 16_来信_羁绊剧情 -> bonds.ts
  const wsB = wb.getWorksheet('16_来信_羁绊剧情')!
  interface BondAcc {
    npcId: string; level: number; title: string; body: string
    choices: string[]
  }
  const bMap = new Map<string, BondAcc>()
  const bOrder: BondAcc[] = []
  wsB.eachRow((row, i) => {
    if (i === 1) return
    const npcId = cellStr(row, 2)
    const level = cellOptNum(row, 6)
    if (!npcId || !level) return
    const key = `${npcId}:${level}`
    let acc = bMap.get(key)
    const title = cellStr(row, 7)
    const body = cellStr(row, 8)
    if (!acc) {
      if (!title || !body) return // 预留空白未填 -> 自动跳过
      acc = { npcId, level, title, body, choices: [] }
      bMap.set(key, acc)
      bOrder.push(acc)
    }
    const label = cellStr(row, 10)
    if (!label) return
    const choiceId = cellStr(row, 9) || `opt_${acc.choices.length + 1}`
    const parts = [`id: ${q(choiceId)}`, `label: ${q(label)}`]
    const cashDelta = cellOptNum(row, 11)
    if (cashDelta !== undefined && cashDelta !== 0) parts.push(`cashDelta: ${cashDelta}`)
    const statsObj = {
      background: cellOptNum(row, 12),
      ability: cellOptNum(row, 13),
      wealth: cellOptNum(row, 14),
      charm: cellOptNum(row, 15),
      vitality: cellOptNum(row, 16),
    }
    const statEntries = Object.entries(statsObj).filter(([, v]) => v !== undefined && v !== 0) as [string, number][]
    if (statEntries.length === 1) {
      parts.push(`stat: ${q(statEntries[0][0])}`, `statXp: ${statEntries[0][1]}`)
    } else if (statEntries.length > 1) {
      parts.push(`stats: ${formatStatsObj(statsObj)}`)
    }
    const rep = cellOptNum(row, 17); if (rep !== undefined && rep !== 0) parts.push(`reputation: ${rep}`)
    const inti = cellOptNum(row, 18); if (inti !== undefined && inti !== 0) parts.push(`intimacy: ${inti}`)
    const flag = cellStr(row, 19); if (flag) parts.push(`flag: ${q(flag)}`)
    parts.push(`note: ${q(cellStr(row, 20))}`)
    acc.choices.push(`    { ${parts.join(', ')} }`)
  })

  const bondLines: string[] = []
  for (const s of bOrder) {
    if (s.choices.length !== 2) {
      throw new Error(`羁绊剧情 ${s.npcId} Lv.${s.level} 必须有且仅有 2 个选项（当前为 ${s.choices.length} 个）`)
    }
    bondLines.push(
      `  b(${q(s.npcId)}, ${s.level}, ${q(s.title)}, ${q(s.body)},`,
      `${s.choices[0]},`,
      `${s.choices[1]}),`,
    )
  }
  const bPath = 'src/content/bonds.ts'
  let bSrc = fs.readFileSync(bPath, 'utf8')
  bSrc = replaceBlock(
    bSrc,
    'export const bondStories: readonly BondStory[] = [',
    '] as const',
    `export const bondStories: readonly BondStory[] = [\n${bondLines.join('\n')}\n] as const`,
    'bonds',
  )
  fs.writeFileSync(bPath, bSrc, 'utf8')

  // 17_文案_约见与传闻 -> rumorLines.ts
  const wsR = wb.getWorksheet('17_文案_约见与传闻')!
  const openers: Record<string, string[]> = { low: [], mid: [], high: [] }
  const greetings: Record<string, string[]> = { normal: [], blue: [], purple: [], gold: [], red: [] }
  const calm: string[] = []
  const strength: Record<string, { up: string; down: string }> = {
    '1': { up: '', down: '' }, '2': { up: '', down: '' }, '3': { up: '', down: '' },
  }
  const timing: Record<string, string> = {}
  wsR.eachRow((row, i) => {
    if (i === 1) return
    const sec = cellStr(row, 1)
    const sub = cellStr(row, 2)
    const text = cellStr(row, 5)
    if (!sec || !text) return
    if (sec === 'confidenceOpeners' && sub in openers) openers[sub].push(text)
    else if (sec === 'greetingLines' && sub in greetings) greetings[sub].push(text)
    else if (sec === 'calmRumorLines') calm.push(text)
    else if (sec === 'strengthAdjectives') {
      const [lv, dir] = sub.split('_')
      if (lv in strength && (dir === 'up' || dir === 'down')) strength[lv][dir] = text
    } else if (sec === 'timingPhrases') timing[sub] = text
  })

  const fmtArrObj = (obj: Record<string, string[]>) =>
    Object.entries(obj).map(([k, arr]) => `  ${k}: [\n${arr.map(t => `    ${q(t)},`).join('\n')}\n  ],`).join('\n')

  const rPath = 'src/content/rumorLines.ts'
  let rSrc = fs.readFileSync(rPath, 'utf8')
  rSrc = replaceBlock(
    rSrc,
    'export const confidenceOpeners = {',
    '} as const',
    `export const confidenceOpeners = {\n${fmtArrObj(openers)}\n} as const`,
    'rumorLines.confidenceOpeners',
  )
  rSrc = replaceBlock(
    rSrc,
    'export const greetingLines = {',
    '} as const',
    `export const greetingLines = {\n${fmtArrObj(greetings)}\n} as const`,
    'rumorLines.greetingLines',
  )
  rSrc = replaceBlock(
    rSrc,
    'export const calmRumorLines = [',
    '] as const',
    `export const calmRumorLines = [\n${calm.map(t => `  ${q(t)},`).join('\n')}\n] as const`,
    'rumorLines.calmRumorLines',
  )
  rSrc = replaceBlock(
    rSrc,
    'export const strengthAdjectives: Record<1 | 2 | 3, { up: string; down: string }> = {',
    '\n}\n\nexport const timingPhrases',
    `export const strengthAdjectives: Record<1 | 2 | 3, { up: string; down: string }> = {\n${Object.entries(strength).map(([lv, v]) => `  ${lv}: { up: ${q(v.up)}, down: ${q(v.down)} },`).join('\n')}\n}\n\nexport const timingPhrases`,
    'rumorLines.strengthAdjectives',
  )
  rSrc = replaceBlock(
    rSrc,
    'export const timingPhrases = {',
    '} as const',
    `export const timingPhrases = {\n${Object.entries(timing).map(([k, v]) => `  ${k}: ${q(v)},`).join('\n')}\n} as const`,
    'rumorLines.timingPhrases',
  )
  fs.writeFileSync(rPath, rSrc, 'utf8')

  return { bondCount: bOrder.length }
}
