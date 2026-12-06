import type { MailChoice } from '../sim/model'

export type SystemMailTemplateId = 'friendGreeting' | 'firstMeet' | 'clueReport' | 'introLetter'

export interface SystemMailChoiceTemplate {
  id: string
  label: string
  effect: MailChoice['effect']
  value: number
  /** 仅当存在未结识候选人物时才展示该选项（如引荐私函的“应邀结识”） */
  requireCandidate?: boolean
}

export interface SystemMailTemplate {
  id: SystemMailTemplateId
  scene: string
  titleTemplate: string
  bodyTemplate: string
  varsHint: string
  choices: readonly SystemMailChoiceTemplate[]
}

/** 通用系统来信模板（纯数据，可由内容配置总表导出与一键回导） */
export const systemMailTemplates: readonly SystemMailTemplate[] = [
  {
    id: 'friendGreeting',
    scene: '开局老朋友来信（随初始人脉发放）',
    titleTemplate: '{npcName} · 老朋友来信',
    bodyTemplate: '{mailTopic}',
    varsHint: '{npcName}=人物姓名, {mailTopic}=人物来信主题',
    choices: [
      { id: 'study', label: '请教近况', effect: 'training', value: 10 },
    ],
  },
  {
    id: 'firstMeet',
    scene: '初次结识新人物时发放',
    titleTemplate: '{npcName} · 初次结识',
    bodyTemplate: '{mailTopic}。{passiveDesc}',
    varsHint: '{npcName}=人物姓名, {mailTopic}=来信主题, {passiveDesc}=被动描述',
    choices: [
      { id: 'study', label: '请教经验', effect: 'training', value: 12 },
      { id: 'accept', label: '接受调研委托', effect: 'cash', value: 1200 },
    ],
  },
  {
    id: 'clueReport',
    scene: '人物发来标的交易线索时发放',
    titleTemplate: '{mailTopic}',
    bodyTemplate: '{npcName}关注{assetName}，至第{untilWeek}周 {keyword}',
    varsHint: '{npcName}=人物姓名, {mailTopic}=默认标题, {assetName}=标的名称, {untilWeek}=截止周次, {keyword}=走势关键词',
    choices: [
      { id: 'commission', label: '提交调研纪要', effect: 'cash', value: 800 },
      { id: 'credit', label: '联署观点', effect: 'reputation', value: 2 },
    ],
  },
  {
    id: 'introLetter',
    scene: '通过熟人转介/道具卡引荐高阶人物时发放',
    titleTemplate: '{npcName} · {mailTopic}',
    bodyTemplate: '{sourceName}转来私函。{passiveDesc}',
    varsHint: '{npcName}=被引荐人物, {sourceName}=引荐人, {mailTopic}=来信主题, {passiveDesc}=被动描述',
    choices: [
      { id: 'meet', label: '应邀结识', effect: 'introduce', value: 0, requireCandidate: true },
      { id: 'intel', label: '索取交易线索', effect: 'clue', value: 4 },
    ],
  },
] as const

export const systemMailById = Object.fromEntries(
  systemMailTemplates.map(t => [t.id, t]),
) as Record<SystemMailTemplateId, SystemMailTemplate>

export function renderMailTemplate(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`))
}
