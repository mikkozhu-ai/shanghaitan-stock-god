import { PixelIcon } from './Visuals'
import type { Asset } from '../content/assets'
import { milestoneByAmount, netWorthMilestones } from '../content/tradeTitles'
import { assetById, type Game } from '../sim/model'
import { marketClosure } from '../sim/calendar'
import { netWorth, profit } from '../sim/trading'
import { Dialog } from './Dialog'
import { tone, yuan } from './format'
import type { Send } from './Workspace'

function WorthCurve({ g }: { g: Game }) {
  const cur = Math.round(netWorth(g))
  const raw = g.worthHistory.length ? [...g.worthHistory, { week: g.week, worth: cur }] : [{ week: 0, worth: Math.round(g.startingWorth) }, { week: g.week, worth: cur }]
  const values = raw.map(p => p.worth)
  const high = Math.max(...values, g.startingWorth)
  const low = Math.min(...values, g.startingWorth)
  const span = Math.max(1, high - low)
  const coords = raw.map((p, i) => ({
    ...p,
    x: 8 + (i * 304) / Math.max(1, raw.length - 1),
    y: 78 - ((p.worth - low) / span) * 66,
  }))
  const poly = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')
  const up = cur >= g.startingWorth

  return (
    <section className="worth-curve px-inset" aria-label="净资产曲线">
      <header className="worth-curve-head">
        <span>净资产走势</span>
        <small>
          已达成里程碑：{g.unlockedMilestones.length}/{netWorthMilestones.length}
        </small>
      </header>
      <svg viewBox="0 0 320 88" className={up ? 'up' : 'down'}>
        <line x1="8" y1="78" x2="312" y2="78" stroke="var(--line)" strokeDasharray="2 3" />
        <polyline points={poly} fill="none" stroke="currentColor" strokeWidth="2" />
        {coords.filter(c => c.milestone).map((c, i) => {
          const def = milestoneByAmount(c.milestone!)
          return (
            <g key={i}>
              <rect x={c.x - 3} y={c.y - 3} width="6" height="6" transform={`rotate(45 ${c.x} ${c.y})`} fill="var(--gold-hi)" stroke="#000" strokeWidth="1" />
              {def && <text x={c.x} y={Math.max(11, c.y - 6)} textAnchor="middle" fill="var(--gold-hi)" fontSize="12">¥{def.label}</text>}
            </g>
          )
        })}
      </svg>
    </section>
  )
}

export function Holdings({ g, send, close, locate }: { g: Game; send: Send; close: () => void; locate: (a: Asset) => void }) {
  const ids = [...Object.keys(g.positions), ...Object.keys(g.homes)]
  return (
    <Dialog title="持仓总览" close={close}>
      <WorthCurve g={g} />
      <div className="holdings-list">
        {ids.map(id => {
          const p = g.positions[id], h = g.homes[id]
          const closure = marketClosure(assetById[id].category, g)
          const pnl = p ? profit(p, g.quotes[id].price) : 0
          return (
            <article key={id}>
              <button onClick={() => locate(assetById[id])}>{assetById[id].name} <PixelIcon name="launch" /></button>
              <span>{p
                ? <>{p.side === 'short' ? '空' : '多'} {p.qty} · 浮盈亏 <b className={tone(pnl)}>{yuan(pnl)}</b></>
                : '贷款余额 ' + yuan(h.loan)}</span>
              <button disabled={!!closure} title={closure || undefined} onClick={() => send({ type: h ? 'sellHome' : 'close', id })}>
                {h ? '卖出结清' : '一键平仓'}
              </button>
            </article>
          )
        })}
        {!ids.length && (
          <div className="holdings-empty">
            <PixelIcon name="collect" />
            <b>当前空仓</b>
            <small>可用现金 {yuan(g.cash)} · 在右侧盘面点一个标的，从 10% 仓位试起</small>
          </div>
        )}
      </div>
    </Dialog>
  )
}
