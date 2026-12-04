import { companyTemplates } from './companyEvents'
import { industryTemplates } from './industryEvents'
import { macroTemplates } from './macroEvents'

export { companyTemplates, industryTemplates, macroTemplates }
export const prototypes = { company: companyTemplates, industry: industryTemplates, macro: macroTemplates }
export type EventLayer = keyof typeof prototypes
