import { topicMeta } from '../content/beats'
import { npcById } from '../content/roster'
import { tierArrows } from '../sim/intel/truth'
import { assetById, type Signal } from '../sim/model'
import { magnitudeBandText } from '../sim/statUnlocks'
import { faceBoxImgStyle } from './format'

function confBar(confidence: number) {
  const filled = Math.max(1, Math.min(5, Math.round(confidence * 5)))
  return '▮'.repeat(filled) + '▯'.repeat(5 - filled)
}

function directionSummary(signal: Signal): string {
  if (signal.calm) return '近期风平浪静'
  const verb = signal.direction > 0
    ? (signal.strength === 3 ? '大幅走强' : signal.strength === 2 ? '明显上涨' : '偏强震荡')
    : (signal.strength === 3 ? '大幅承压' : signal.strength === 2 ? '明显回调' : '偏弱震荡')
  return `${signal.timingLabel ? signal.timingLabel + ' · ' : ''}${verb}`
}

export function IntelCard({
  signal,
  showMagnitude = false,
  flying = false,
  feedbackText,
  onTrade,
  onCollect,
}: {
  signal: Signal
  showMagnitude?: boolean
  flying?: boolean
  feedbackText?: string
  onTrade: (assetId: string, signalId: string) => void
  onCollect: (signalId: string) => void
}) {
  const npc = signal.sourceId ? npcById[signal.sourceId] : undefined
  const asset = assetById[signal.assetId]
  const topicLabel = topicMeta.find(t => t.id === signal.topic)?.label ?? '情报'
  const dirClass = signal.calm || signal.direction === 0 ? 'flat' : signal.direction > 0 ? 'up' : 'down'
  const confPct = Math.round(signal.confidence * 100)

  return (
    <div className={`intel-deliver-shade${flying ? ' is-flying' : ''}`} role="dialog" aria-label="情报卡">
      <div className="intel-deliver-wrap">
        <section className={`intel-card-deliver dir-${dirClass}${flying ? ' fly-out' : ''}`}>
          <header className="intel-deliver-head">
            <span className="intel-card-src">
              {npc && <span className="intel-avatar"><img src={npc.portrait} alt="" style={faceBoxImgStyle(npc.faceBox)} /></span>}
              <strong>{npc?.name ?? '联络人'} · {topicLabel}</strong>
            </span>
            <span className="intel-conf" title={`方向可信度 ${confPct}%`}>
              <b>可信度 {confPct}%</b>
              <span className="conf-bars" aria-hidden="true">{confBar(signal.confidence)}</span>
            </span>
          </header>

          <div className="intel-deliver-body">
            <h3 className="intel-deliver-asset">{asset?.name ?? signal.assetId}</h3>
            <div className="intel-deliver-signal">
              <span className={`intel-deliver-arrows ${dirClass}`}>
                {signal.calm ? '◆' : tierArrows(signal.direction, signal.strength)}
              </span>
              <div className="intel-deliver-desc">
                <strong>{directionSummary(signal)}</strong>
                {showMagnitude && !signal.calm && (
                  <small className="intel-mag-band">预估幅度 {magnitudeBandText(signal.direction, signal.strength)}</small>
                )}
                {signal.creditWarning && <span className="intel-tag warn">{signal.creditWarning}</span>}
                {signal.drawdownBand && <small>回撤风险：{signal.drawdownBand}</small>}
              </div>
            </div>
            {signal.quote && <p className="intel-card-quote">“{signal.quote}”</p>}
          </div>

          <div className="intel-card-actions">
            <button type="button" className="px-raised entry-cta" onClick={() => onTrade(signal.assetId, signal.id)}>
              去交易
            </button>
            <button type="button" className="px-raised" onClick={() => onCollect(signal.id)}>
              收进情报网
            </button>
          </div>
        </section>

        {feedbackText && (
          <div className="meeting-float-below" role="status">
            {feedbackText}
          </div>
        )}
      </div>
    </div>
  )
}
