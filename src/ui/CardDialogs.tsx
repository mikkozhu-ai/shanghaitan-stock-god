import { useState } from 'react'
import { isTargetValidForCard, tiers, verbMeta, type ItemId } from '../content/cards'
import { recycleCash } from '../sim/actions'
import { tierArrows } from '../sim/intel/truth'
import { assetById, itemById, type Game, type Signal } from '../sim/model'
import { Dialog } from './Dialog'
import { yuan } from './format'
import { CardFace, PixelIcon, type PixelIconName } from './Visuals'
import type { Send } from './Workspace'

function CardDetails({ id }: { id: ItemId }) {
  const c = itemById[id]
  const v = verbMeta[c.verb]
  return (
    <article className="card-detail">
      <CardFace id={id} />
      <div>
        <small className="card-detail-tag" style={{ color: v.color }}>
          <PixelIcon name={v.icon as PixelIconName} /> {tiers[c.tier - 1]} · {v.label}（{v.hint}）
        </small>
        <h3>{c.name}</h3>
        <p>{c.desc}</p>
      </div>
    </article>
  )
}

/** T027 §3.5：3 步以内用卡 —— 悬浮在盘面左侧/中央，不遮挡右侧热力格选标 */
export function CardDialog({
  g,
  slot,
  target,
  send,
  close,
  onUseInsight,
}: {
  g: Game
  slot: number
  target: string
  send: Send
  close: () => void
  onUseInsight?: (cardId: ItemId) => void
}) {
  const id = g.inventory[slot]
  const c = itemById[id]
  const a = assetById[target]
  const [direction, setDirection] = useState<1 | -1>(1)
  const targetValid = isTargetValidForCard(c, a, g)
  const cashBack = recycleCash(id)

  function confirmUse(dir: 1 | -1 = direction) {
    if (!targetValid) return
    if (c.verb === 'see') onUseInsight?.(id)
    send({ type: 'item', slot, id: target, direction: dir })
    close()
  }

  return (
    <aside className="card-use-stage px-frame" role="dialog" aria-label={`使用行动卡 · ${c.name}`}>
      <header className="card-use-head">
        <strong>使用行动卡</strong>
        <button type="button" className="px-raised panel-close" onClick={close} aria-label="取消">
          <PixelIcon name="close" />
        </button>
      </header>
      <CardDetails id={id} />

      {c.scope === 'target' && (
        <div className={'card-target-bar px-inset' + (targetValid ? ' is-ok' : ' is-invalid')}>
          <span>当前目标：<b>{a.name}</b></span>
          <small>{targetValid ? '点击右侧高亮标的可直接切换目标' : '当前标的不适用，请在右侧点击高亮标的'}</small>
        </div>
      )}

      {c.needsDirection ? (
        <div className="push-dir-row" role="group" aria-label="选择推涨或打压方向">
          <button
            type="button"
            className="px-raised push-up-btn"
            aria-pressed={direction === 1}
            disabled={!targetValid}
            onClick={() => setDirection(1)}
          >
            推涨 ▲
          </button>
          <button
            type="button"
            className="px-raised push-down-btn"
            aria-pressed={direction === -1}
            disabled={!targetValid}
            onClick={() => setDirection(-1)}
          >
            打压 ▼
          </button>
        </div>
      ) : null}

      <div className="decision">
        <button
          type="button"
          className="px-raised entry-cta"
          disabled={!targetValid}
          onClick={() => confirmUse(direction)}
        >
          {c.needsDirection
            ? `确认对 ${a.name} ${direction > 0 ? '推涨 ▲' : '打压 ▼'}`
            : c.scope === 'target' || c.scope === 'tab'
              ? `对 ${a.name} 使用`
              : '立即使用'}
        </button>
        <button
          type="button"
          className="px-raised"
          onClick={() => { send({ type: 'DISCARD_CARD', slot }); close() }}
        >
          回收换现（+{yuan(cashBack)}）
        </button>
      </div>
    </aside>
  )
}

export function QuantReportDialog({
  cardId,
  signals,
  summary,
  close,
}: {
  cardId: ItemId
  signals: Signal[]
  summary: string
  close: () => void
}) {
  const card = itemById[cardId]
  const primary = signals[0]
  const path = primary?.actualPath
  return (
    <Dialog title="透视报告" close={close}>
      <div className="quant-report">
        <small className="quant-sub">数据来源：{card.name}（{tiers[card.tier - 1]}）</small>
        <p className="quant-summary">{summary}</p>
        {signals.length > 0 && (
          <ul className="quant-rows px-inset">
            {signals.slice(0, 8).map(s => (
              <li key={s.id}>
                <b>{assetById[s.assetId]?.name ?? s.assetId}</b>
                <span className={s.direction > 0 ? 'up' : s.direction < 0 ? 'down' : ''}>
                  {s.precise !== undefined
                    ? `${s.precise >= 0 ? '+' : ''}${(s.precise * 100).toFixed(2)}%`
                    : s.creditWarning ?? tierArrows(s.direction, s.strength)}
                </span>
                <small>{s.timingLabel ?? ''}</small>
              </li>
            ))}
          </ul>
        )}
        {path && path.length > 1 && primary?.precise !== undefined && (() => {
          const high = Math.max(...path), low = Math.min(...path)
          const pts = path.map((v, i) => `${(2 + (i * 196) / (path.length - 1)).toFixed(1)},${(high === low ? 22 : 40 - ((v - low) / (high - low)) * 34).toFixed(1)}`).join(' ')
          return (
            <div className="quant-path px-inset">
              <small>未来路径推演</small>
              <svg viewBox="0 0 200 44" className={primary.precise >= 0 ? 'up' : 'down'}>
                <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
            </div>
          )
        })()}
        <div className="decision">
          <button className="px-raised gold" onClick={close}>确认收起</button>
        </div>
      </div>
    </Dialog>
  )
}

export function ReplaceDialog({ g, send }: { g: Game; send: Send }) {
  const newCard = g.pendingCard!
  return (
    <Dialog title="手牌已满 · 替换行动卡">
      <CardDetails id={newCard} />
      <p>选一张旧卡替换，被换下或放弃的卡将按品质折算为现金。</p>
      <div className="replacement">
        {g.inventory.map((id, slot) => (
          <button key={slot} className="px-raised" onClick={() => send({ type: 'REPLACE_CARD', slot })}>
            <CardFace id={id} />
            <span>替换并回收 +{yuan(recycleCash(id))}</span>
          </button>
        ))}
      </div>
      <button className="px-raised" onClick={() => send({ type: 'REPLACE_CARD', slot: null })}>
        直接回收新卡（+{yuan(recycleCash(newCard))}）
      </button>
    </Dialog>
  )
}
