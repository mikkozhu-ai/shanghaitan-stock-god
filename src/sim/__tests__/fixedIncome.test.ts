import { expect, it } from 'vitest'
import { assets } from '../../content/assets'
import { useItem } from '../actions'
import { projectBill } from '../billing'
import { prepareWeek } from '../market'
import { forecast, weekPlan } from '../prices'
import { createGame } from '../state'
import { trade } from '../trading'

const game = () => createGame({ name: '申', origin: 'coder', avatar: 'coder_m', age: 25 }, 41)
const bonds = assets.filter(a => a.category === 'fi')
const creditIds = ['fi5', 'fi6', 'fi7', 'fi8', 'fi9', 'fi10']

it('信用债票息加成只覆盖六只信用与结构化标的，承销团保函可为信用债免减记并票息翻倍', () => {
  for (const a of bonds) {
    const g = game()
    g.week = 4 // 十二月可核对票息
    const eligible = creditIds.includes(a.id)
    expect(trade(g, a.id, 'long', 1, .1)).toBe(true)
    const base = projectBill(g).coupon
    expect(base).toBeGreaterThan(0)
    g.contacts.b02 = 5; g.crew = ['b02']
    expect(projectBill(g).coupon).toBeCloseTo(base * (eligible ? 1.08 : 1))
    g.inventory = ['creditLine']
    useItem(g, 0, a.id)
    expect(g.inventory).toEqual([])
    expect(projectBill(g).coupon).toBeCloseTo(base * (eligible ? 1.08 : 1) * 2)
  }
})

it('信用紧缩期两只高息债都有利差折价与减记日历，国债和存单均无信用损失', () => {
  const g = game()
  for (const period of g.script) period.regime = 1
  const normal = game()
  normal.script[0].regime = 0
  prepareWeek(g)
  for (const a of bonds) {
    const safe = !creditIds.includes(a.id)
    const defaults = forecast(g, a.id, 100).defaults
    if (safe) expect(defaults).toEqual([])
    if (['fi7', 'fi10'].includes(a.id)) expect(defaults.length).toBeGreaterThan(0)
    const stressed = g.quotes[a.id].creditSpread
    const calm = weekPlan(normal, a, 0, a.price, []).creditSpread
    expect(calm).toBe(0)
    if (safe) expect(stressed).toBe(0)
    else expect(stressed).toBeLessThan(calm)
  }
})
