import { useId } from 'react'
import { money } from './format'

export function SparklineSvg({ data, color, label, detailed = false, basis, range }: {
  data: readonly number[]; color: string; label: string; detailed?: boolean; basis?: number; range?: [string, string]
}) {
  const gradient = useId()
  const values = data.length ? data : [0]
  const ticks = basis === undefined ? values : [...values, basis]
  const min = Math.min(...ticks)
  const max = Math.max(...ticks)
  const padding = (max - min) * .12 || Math.max(Math.abs(min) * .03, .1)
  const width = detailed ? 350 : 90
  const height = detailed ? 154 : 35
  const left = detailed ? 5 : 2
  const right = detailed ? 272 : width - 3
  const bottom = detailed ? 126 : height - 3
  const top = detailed ? 10 : 3
  const x = (index: number) => values.length === 1 ? right : left + index * (right - left) / (values.length - 1)
  const y = (value: number) => top + (max + padding - value) * (bottom - top) / (max - min + padding * 2)
  const path = values.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index)},${y(value)}`).join(' ')
  return <svg className={detailed ? 'chart detailed-chart' : 'chart sparkline'} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio={detailed ? "xMidYMid meet" : "none"} role="img" aria-label={label} style={{ color }}>
    <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="currentColor" stopOpacity=".27" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
    {detailed && [max, (min + max) / 2, min].map((tick, index) => {
      const value = max === min ? max + (1 - index) * padding * .75 : tick
      return <g key={index}><path d={`M${left},${y(value)}H${right}`} className="chart-grid" /><text x={right + 7} y={y(value) + 3}>{money(value)}</text></g>
    })}
    <path d={`${path} L${right},${bottom} H${x(0)} Z`} fill={`url(#${gradient})`} />
    {basis !== undefined && <g><path d={`M${left},${y(basis)}H${right}`} className="chart-basis" /><text x={right - 3} y={y(basis) - 5} textAnchor="end">成本 {money(basis)}</text></g>}
    <path d={path} fill="none" stroke="currentColor" strokeWidth={detailed ? 2 : 1.65} strokeLinejoin="round" strokeLinecap="round" />
    <circle cx={right} cy={y(values.at(-1)!)} r={detailed ? 3.1 : 2.2} fill="currentColor" />
    {detailed && range && <g><text x={left} y="148">{range[0]}</text><text x={right} y="148" textAnchor="end">{range[1]}</text></g>}
  </svg>
}
