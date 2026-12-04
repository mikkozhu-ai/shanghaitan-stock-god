import type { EventPrototype } from './eventPrototype'
import { equityCnTemplates } from './events/equityCnEvents'
import { equityGlobalTemplates } from './events/equityGlobalEvents'
import { fixedIncomeTemplates } from './events/fixedIncomeEvents'
import { commAltTemplates } from './events/commAltEvents'

// 聚合 52 个可交易标的全部 180 个定制 Alpha 模板（24 股×4 + 28 非股×3），严格连续编号 1..180。
export const companyTemplates: EventPrototype[] = [
  ...equityCnTemplates,
  ...equityGlobalTemplates,
  ...fixedIncomeTemplates,
  ...commAltTemplates,
].map((t, i) => ({ ...t, number: i + 1 }))
