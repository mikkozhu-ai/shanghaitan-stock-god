import type { Asset } from '../content/assets'

export interface AssetLiquidity {
  /** 单标的持仓市值上限（人民币）；按揭房产本身每套限持 1 套 */
  positionCap: number
  /** 大单免盘口冲击门槛（单笔成交额低于此值，额外大单滑点为 0） */
  freeNotional: number
  /** 超过门槛后的平方根盘口冲击基数 */
  impactBase: number
  /** 流动性档位说明 */
  tierLabel: string
}

/**
 * 各类标的流动性容量与大单冲击参数：
 * - 早期小资金（单笔 ≤ 50万~200万）零额外冲击；
 * - 千万/亿级大资金在中小盘/高波标的会遭遇真实盘口滑点与持仓上限，自然引导分散至蓝筹、外股、固收、大宗与房产。
 */
export function assetLiquidity(a: Asset, currentPrice = a.price): AssetLiquidity {
  if (a.down) {
    return { positionCap: Infinity, freeNotional: Infinity, impactBase: 0, tierLabel: '房产限购1套' }
  }
  let baseCap: number
  let freeNotional: number
  let tierLabel: string
  if (a.category === 'fi') {
    if (a.sector === '主权国债' || a.sector === '银行存单') {
      baseCap = 50_000_000
      freeNotional = 2_000_000
      tierLabel = '超大盘'
    } else if ((a.risk ?? 0) >= 0.04) {
      baseCap = 8_000_000
      freeNotional = 500_000
      tierLabel = '高息小盘'
    } else {
      baseCap = 15_000_000
      freeNotional = 800_000
      tierLabel = '机构债盘'
    }
  } else if (a.category === 'comm') {
    if (a.code === 'BTC') {
      baseCap = 12_000_000
      freeNotional = 600_000
      tierLabel = '高波数字盘'
    } else {
      baseCap = 30_000_000
      freeNotional = 1_500_000
      tierLabel = '国际大宗'
    }
  } else if (a.category === 'global') {
    if (a.vol <= 0.025) {
      baseCap = 25_000_000
      freeNotional = 1_200_000
      tierLabel = '海外巨盘'
    } else {
      baseCap = 15_000_000
      freeNotional = 800_000
      tierLabel = '海外成长'
    }
  } else if (a.category === 'cn') {
    if (a.vol <= 0.022) {
      baseCap = 15_000_000
      freeNotional = 800_000
      tierLabel = '沪深蓝筹'
    } else {
      baseCap = 8_000_000
      freeNotional = 500_000
      tierLabel = '高波中小盘'
    }
  } else {
    baseCap = Math.max(6_000_000, a.price * 4)
    freeNotional = 500_000
    tierLabel = '稀缺拍品'
  }
  const positionCap = Math.max(baseCap, Math.ceil(currentPrice * 10))
  const impactBase = Math.max(0.0025, a.vol * 0.25)
  return { positionCap, freeNotional, impactBase, tierLabel }
}

/** 平方根盘口冲击滑点率（单边封顶 6%）；低于免冲击门槛返回 0 */
export function marketImpactRate(a: Asset, notional: number, currentPrice = a.price): number {
  if (a.down || !Number.isFinite(notional) || notional <= 0) return 0
  const { freeNotional, impactBase } = assetLiquidity(a, currentPrice)
  if (notional <= freeNotional) return 0
  const excess = (notional - freeNotional) / freeNotional
  return Math.min(0.06, impactBase * Math.sqrt(excess))
}
