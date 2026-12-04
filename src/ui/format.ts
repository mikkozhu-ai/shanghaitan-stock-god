import type { CSSProperties } from 'react'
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

/** T027 §6.3：按内容表中的脸部框（画布百分比）对准 998×1331 全身立绘的头像特写 */
export function faceBoxImgStyle(box?: { x: number; y: number; size: number }): CSSProperties {
  if (!box) return { objectFit: 'cover', objectPosition: '50% 15%', imageRendering: 'auto' }
  const s = Math.max(1, Math.min(3.6, 58.5 / Math.max(16, box.size)))
  const tx = 50 - s * box.x
  const ty = Math.min(0, 50 - s * box.y * (4 / 3))
  return {
    width: '100%',
    height: '100%',
    display: 'block',
    objectFit: 'cover',
    objectPosition: '50% 0%',
    transformOrigin: '0 0',
    transform: `translate(${tx.toFixed(1)}%, ${ty.toFixed(1)}%) scale(${s.toFixed(2)})`,
    imageRendering: 'auto',
  }
}

const priceFormat = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const quotePrice = (n: number) => '¥' + priceFormat.format(n)
