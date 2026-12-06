import type ExcelJS from 'exceljs'
import { cityEvents } from '../src/content/cityEvents'
import { HOSTESS_TIERS, hostesses } from '../src/content/hostesses'
import { districts, equipment, equipmentSets, venues } from '../src/content/places'
import { hiddenDistrictVenues, weekendSpecialPool } from '../src/content/weekendSpecials'
import { CITY_EVENT_CODE_LOGIC, DISTRICT_CN, TIER_CN, styleSheet, type SheetColSpec } from './contentXlsxMeta'

export function numOrBlank(v: number | undefined): number | '' {
  return v === undefined || v === 0 ? '' : v
}

export function addStrollAndKtvSheets(wb: ExcelJS.Workbook) {
  // 01_逛逛_城区
  const wsDistricts = wb.addWorksheet('01_逛逛_城区')
  const districtCols: SheetColSpec[] = [
    { header: 'districtId(只读)', key: 'id', width: 14, role: 'readonly' },
    { header: '城区名称', key: 'name', width: 14, role: 'text' },
    { header: '城区气质标签(vibe)', key: 'vibe', width: 32, role: 'text' },
    { header: '地图X(%)', key: 'x', width: 11, role: 'number' },
    { header: '地图Y(%)', key: 'y', width: 11, role: 'number' },
  ]
  wsDistricts.columns = districtCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const d of districts) wsDistricts.addRow({ id: d.id, name: d.name, vibe: d.vibe, x: d.mapPos.x, y: d.mapPos.y })
  styleSheet(wsDistricts, districtCols)

  // 02_逛逛_场所
  const wsVenues = wb.addWorksheet('02_逛逛_场所')
  const venueCols: SheetColSpec[] = [
    { header: '来源(只读)', key: 'source', width: 12, role: 'readonly' },
    { header: 'venueId(只读)', key: 'id', width: 16, role: 'readonly' },
    { header: '城区ID', key: 'districtId', width: 12, role: 'readonly' },
    { header: '城区名', key: 'districtName', width: 10, role: 'readonly' },
    { header: '类型(kind)', key: 'kind', width: 10, role: 'text' },
    { header: '场所名称', key: 'name', width: 20, role: 'text' },
    { header: '费用(¥)', key: 'price', width: 10, role: 'number' },
    { header: '精力消耗', key: 'energy', width: 10, role: 'number' },
    { header: '背景XP', key: 'xp_background', width: 9, role: 'number' },
    { header: '能力XP', key: 'xp_ability', width: 9, role: 'number' },
    { header: '财力XP', key: 'xp_wealth', width: 9, role: 'number' },
    { header: '魅力XP', key: 'xp_charm', width: 9, role: 'number' },
    { header: '体力XP', key: 'xp_vitality', width: 9, role: 'number' },
    { header: '回复精力', key: 'recover', width: 10, role: 'number' },
    { header: '偶遇倍率', key: 'encounterMul', width: 10, role: 'number' },
    { header: '仅夜盘', key: 'nightOnly', width: 8, role: 'text' },
    { header: '频次限制', key: 'limit', width: 10, role: 'text' },
    { header: '门槛_净资产', key: 'reqNetWorth', width: 13, role: 'number' },
    { header: '门槛_能力', key: 'reqAbility', width: 11, role: 'number' },
    { header: '保底品级', key: 'minTier', width: 10, role: 'text' },
    { header: '关联商店ID', key: 'shopId', width: 14, role: 'readonly' },
    { header: '特殊效果ID', key: 'special', width: 16, role: 'readonly' },
    { header: '效果展示文案(effectDesc)', key: 'effectDesc', width: 32, role: 'text' },
    { header: '偶遇风格(stylePlace)', key: 'stylePlace', width: 14, role: 'text' },
  ]
  wsVenues.columns = venueCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  const allVenues = [
    ...venues.map(v => ({ source: '常规场所', v })),
    ...hiddenDistrictVenues.map(v => ({ source: '熟络隐藏(5次)', v })),
  ]
  for (const { source, v } of allVenues) {
    wsVenues.addRow({
      source, id: v.id, districtId: v.districtId, districtName: DISTRICT_CN[v.districtId] ?? v.districtId,
      kind: v.kind, name: v.name, price: v.price, energy: v.energy,
      xp_background: numOrBlank(v.xp.background), xp_ability: numOrBlank(v.xp.ability),
      xp_wealth: numOrBlank(v.xp.wealth), xp_charm: numOrBlank(v.xp.charm), xp_vitality: numOrBlank(v.xp.vitality),
      recover: v.recover, encounterMul: v.encounterMul, nightOnly: v.nightOnly ? 'TRUE' : '',
      limit: v.limit ?? '', reqNetWorth: v.require?.netWorth ?? '', reqAbility: v.require?.ability ?? '',
      minTier: v.minTier ?? '', shopId: v.shopId ?? '', special: v.special ?? '',
      effectDesc: v.effectDesc, stylePlace: v.stylePlace,
    })
  }
  styleSheet(wsVenues, venueCols)

  // 03_逛逛_装备
  const wsGear = wb.addWorksheet('03_逛逛_装备')
  const gearCols: SheetColSpec[] = [
    { header: 'gearId(只读)', key: 'id', width: 14, role: 'readonly' },
    { header: '所属商店(只读)', key: 'shopId', width: 15, role: 'readonly' },
    { header: '所属套装(只读)', key: 'setId', width: 16, role: 'readonly' },
    { header: '装备名称', key: 'name', width: 18, role: 'text' },
    { header: '售价(¥)', key: 'price', width: 11, role: 'number' },
    { header: '背景加成', key: 'background', width: 10, role: 'number' },
    { header: '能力加成', key: 'ability', width: 10, role: 'number' },
    { header: '财力加成', key: 'wealth', width: 10, role: 'number' },
    { header: '魅力加成', key: 'charm', width: 10, role: 'number' },
    { header: '体力加成', key: 'vitality', width: 10, role: 'number' },
  ]
  wsGear.columns = gearCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const g of equipment) {
    wsGear.addRow({
      id: g.id, shopId: g.shopId, setId: g.setId, name: g.name, price: g.price,
      background: numOrBlank(g.bonus.background), ability: numOrBlank(g.bonus.ability),
      wealth: numOrBlank(g.bonus.wealth), charm: numOrBlank(g.bonus.charm), vitality: numOrBlank(g.bonus.vitality),
    })
  }
  styleSheet(wsGear, gearCols)

  // 04_逛逛_装备套装
  const wsSets = wb.addWorksheet('04_逛逛_装备套装')
  const setCols: SheetColSpec[] = [
    { header: 'setId(只读)', key: 'id', width: 16, role: 'readonly' },
    { header: '所属商店(只读)', key: 'shopId', width: 15, role: 'readonly' },
    { header: '套装件ID(只读)', key: 'items', width: 24, role: 'readonly' },
    { header: '套装名称', key: 'name', width: 16, role: 'text' },
    { header: '套装效果说明(desc)', key: 'desc', width: 42, role: 'text' },
    { header: '机制修改备注', key: 'note', width: 28, role: 'note' },
  ]
  wsSets.columns = setCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const s of equipmentSets) {
    wsSets.addRow({ id: s.id, shopId: s.shopId, items: s.items.join(', '), name: s.name, desc: s.desc, note: '' })
  }
  styleSheet(wsSets, setCols)

  // 05_逛逛_周末特色
  const wsWeekend = wb.addWorksheet('05_逛逛_周末特色')
  const weekendCols: SheetColSpec[] = [
    { header: 'specialId(只读)', key: 'id', width: 18, role: 'readonly' },
    { header: '城区ID', key: 'districtId', width: 12, role: 'readonly' },
    { header: '城区名', key: 'districtName', width: 10, role: 'readonly' },
    { header: '活动标题', key: 'title', width: 22, role: 'text' },
    { header: '角标(badge)', key: 'badge', width: 14, role: 'text' },
    { header: '活动描述(desc)', key: 'desc', width: 42, role: 'text' },
    { header: '效果类型(effect)', key: 'effect', width: 22, role: 'readonly' },
  ]
  wsWeekend.columns = weekendCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const w of weekendSpecialPool) {
    wsWeekend.addRow({
      id: w.id, districtId: w.districtId, districtName: DISTRICT_CN[w.districtId],
      title: w.title, badge: w.badge, desc: w.desc, effect: w.effect,
    })
  }
  styleSheet(wsWeekend, weekendCols)

  // 06_逛逛_城市事件（每选项 1 行，同事件交替色分组）
  const wsCityEvents = wb.addWorksheet('06_逛逛_城市事件')
  const cityEventCols: SheetColSpec[] = [
    { header: 'eventId(只读)', key: 'eventId', width: 16, role: 'readonly' },
    { header: '城区ID', key: 'districtId', width: 11, role: 'readonly' },
    { header: '城区名', key: 'districtName', width: 9, role: 'readonly' },
    { header: '事件标题(同事件改第1行即可)', key: 'title', width: 26, role: 'text' },
    { header: '场景描述(同事件改第1行即可)', key: 'desc', width: 44, role: 'text' },
    { header: 'choiceId(只读)', key: 'choiceId', width: 13, role: 'readonly' },
    { header: '选项按钮文案', key: 'label', width: 20, role: 'text' },
    { header: '精力消耗', key: 'energyCost', width: 10, role: 'number' },
    { header: '现金消耗(¥)', key: 'cashCost', width: 12, role: 'number' },
    { header: '按钮收益说明(costText)', key: 'costText', width: 34, role: 'text' },
    { header: '当前代码实际结算逻辑(参考)', key: 'codeLogic', width: 42, role: 'readonly' },
    { header: '当前结算反馈文案(参考)', key: 'outcomeText', width: 40, role: 'readonly' },
    { header: '机制/收益修改备注(交我同步代码)', key: 'changeNote', width: 32, role: 'note' },
  ]
  wsCityEvents.columns = cityEventCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  const cityEventGroupAlt = new Map<number, boolean>()
  let ceRowIdx = 2
  cityEvents.forEach((ev, idx) => {
    const alt = idx % 2 === 1
    for (const c of ev.choices) {
      const meta = CITY_EVENT_CODE_LOGIC[`${ev.id}:${c.id}`] ?? { logic: '（请核对 sim/cityEvents.ts）', outcome: '' }
      wsCityEvents.addRow({
        eventId: ev.id, districtId: ev.districtId, districtName: DISTRICT_CN[ev.districtId],
        title: ev.title, desc: ev.desc, choiceId: c.id, label: c.label,
        energyCost: numOrBlank(c.energyCost), cashCost: numOrBlank(c.cashCost),
        costText: c.costText ?? '', codeLogic: meta.logic, outcomeText: meta.outcome, changeNote: '',
      })
      cityEventGroupAlt.set(ceRowIdx++, alt)
    }
  })
  styleSheet(wsCityEvents, cityEventCols, r => ({ groupAlt: cityEventGroupAlt.get(r) }))

  // 07_商K_档位配置
  const wsKtvTier = wb.addWorksheet('07_商K_档位配置')
  const ktvTierCols: SheetColSpec[] = [
    { header: 'tier(只读)', key: 'tier', width: 11, role: 'readonly' },
    { header: '档位名称', key: 'label', width: 11, role: 'text' },
    { header: '基础台费(¥)', key: 'basePrice', width: 12, role: 'number' },
    { header: '对局把数', key: 'rounds', width: 10, role: 'number' },
    { header: '最低奖励档', key: 'minRewardTier', width: 12, role: 'number' },
    { header: '结算几选一', key: 'offerCount', width: 12, role: 'number' },
    { header: '魅力XP', key: 'xpCharm', width: 10, role: 'number' },
    { header: '背景XP', key: 'xpBg', width: 10, role: 'number' },
    { header: '档位说明(aiLabel)', key: 'aiLabel', width: 38, role: 'text' },
    { header: 'AI诈唬下限', key: 'bluffMin', width: 12, role: 'number' },
    { header: 'AI诈唬上限', key: 'bluffMax', width: 12, role: 'number' },
    { header: 'AI谨慎下限', key: 'cautionMin', width: 12, role: 'number' },
    { header: 'AI谨慎上限', key: 'cautionMax', width: 12, role: 'number' },
  ]
  wsKtvTier.columns = ktvTierCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const t of HOSTESS_TIERS) {
    wsKtvTier.addRow({
      tier: t.tier, label: t.label, basePrice: t.basePrice, rounds: t.rounds,
      minRewardTier: t.minRewardTier, offerCount: t.offerCount,
      xpCharm: t.xp.charm, xpBg: numOrBlank(t.xp.background), aiLabel: t.aiLabel,
      bluffMin: t.bluffRange[0], bluffMax: t.bluffRange[1],
      cautionMin: t.cautionRange[0], cautionMax: t.cautionRange[1],
    })
  }
  styleSheet(wsKtvTier, ktvTierCols)

  // 08_商K_陪侍名录
  const wsHostess = wb.addWorksheet('08_商K_陪侍名录')
  const hostessCols: SheetColSpec[] = [
    { header: 'hostessId(只读)', key: 'id', width: 14, role: 'readonly' },
    { header: '姓名', key: 'name', width: 14, role: 'text' },
    { header: '品级(normal/blue/purple/gold/red)', key: 'tier', width: 26, role: 'text' },
    { header: '品级中文(参考)', key: 'tierCn', width: 13, role: 'readonly' },
    { header: 'AI诈唬值(自动算)', key: 'bluff', width: 15, role: 'readonly' },
    { header: 'AI谨慎值(自动算)', key: 'caution', width: 15, role: 'readonly' },
  ]
  wsHostess.columns = hostessCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const h of hostesses) {
    wsHostess.addRow({
      id: h.id, name: h.name, tier: h.tier, tierCn: TIER_CN[h.tier], bluff: h.ai.bluff, caution: h.ai.caution,
    })
  }
  styleSheet(wsHostess, hostessCols)
}
