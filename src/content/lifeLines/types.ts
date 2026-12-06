export interface Terms {
  cash?: number
  reserve?: number
  reputation?: number
  circle?: number
  standing?: number
  salary?: number
  salaryWeeks?: number
  unpaid?: number
  living?: number
  livingWeeks?: number
  recovery?: number
  recoveryWeeks?: number
  capacity?: number
  ability?: number
  charm?: number
  vitality?: number
  income?: number
  incomeMax?: number
  incomeDelay?: number
  management?: number
  december?: number
  fixedPay?: boolean
  introduction?: boolean
  crewFavor?: number
  severance?: number
  settlement?: [weeks: number, chance: number, minimum: number, maximum: number]
  epitaph?: string
}
export interface LifeOption extends Terms { label: string; result: string }
export interface LifeEvent { id: string; year?: number; age?: number; title: string; body: string; choices: LifeOption[] }
export const option = (label: string, result: string, terms: Terms = {}): LifeOption => ({ label, result, ...terms })
export const quiet = (result: string, terms?: Terms) => option('不折腾', result, terms)
