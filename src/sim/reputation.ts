import { growth } from '../content/growth'
import { changeReputation } from './derivedStats'
import { dateAt } from './calendar'
import type { Game, MonthlyStatement } from './model'

const rules = growth.reputation

export function recordClose(g: Game, profit: number, marginCall: boolean) {
  const bigWin = g.ledger.openingWorth > 0 && profit >= g.ledger.openingWorth * rules.bigWinFraction
  if (bigWin) g.ledger.bigWin = true
  if (marginCall) g.ledger.forcedCloses = (g.ledger.forcedCloses ?? 0) + 1
  return bigWin
}

export function settleReputation(g: Game, b: MonthlyStatement, debtPenalty: boolean) {
  const battle = b.battleReport!
  const participated = b.hadTrade || b.assetPerformance!.categories.some(c => c.held)
  if (participated && battle.investmentProfit > 0 && battle.excessOverCnPct >= rules.monthLead) {
    changeReputation(g, rules.win, '月度跑赢内股')
  } else if (battle.excessOverCnPct <= -rules.monthLag) {
    changeReputation(g, rules.loss, '月度跑输内股')
  }
  const annual = b.annual
  if (annual && annual.monthsCovered === 12) {
    const months = [...g.bills.filter(m => dateAt(m.month * 4).year === annual.year), b]
    const profit = months.reduce((sum, m) => sum + (m.battleReport?.investmentProfit ?? 0), 0)
    const benchmark = annual.assetPerformance.categories.find(c => c.category === 'cn')!.marketReturnPct
    if (months.some(m => m.hadTrade) && profit > 0 && profit / Math.max(1, g.ledger.yearOpeningWorth) * 100 > benchmark) {
      g.winningYears++
      changeReputation(g, rules.year, '全年盈利并跑赢内股')
    }
  }
  if (g.ledger.bigWin) changeReputation(g, rules.bigWin, '一战成名')
  if (g.ledger.forcedCloses) changeReputation(g, rules.forced * g.ledger.forcedCloses, '强制平仓')
  if (debtPenalty) changeReputation(g, rules.debt, '月底负债')
  b.reputationChanges = { ...g.ledger.reputationChanges }
}
