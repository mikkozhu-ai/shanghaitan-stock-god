import type { Category } from './assets'

export interface Origin {
  name: string
  cash: number
  home?: string
  income: number
  living: number
  rent: number
  fee: number
  wind: Category
  swaps: number
}
export const origins: Record<'heir' | 'coder' | 'broker' | 'host', Origin> = {
  heir: { name: '本地二代', cash: 180000, home: 'al1', income: 9500, living: 5200, rent: 3500, fee: .0018, wind: 'alt', swaps: 1 },
  coder: { name: '张江码农', cash: 90000, income: 18500, living: 4500, rent: 3800, fee: .0014, wind: 'global', swaps: 1 },
  broker: { name: '券商牛马', cash: 65000, income: 14500, living: 4800, rent: 3200, fee: .0005, wind: 'fi', swaps: 1 },
  host: { name: 'KTV男模', cash: 45000, income: 11000, living: 3800, rent: 2800, fee: .002, wind: 'cn', swaps: 2 },
}
export type OriginId = keyof typeof origins
export const portraits = [
  { id: 'heir', name: '弄堂少东' }, { id: 'coder', name: '张江工程师' },
  { id: 'broker', name: '浦江经纪' }, { id: 'host', name: '夜场领班' },
  { id: 'female_pro', name: '资深投研' }, { id: 'female_collector', name: '海派藏家' },
] as const
export type Avatar = typeof portraits[number]['id']
