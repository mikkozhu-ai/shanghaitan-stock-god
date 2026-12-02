import type { Category } from './assets'
export interface Regime { id: string; name: string; drift: Record<Category, number>; stress: number }
// 各栏为每周预期变动。信用压力决定信用折价与减记频率。
export const regimes: readonly Regime[] = [
  { id: 'liquidity', name: '宽松流动性潮', drift: { cn: .005, global: .004, fi: .001, comm: .002, alt: .004 }, stress: 0 },
  { id: 'credit', name: '信用紧缩与固收违约潮', drift: { cn: -.005, global: -.003, fi: .0002, comm: -.001, alt: -.004 }, stress: 1 },
  { id: 'tech', name: '硬科技算力爆发', drift: { cn: .003, global: .008, fi: 0, comm: .002, alt: .001 }, stress: 0 },
  { id: 'energy', name: '能源与大宗滞胀', drift: { cn: -.002, global: -.003, fi: -.0005, comm: .008, alt: .001 }, stress: .12 },
  { id: 'art', name: '消费与藏品卡牌狂热', drift: { cn: .004, global: .002, fi: 0, comm: .001, alt: .009 }, stress: 0 },
  { id: 'build', name: '浦东基建与楼市扩张', drift: { cn: .004, global: .001, fi: .0003, comm: .005, alt: .006 }, stress: 0 },
  { id: 'crash', name: '跨市场黑天鹅闪崩', drift: { cn: -.012, global: -.014, fi: .0001, comm: -.01, alt: -.009 }, stress: .75 },
  { id: 'repair', name: '温和震荡修复', drift: { cn: .002, global: .0015, fi: .0004, comm: .001, alt: .0008 }, stress: 0 },
]
