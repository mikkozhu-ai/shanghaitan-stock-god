import type ExcelJS from 'exceljs'
import { bondStories, findBondStory } from '../src/content/bonds'
import { CAREER_TIERS, SIDE_HUSTLES } from '../src/content/career'
import { commissionTemplates } from '../src/content/commissions'
import { systemMailTemplates } from '../src/content/mailTemplates'
import { origins, type OriginId } from '../src/content/origins'
import { npcById, roster } from '../src/content/roster'
import { calmRumorLines, confidenceOpeners, greetingLines, strengthAdjectives, timingPhrases } from '../src/content/rumorLines'
import { statUnlocks } from '../src/content/statUnlocks'
import { STAT_CN, TIER_CN, detectBondMismatch, mergeBondStats, styleSheet, type SheetColSpec } from './contentXlsxMeta'
import { numOrBlank } from './exportSheetsA'

export function addCharactersAndMailSheets(wb: ExcelJS.Workbook): { rumorCount: number; mismatchCount: number } {
  // 09_人物_开局出身
  const wsOrigins = wb.addWorksheet('09_人物_开局出身')
  const originCols: SheetColSpec[] = [
    { header: 'originId(只读)', key: 'id', width: 13, role: 'readonly' },
    { header: '出身名称', key: 'name', width: 14, role: 'text' },
    { header: '最小年龄', key: 'minAge', width: 10, role: 'number' },
    { header: '最大年龄', key: 'maxAge', width: 10, role: 'number' },
    { header: '默认年龄', key: 'defaultAge', width: 10, role: 'number' },
    { header: '年龄提示(ageNote)', key: 'ageNote', width: 15, role: 'text' },
    { header: '核心特色(benefit)', key: 'benefit', width: 24, role: 'text' },
    { header: '初始现金(¥)', key: 'cash', width: 13, role: 'number' },
    { header: '初始房产ID', key: 'home', width: 12, role: 'text' },
    { header: '基础月薪(¥)', key: 'income', width: 12, role: 'number' },
    { header: '月生活费(¥)', key: 'living', width: 12, role: 'number' },
    { header: '月房租(¥)', key: 'rent', width: 11, role: 'number' },
    { header: '交易佣金率', key: 'fee', width: 11, role: 'number' },
    { header: '擅长风向(wind)', key: 'wind', width: 14, role: 'text' },
    { header: '初始商K/牌局次数', key: 'swaps', width: 16, role: 'number' },
    { header: '初始人脉(2位ID)', key: 'contacts', width: 16, role: 'text' },
    { header: '初始背景', key: 'bg', width: 10, role: 'number' },
    { header: '初始能力', key: 'ab', width: 10, role: 'number' },
    { header: '初始财力', key: 'wl', width: 10, role: 'number' },
    { header: '初始魅力', key: 'ch', width: 10, role: 'number' },
    { header: '初始体力', key: 'vt', width: 10, role: 'number' },
  ]
  wsOrigins.columns = originCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const id of Object.keys(origins) as OriginId[]) {
    const o = origins[id]
    wsOrigins.addRow({
      id, name: o.name, minAge: o.minAge, maxAge: o.maxAge, defaultAge: o.defaultAge,
      ageNote: o.ageNote, benefit: o.benefit, cash: o.cash, home: o.home ?? '',
      income: o.income, living: o.living, rent: o.rent, fee: o.fee, wind: o.wind,
      swaps: o.swaps, contacts: o.contacts.join(', '),
      bg: o.stats.background, ab: o.stats.ability, wl: o.stats.wealth, ch: o.stats.charm, vt: o.stats.vitality,
    })
  }
  styleSheet(wsOrigins, originCols)

  // 10_人物_36人参数
  const wsRoster = wb.addWorksheet('10_人物_36人参数')
  const rosterCols: SheetColSpec[] = [
    { header: 'npcId(只读)', key: 'id', width: 11, role: 'readonly' },
    { header: '品级(只读)', key: 'tier', width: 10, role: 'readonly' },
    { header: '姓名', key: 'name', width: 12, role: 'text' },
    { header: '身份头衔(role)', key: 'role', width: 22, role: 'text' },
    { header: '常驻城区', key: 'district', width: 11, role: 'text' },
    { header: '偏好场所风格', key: 'encounterPlace', width: 13, role: 'text' },
    { header: '关联标的ID', key: 'companyAssetId', width: 12, role: 'text' },
    { header: '核心属性(逗号分隔)', key: 'focusStats', width: 20, role: 'text' },
    { header: '解锁门槛(JSON数组,多组任选其一)', key: 'unlockReq', width: 42, role: 'text' },
    { header: '被动键(只读)', key: 'passiveEffect', width: 16, role: 'readonly' },
    { header: '被动效果描述(passiveDesc)', key: 'passiveDesc', width: 34, role: 'text' },
    { header: '来信主题(mailTopic)', key: 'mailTopic', width: 24, role: 'text' },
    { header: '专属道具卡ID', key: 'unlockedCardId', width: 15, role: 'text' },
    { header: '被动数值/机制修改备注', key: 'changeNote', width: 28, role: 'note' },
  ]
  wsRoster.columns = rosterCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const n of roster) {
    wsRoster.addRow({
      id: n.id, tier: TIER_CN[n.tier], name: n.name, role: n.role, district: n.district,
      encounterPlace: n.encounterPlace, companyAssetId: n.companyAssetId ?? '',
      focusStats: n.focusStats.join(', '), unlockReq: JSON.stringify(n.unlockReq),
      passiveEffect: n.passiveEffect, passiveDesc: n.passiveDesc,
      mailTopic: n.mailTopic, unlockedCardId: n.unlockedCardId ?? '', changeNote: '',
    })
  }
  styleSheet(wsRoster, rosterCols)

  // 11_人物_五维解锁
  const wsUnlocks = wb.addWorksheet('11_人物_五维解锁')
  const unlockCols: SheetColSpec[] = [
    { header: 'unlockId(只读)', key: 'id', width: 13, role: 'readonly' },
    { header: '属性(只读)', key: 'stat', width: 12, role: 'readonly' },
    { header: '属性中文', key: 'statCn', width: 10, role: 'readonly' },
    { header: '门槛值(只读)', key: 'threshold', width: 12, role: 'readonly' },
    { header: '短标签(label)', key: 'label', width: 24, role: 'text' },
    { header: '详细说明(detail)', key: 'detail', width: 46, role: 'text' },
    { header: '机制修改备注', key: 'note', width: 26, role: 'note' },
  ]
  wsUnlocks.columns = unlockCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const u of statUnlocks) {
    wsUnlocks.addRow({
      id: u.id, stat: u.stat, statCn: STAT_CN[u.stat], threshold: u.threshold,
      label: u.label, detail: u.detail, note: '',
    })
  }
  styleSheet(wsUnlocks, unlockCols)

  // 12_人物_职级阶梯
  const wsCareer = wb.addWorksheet('12_人物_职级阶梯')
  const careerCols: SheetColSpec[] = [
    { header: 'level(只读)', key: 'level', width: 11, role: 'readonly' },
    { header: '职级称号', key: 'title', width: 16, role: 'text' },
    { header: '最低能力', key: 'minAbility', width: 11, role: 'number' },
    { header: '最低声望', key: 'minReputation', width: 11, role: 'number' },
    { header: '最少人脉数', key: 'minContacts', width: 12, role: 'number' },
    { header: '月职级津贴(¥)', key: 'monthlyBonus', width: 15, role: 'number' },
    { header: '月圈层开销(¥)', key: 'circleUpkeep', width: 15, role: 'number' },
    { header: '道具卡额度倍率', key: 'cardCapMul', width: 15, role: 'number' },
  ]
  wsCareer.columns = careerCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const t of CAREER_TIERS) wsCareer.addRow(t)
  styleSheet(wsCareer, careerCols)

  // 13_人物_应急打工
  const wsHustle = wb.addWorksheet('13_人物_应急打工')
  const hustleCols: SheetColSpec[] = [
    { header: 'hustleId(只读)', key: 'id', width: 14, role: 'readonly' },
    { header: '打工名称', key: 'title', width: 18, role: 'text' },
    { header: '消耗说明(costText)', key: 'costText', width: 24, role: 'text' },
    { header: '基础报酬(¥)', key: 'basePay', width: 13, role: 'number' },
    { header: '体力XP消耗', key: 'vitalityXpCost', width: 12, role: 'number' },
    { header: '精力消耗', key: 'energyCost', width: 11, role: 'number' },
    { header: '声望消耗', key: 'reputationCost', width: 11, role: 'number' },
    { header: '说明文案(desc)', key: 'desc', width: 46, role: 'text' },
  ]
  wsHustle.columns = hustleCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const h of SIDE_HUSTLES) wsHustle.addRow(h)
  styleSheet(wsHustle, hustleCols)

  // 14_来信_系统通用来信
  const wsSysMail = wb.addWorksheet('14_来信_系统通用来信')
  const sysMailCols: SheetColSpec[] = [
    { header: 'templateId(只读)', key: 'templateId', width: 16, role: 'readonly' },
    { header: '触发场景说明', key: 'scene', width: 30, role: 'readonly' },
    { header: '标题模板(同模板改第1行)', key: 'titleTemplate', width: 24, role: 'text' },
    { header: '正文模板(同模板改第1行)', key: 'bodyTemplate', width: 42, role: 'text' },
    { header: 'choiceId(只读)', key: 'choiceId', width: 13, role: 'readonly' },
    { header: '选项按钮文案', key: 'label', width: 18, role: 'text' },
    { header: '效果类型(training/cash/reputation/introduce/clue)', key: 'effect', width: 26, role: 'text' },
    { header: '收益数值(经验/现金/声望/线索周数)', key: 'value', width: 18, role: 'number' },
    { header: '需有候选人(只读)', key: 'requireCandidate', width: 14, role: 'readonly' },
    { header: '可用占位符说明', key: 'varsHint', width: 44, role: 'readonly' },
  ]
  wsSysMail.columns = sysMailCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  const sysMailGroupAlt = new Map<number, boolean>()
  let smRow = 2
  systemMailTemplates.forEach((tpl, idx) => {
    const alt = idx % 2 === 1
    for (const c of tpl.choices) {
      wsSysMail.addRow({
        templateId: tpl.id, scene: tpl.scene, titleTemplate: tpl.titleTemplate,
        bodyTemplate: tpl.bodyTemplate, choiceId: c.id, label: c.label,
        effect: c.effect, value: c.value, requireCandidate: c.requireCandidate ? 'TRUE' : '',
        varsHint: tpl.varsHint,
      })
      sysMailGroupAlt.set(smRow++, alt)
    }
  })
  styleSheet(wsSysMail, sysMailCols, r => ({ groupAlt: sysMailGroupAlt.get(r) }))

  // 15_来信_人物委托
  const wsComm = wb.addWorksheet('15_来信_人物委托')
  const commCols: SheetColSpec[] = [
    { header: 'commissionId(只读)', key: 'id', width: 18, role: 'readonly' },
    { header: '发布人ID', key: 'npcId', width: 10, role: 'text' },
    { header: '发布人姓名(参考)', key: 'npcName', width: 14, role: 'readonly' },
    { header: '委托标题', key: 'title', width: 22, role: 'text' },
    { header: '委托正文描述', key: 'desc', width: 46, role: 'text' },
    { header: '任务类型(kind)', key: 'kind', width: 20, role: 'readonly' },
    { header: '目标标的ID', key: 'assetId', width: 12, role: 'text' },
    { header: '目标城区ID', key: 'districtId', width: 12, role: 'text' },
    { header: '目标金额/笔数', key: 'targetAmount', width: 14, role: 'number' },
    { header: '期限(周)', key: 'durationWeeks', width: 10, role: 'number' },
    { header: '奖励展示文案(reward.label)', key: 'rewardLabel', width: 32, role: 'text' },
    { header: '现金奖励(¥)', key: 'cash', width: 12, role: 'number' },
    { header: '减房租月数', key: 'rentCutMonths', width: 12, role: 'number' },
    { header: '每月减房租(¥)', key: 'rentCutAmount', width: 13, role: 'number' },
    { header: '道具卡品级(2/3)', key: 'cardTier', width: 14, role: 'number' },
    { header: '固定道具卡ID', key: 'fixedCard', width: 14, role: 'text' },
    { header: '亲密奖励', key: 'intimacy', width: 10, role: 'number' },
    { header: '声望奖励', key: 'reputation', width: 10, role: 'number' },
    { header: '传闻分类(alt/cn/global)', key: 'rumorCategory', width: 18, role: 'text' },
  ]
  wsComm.columns = commCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  for (const c of commissionTemplates) {
    wsComm.addRow({
      id: c.id, npcId: c.npcId, npcName: npcById[c.npcId]?.name ?? '',
      title: c.title, desc: c.desc, kind: c.kind,
      assetId: c.assetId ?? '', districtId: c.districtId ?? '',
      targetAmount: c.targetAmount ?? '', durationWeeks: c.durationWeeks,
      rewardLabel: c.reward.label, cash: numOrBlank(c.reward.cash),
      rentCutMonths: numOrBlank(c.reward.rentCutMonths), rentCutAmount: numOrBlank(c.reward.rentCutAmount),
      cardTier: c.reward.cardTier ?? '', fixedCard: c.reward.fixedCard ?? '',
      intimacy: numOrBlank(c.reward.intimacy), reputation: numOrBlank(c.reward.reputation),
      rumorCategory: c.reward.rumorCategory ?? '',
    })
  }
  styleSheet(wsComm, commCols)

  // 16_来信_羁绊剧情
  const wsBonds = wb.addWorksheet('16_来信_羁绊剧情')
  const bondCols: SheetColSpec[] = [
    { header: '状态(参考)', key: 'status', width: 12, role: 'readonly' },
    { header: 'npcId(只读)', key: 'npcId', width: 10, role: 'readonly' },
    { header: '人物姓名', key: 'npcName', width: 11, role: 'readonly' },
    { header: '品级', key: 'tier', width: 8, role: 'readonly' },
    { header: '身份', key: 'role', width: 20, role: 'readonly' },
    { header: '亲密等级', key: 'level', width: 10, role: 'readonly' },
    { header: '剧情标题(同段改第1行)', key: 'title', width: 22, role: 'text' },
    { header: '来信正文(同段改第1行)', key: 'body', width: 46, role: 'text' },
    { header: 'choiceId', key: 'choiceId', width: 13, role: 'text' },
    { header: '选项按钮文案(label)', key: 'label', width: 32, role: 'text' },
    { header: '现金变动(±¥)', key: 'cashDelta', width: 13, role: 'number' },
    { header: '背景XP', key: 'bg', width: 9, role: 'number' },
    { header: '能力XP', key: 'ab', width: 9, role: 'number' },
    { header: '财力XP', key: 'wl', width: 9, role: 'number' },
    { header: '魅力XP', key: 'ch', width: 9, role: 'number' },
    { header: '体力XP', key: 'vt', width: 9, role: 'number' },
    { header: '声望变动', key: 'reputation', width: 10, role: 'number' },
    { header: '亲密变动', key: 'intimacy', width: 10, role: 'number' },
    { header: '剧情标记(flag)', key: 'flag', width: 15, role: 'text' },
    { header: '选择后反馈文案(note)', key: 'note', width: 34, role: 'text' },
    { header: '核对提醒(自动检测)', key: 'warn', width: 34, role: 'warn' },
  ]
  wsBonds.columns = bondCols.map(c => ({ header: c.header, key: c.key, width: c.width }))

  const existingNpcIds = new Set(bondStories.map(s => s.npcId))
  const orderedNpcs = [
    ...roster.filter(n => existingNpcIds.has(n.id)),
    ...roster.filter(n => !existingNpcIds.has(n.id)),
  ]
  const bondRowMeta = new Map<number, { groupAlt: boolean; blank: boolean; warn: boolean }>()
  let bondRowIdx = 2
  let storyCounter = 0
  let mismatchCount = 0

  for (const n of orderedNpcs) {
    for (const lv of [2, 3, 4, 5] as const) {
      const story = findBondStory(n.id, lv)
      const alt = storyCounter++ % 2 === 1
      if (story) {
        for (const c of story.choices) {
          const stats = mergeBondStats(c)
          const warn = detectBondMismatch(c)
          if (warn) mismatchCount++
          wsBonds.addRow({
            status: '已配置', npcId: n.id, npcName: n.name, tier: TIER_CN[n.tier], role: n.role, level: lv,
            title: story.title, body: story.body, choiceId: c.id, label: c.label,
            cashDelta: numOrBlank(c.cashDelta), bg: numOrBlank(stats.background), ab: numOrBlank(stats.ability),
            wl: numOrBlank(stats.wealth), ch: numOrBlank(stats.charm), vt: numOrBlank(stats.vitality),
            reputation: numOrBlank(c.reputation), intimacy: numOrBlank(c.intimacy),
            flag: c.flag ?? '', note: c.note, warn,
          })
          bondRowMeta.set(bondRowIdx++, { groupAlt: alt, blank: false, warn: Boolean(warn) })
        }
      } else {
        for (const slot of ['opt_a', 'opt_b'] as const) {
          wsBonds.addRow({
            status: '预留空白', npcId: n.id, npcName: n.name, tier: TIER_CN[n.tier], role: n.role, level: lv,
            title: '', body: '', choiceId: slot, label: '',
            cashDelta: '', bg: '', ab: '', wl: '', ch: '', vt: '',
            reputation: '', intimacy: '', flag: '', note: '', warn: '',
          })
          bondRowMeta.set(bondRowIdx++, { groupAlt: alt, blank: true, warn: false })
        }
      }
    }
  }
  styleSheet(wsBonds, bondCols, r => bondRowMeta.get(r) ?? {})

  // 17_文案_约见与传闻
  const wsRumor = wb.addWorksheet('17_文案_约见与传闻')
  const rumorCols: SheetColSpec[] = [
    { header: '分类(只读)', key: 'section', width: 22, role: 'readonly' },
    { header: '子键(只读)', key: 'subkey', width: 16, role: 'readonly' },
    { header: '序号(只读)', key: 'index', width: 10, role: 'readonly' },
    { header: '用途说明', key: 'usage', width: 26, role: 'readonly' },
    { header: '台词/短语内容', key: 'text', width: 64, role: 'text' },
  ]
  wsRumor.columns = rumorCols.map(c => ({ header: c.header, key: c.key, width: c.width }))
  let rumorCount = 0
  for (const [tier, lines] of Object.entries(greetingLines)) {
    lines.forEach((text, i) => {
      wsRumor.addRow({ section: 'greetingLines', subkey: tier, index: i, usage: `约见开场白（${TIER_CN[tier] ?? tier}）`, text })
      rumorCount++
    })
  }
  for (const [band, lines] of Object.entries(confidenceOpeners)) {
    lines.forEach((text, i) => {
      wsRumor.addRow({ section: 'confidenceOpeners', subkey: band, index: i, usage: `传闻可信度开头（${band}）`, text })
      rumorCount++
    })
  }
  calmRumorLines.forEach((text, i) => {
    wsRumor.addRow({ section: 'calmRumorLines', subkey: 'calm', index: i, usage: '无突发事件时的平静期台词', text })
    rumorCount++
  })
  for (const [lv, pair] of Object.entries(strengthAdjectives)) {
    wsRumor.addRow({ section: 'strengthAdjectives', subkey: `${lv}_up`, index: 0, usage: `涨幅强度形容（${lv}档上涨）`, text: pair.up })
    wsRumor.addRow({ section: 'strengthAdjectives', subkey: `${lv}_down`, index: 0, usage: `跌幅强度形容（${lv}档下跌）`, text: pair.down })
    rumorCount += 2
  }
  for (const [k, text] of Object.entries(timingPhrases)) {
    wsRumor.addRow({ section: 'timingPhrases', subkey: k, index: 0, usage: '时间窗口措辞', text })
    rumorCount++
  }
  styleSheet(wsRumor, rumorCols)

  return { rumorCount, mismatchCount }
}
