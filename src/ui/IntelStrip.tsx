import { npcById } from '../content/roster'
import { eventDigestion } from '../sim/intel/newsCopy'
import { activeSignalsFor, signalDateLabel } from '../sim/intel/signals'
import { tierArrows } from '../sim/intel/truth'
import { clock, type Game, type Signal } from '../sim/model'
import { faceBoxImgStyle } from './format'

export function IntelStrip({
  g,
  assetId,
  highlightSignalId,
  onOpenMail,
}: {
  g: Game
  assetId: string
  highlightSignalId?: string
  onOpenMail?: (mailId: string) => void
}) {
  const now = clock(g)
  const list = activeSignalsFor(g, assetId, now).reverse()
  const fallback = g.quotes[assetId]?.insight

  if (!list.length && !fallback) return null

  function renderRow(s: Signal) {
    const flash = highlightSignalId === s.id ? ' intel-flash' : ''
    if (s.source === 'news') {
      const mail = s.mailId ? g.inbox.find(m => m.id === s.mailId) : undefined
      const dig = mail?.event && 'number' in mail.event ? eventDigestion(mail.event, now) : undefined
      const tail = dig ? (dig.finished ? '已充分反映' : `余波 ${dig.remainingDays} 日`) : (s.timingLabel ?? '余波中')
      return (
        <button
          key={s.id}
          type="button"
          className={`intel-strip-row is-news${flash}`}
          onClick={() => s.mailId && onOpenMail?.(s.mailId)}
          title="点击查看完整新闻"
        >
          <span className="strip-tag news">讯</span>
          <span className="strip-text">{s.quote ?? '市场快讯'}</span>
          <small className="strip-meta">{tail}</small>
        </button>
      )
    }
    if (s.source === 'card') {
      const val = s.precise !== undefined
        ? `${s.precise >= 0 ? '+' : ''}${(s.precise * 100).toFixed(2)}%`
        : s.creditWarning ?? tierArrows(s.direction, s.strength)
      const dirCls = s.direction > 0 ? 'up' : s.direction < 0 ? 'down' : ''
      return (
        <div key={s.id} className={`intel-strip-row is-card${flash}`}>
          <span className={`strip-tag card tier-${s.cardTier ?? 1}`}>◆</span>
          <span className="strip-text">{s.cardName ?? '量化报告'} <b className={dirCls}>{val}</b></span>
          <small className="strip-meta">至 {signalDateLabel(s.until)}</small>
        </div>
      )
    }
    if (s.source === 'field' || s.source === 'calendar' || s.source === 'street') {
      return <div key={s.id} className={'intel-strip-row'+flash}><b>{{field:'调研',calendar:'日历预告',street:'风声'}[s.source]}</b>
        <span className="strip-text">{s.quote}</span><small>至 {signalDateLabel(s.until)}</small></div>
    }
    const npc = s.sourceId ? npcById[s.sourceId] : undefined
    const dirCls = s.direction > 0 ? 'up' : s.direction < 0 ? 'down' : ''
    return (
      <div key={s.id} className={`intel-strip-row is-npc${flash}`}>
        {npc && <span className="strip-avatar"><img src={npc.portrait} alt="" style={faceBoxImgStyle(npc.faceBox)} /></span>}
        <span className="strip-text">
          {npc?.name ?? '人物'}{' '}
          {s.calm ? (
            <small>风平浪静</small>
          ) : (
            <b className={dirCls}>{tierArrows(s.direction, s.strength)}</b>
          )}
          {s.creditWarning && <span className="strip-warn">!</span>}
        </span>
        <small className="strip-meta">
          {s.timingLabel ?? ''}{!s.calm ? ` · 可信度${Math.round(s.confidence * 100)}%` : ''}
        </small>
      </div>
    )
  }

  return (
    <div className="intel-strip px-inset" aria-label="标的情报条">
      {list.length ? list.map(renderRow) : (
        <div className="intel-strip-row is-hint">
          <span className="strip-text">{fallback}</span>
        </div>
      )}
    </div>
  )
}
