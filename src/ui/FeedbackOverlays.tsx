import { npcById } from '../content/roster'
import { statColors } from '../content/statUnlocks'
import { milestoneByAmount } from '../content/tradeTitles'
import type { CloseSummary, RevealBanner, StatUnlockBanner } from '../sim/model'
import { faceBoxImgStyle, percent, tone, yuan } from './format'
import { statNames } from './Visuals'

export function RevealBannerToast({ banner, onDismiss }: { banner: RevealBanner; onDismiss: () => void }) {
  const npc = banner.npcId ? npcById[banner.npcId] : undefined
  const hit = banner.kind === 'hit'
  const moveLabel = banner.limitState === 'up'
    ? '涨停'
    : banner.limitState === 'down'
      ? '跌停'
      : percent(banner.movePct)
  const pnlSign = banner.pnl >= 0 ? '+' : '−'
  const pnlText = `${pnlSign}${yuan(Math.abs(banner.pnl))}`

  return (
    <button
      type="button"
      className={`reveal-banner px-frame ${hit ? 'is-hit' : 'is-trap'}`}
      role="status"
      onClick={onDismiss}
    >
      {npc && <span className="reveal-banner-avatar"><img src={npc.portrait} alt={npc.name} style={faceBoxImgStyle(npc.faceBox)} /></span>}
      <div className="reveal-banner-copy">
        {hit ? (
          <>
            <strong>
              【预判成功】{banner.leadDays > 0 ? `你提前 ${banner.leadDays} 天埋伏 ` : '精准切入 '}
              {banner.assetName} <span className="up">{moveLabel}</span>
            </strong>
            <small>
              浮盈 <b className={tone(banner.pnl)}>{pnlText}</b>
              {npc && ` · ${npc.name}的消息说中了`}
            </small>
          </>
        ) : (
          <>
            <strong>
              【踩雷】{banner.assetName} <span className="down">{moveLabel}</span>
            </strong>
            <small>
              浮亏 <b className={tone(banner.pnl)}>{pnlText}</b>
            </small>
          </>
        )}
      </div>
    </button>
  )
}

const coinOffsets = [8, 16, 24, 33, 42, 51, 60, 69, 78, 86, 92, 19]

export function CloseSummaryCard({ summary, onDismiss }: { summary: CloseSummary; onDismiss: () => void }) {
  const sign = summary.pnl >= 0 ? '+' : '−'
  return (
    <div
      className={`close-summary px-frame${summary.bigWin ? ' is-big-win' : ''}`}
      role="status"
      onClick={onDismiss}
    >
      {summary.bigWin && (
        <div className="coin-rain" aria-hidden="true">
          {coinOffsets.map((left, i) => (
            <i key={i} style={{ left: `${left}%`, animationDelay: `${(i % 4) * 90}ms` }} />
          ))}
        </div>
      )}
      <header>
        <strong>平仓 · {summary.assetName}（{summary.side === 'long' ? '多' : '空'}）</strong>
        <span className="close-verdict">{summary.title}</span>
      </header>
      <div className="close-metrics">
        <span>持有 <b>{summary.holdDays} 天</b></span>
        <span>收益率 <b className={tone(summary.retPct)}>{percent(summary.retPct)}</b></span>
        <span>盈亏 <b className={tone(summary.pnl)}>{sign}{yuan(Math.round(Math.abs(summary.pnl)))}</b></span>
      </div>
    </div>
  )
}

export function MilestoneCelebration({ amount, onDismiss }: { amount: number; onDismiss: () => void }) {
  const def = milestoneByAmount(amount)
  if (!def) return null
  return (
    <div className="milestone-shade" role="status" onClick={onDismiss}>
      <div className="milestone-card px-frame">
        <div className="coin-rain" aria-hidden="true">
          {coinOffsets.map((left, i) => (
            <i key={i} style={{ left: `${left}%`, animationDelay: `${(i % 5) * 80}ms` }} />
          ))}
        </div>
        <small>净资产里程碑达成</small>
        <h2>¥{def.label}</h2>
        <strong>{def.headline}</strong>
        <p>解锁：{def.unlockText}</p>
      </div>
    </div>
  )
}

export function StatUnlockCelebration({ unlock, onDismiss }: { unlock: StatUnlockBanner; onDismiss: () => void }) {
  const color = statColors[unlock.stat]
  return (
    <div className="milestone-shade" role="status" onClick={onDismiss}>
      <div className="milestone-card stat-unlock-card px-frame" style={{ borderColor: color }}>
        <small style={{ color }}>五维门槛突破</small>
        <h2 style={{ color }}>{statNames[unlock.stat]} {unlock.threshold}</h2>
        <strong>解锁：{unlock.label}</strong>
      </div>
    </div>
  )
}
