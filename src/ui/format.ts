import type { Quote } from '../sim/model'
export function money(n: number) {
  const value = Math.abs(n)
  if (value >= 1e8) return (n / 1e8).toFixed(2) + '亿'
  if (value >= 1e4) return (n / 1e4).toFixed(2) + '万'
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}
export const yuan = (v: number) => '¥' + money(v)
export const change = (q: Quote) => (q.price / q.open - 1) * 100
export const percent = (v: number) => (v > 0 ? '+' : '') + v.toFixed(2) + '%'
export const tone = (v: number) => v > .000001 ? 'up' : v < -.000001 ? 'down' : 'flat'
export const avatarPath = (id: string) => './art/avatar_' + id + '.png'

const priceFormat = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const quotePrice = (n: number) => '¥' + priceFormat.format(n)
