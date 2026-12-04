import type { Command } from '../sim/state'
import type { DockPanel } from './PanelShell'
export { LeftTradingDesk } from './TradingDesk'
export { TopBar } from './AccountBar'
export { RightMarketGrid } from './MarketGrid'
export { BottomLordDock } from './Dock'

export type Panel = DockPanel | 'positions' | 'retire' | ''
export type Send = (cmd: Command) => void
