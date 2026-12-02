import { origins } from '../content/origins'
import { assetById, MAX_ENERGY, type Bill, type Game } from './model'

export function projectBill(g: Game): Bill {
  const origin = origins[g.person.origin]
  let coupon = 0, interest = 0, rent = 0, mortgage = 0, principal = 0
  for (const [id, p] of Object.entries(g.positions)) {
    coupon += p.qty * g.quotes[id].price * (assetById[id].coupon ?? 0) / 12 * (p.side === 'long' ? 1 : -1)
    interest += p.interestBase * (p.side === 'short' ? .004 : .005)
  }
  for (const [id, h] of Object.entries(g.homes)) {
    rent += assetById[id].rent ?? 0
    const repayment = Math.min(h.loan, h.principal)
    principal += repayment
    mortgage += repayment + h.loan * .003
  }
  const salary = origin.income
  const extra = g.traits.includes('trusted') ? 1200 : 0
  const living = origin.living * (g.traits.includes('frugal') ? .88 : 1)
  const housing = Object.keys(g.homes).length ? 0 : origin.rent
  const net = salary + extra + coupon + rent - living - housing - mortgage - interest
  return { month: Math.floor(g.week / 4), salary, extra, coupon, rent, living, housing, mortgage, principal, interest, net }
}
export function settleMonth(g: Game) {
  const bill = projectBill(g)
  for (const h of Object.values(g.homes)) h.loan = Math.max(0, h.loan - h.principal)
  g.cash += bill.net
  g.bills.push(bill)
  g.energy = Math.min(MAX_ENERGY, g.energy + (g.traits.includes('resilient') ? 6 : 4))
  g.hands = 3
  delete g.perks.shield
}
