import { hasPassive } from '../sim/model'
import { useEffect, useRef, type CSSProperties } from 'react'
import { assets, categories, type Asset, type Category } from '../content/assets'
import { isTargetValidForCard, verbMeta, type ItemId } from '../content/cards'
import { BARS_PER_DAY, BARS_PER_SESSION, marketClosure } from '../sim/calendar'
import { activeSignalsFor } from '../sim/intel/signals'
import { active, clock, itemById, type Game, type Signal } from '../sim/model'
import { hasPendingDefault } from '../sim/prices'
import { profit } from '../sim/trading'
import { change, percent, quotePrice, tone, yuan } from './format'
import { tabArrows } from './Tabs'
import { PixelIcon } from './Visuals'

export function completedBars(g: Game, category: Category) {
  const elapsed = g.tick % BARS_PER_DAY + Number(g.closed)
  if (category === 'comm') return elapsed
  if (category !== 'global') return Math.min(elapsed, BARS_PER_SESSION)
  if (g.session === 'night') return elapsed - BARS_PER_SESSION
  return g.week || g.tick >= BARS_PER_DAY ? BARS_PER_SESSION : 0
}

/** 迷你分时面积图：横轴按全天柱数铺开（盘中从左往右长），纵轴以开盘价为基线 */
function MiniArea({ values, open, total }: { values: number[]; open: number; total: number }) {
  const high = Math.max(open, ...values), low = Math.min(open, ...values)
  const y = (v: number) => high === low ? 12 : 2 + (high - v) / (high - low) * 20
  const x = (i: number) => +(i * 100 / Math.max(1, total)).toFixed(2)
  const base = +y(open).toFixed(2)
  const line = values.map((v, i) => x(i) + ',' + y(v).toFixed(2)).join(' ')
  return <svg className="mini-line" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
    <path d={`M0 ${base}H100`} className="mini-base" vectorEffect="non-scaling-stroke" />
    {values.length > 1 && <>
      <polygon points={`0,${base} ${line} ${x(values.length - 1)},${base}`} className="mini-fill" />
      <polyline points={line} className="mini-stroke" vectorEffect="non-scaling-stroke" />
    </>}
  </svg>
}

/**
 * 热力分档：4 档离散色阶，阈值按资产类别的日波动归一，
 * 让国债 ±0.1% 和个股 ±2% 在各自页签里同样“亮得起来”。
 */
const heatSteps: Record<Category, readonly number[]> = {
  cn: [.3, 1, 2.5, 5],
  global: [.3, 1, 2.5, 5],
  fi: [.04, .12, .35, 1],
  comm: [.4, 1.2, 3, 6],
  alt: [.2, .6, 1.5, 4],
}
export function heatLevel(pct: number, category: Category) {
  const size = Math.abs(pct)
  const level = heatSteps[category].filter(step => size >= step).length
  return level ? (pct < 0 ? 'd' : 'u') + level : '0'
}

interface CornerBadge { key: string; glyph: string; className: string; title: string; style?: CSSProperties }

function buildIntelBadges(signals: Signal[]): CornerBadge[] {
  const badges: CornerBadge[] = []
  const card = signals.filter(s => s.source === 'card').sort((a, b) => (b.cardTier ?? 1) - (a.cardTier ?? 1))[0]
  if (card) {
    badges.push({
      key: 'card',
      glyph: '◆',
      className: `ib-card tier-${card.cardTier ?? 1}`,
      title: `道具卡透视：${card.cardName ?? '量化报告'}`,
    })
  }
  const news = signals.find(s => s.source === 'news')
  if (news) {
    badges.push({
      key: 'news',
      glyph: '讯',
      className: 'ib-news',
      title: `新闻余波：${news.quote ?? '市场快讯'}`,
    })
  }
  const npcs = signals.filter(s => s.source === 'npc' && !s.calm && s.direction !== 0)
  if (npcs.length) {
    const hasUp = npcs.some(s => s.direction === 1)
    const hasDown = npcs.some(s => s.direction === -1)
    if (hasUp && hasDown) {
      badges.push({
        key: 'npc-conflict',
        glyph: '⇅',
        className: 'ib-conflict',
        title: '多位人物说法相反，请查看交易台情报条',
      })
    } else {
      const best = [...npcs].sort((a, b) => b.confidence - a.confidence)[0]
      const opacity = +(0.5 + Math.max(0, Math.min(1, (best.confidence - 0.55) / 0.43)) * 0.5).toFixed(2)
      badges.push({
        key: 'npc',
        glyph: best.direction > 0 ? '▲' : '▼',
        className: best.direction > 0 ? 'ib-npc up' : 'ib-npc down',
        title: `人物情报（可信度 ${Math.round(best.confidence * 100)}%）`,
        style: { opacity },
      })
    }
  }
  return badges.slice(0, 3)
}

function QuoteTile({
  g,
  a,
  selected,
  select,
  bars,
  targetingCardId,
}: {
  g: Game
  a: Asset
  selected: boolean
  select: (a: Asset) => void
  bars: number
  targetingCardId?: ItemId
}) {
  const q = g.quotes[a.id], pct = change(q), pos = g.positions[a.id], side = pos?.side
  const heldPnl = pos ? Math.round(profit(pos, q.price)) : null
  const flash = useRef<HTMLSpanElement>(null), previous = useRef(q.price)
  useEffect(() => {
    const movement = q.price - previous.current
    previous.current = q.price
    if (!movement || flash.current?.closest('[data-reduced=true]') || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const animation = flash.current?.animate([{ borderColor: movement > 0 ? 'var(--up)' : 'var(--down)' }, { borderColor: 'transparent' }], 250)
    return () => animation?.cancel()
  }, [q.price])
  const now = clock(g)
  const signals = activeSignalsFor(g, a.id, now)
  const intelBadges = buildIntelBadges(signals)
  const warn = (hasPassive(g, 'riskIcons') || q.insight.includes('减记') || signals.some(s => !!s.creditWarning)) &&
    hasPendingDefault(q, a.category, g.tick + Number(g.closed))
  const values = bars ? [q.open, ...q.history.slice(-bars)] : [q.price]
  const total = a.category === 'comm' ? BARS_PER_DAY : BARS_PER_SESSION
  const limitState = q.limitState
  const heldLimitUp = limitState === 'up' && side === 'long'

  // T027 §3.5：生效中的行动卡角落显示动词 + 剩余天数（如 推 3日）
  const activeEff = g.effects.find(e => e.assetId === a.id && e.until > now)
  const activeEffectBadge = activeEff && itemById[activeEff.id as ItemId]
    ? {
        verb: itemById[activeEff.id as ItemId].verb,
        days: Math.max(1, Math.ceil((activeEff.until - now) / BARS_PER_DAY)),
        name: itemById[activeEff.id as ItemId].name,
      }
    : pos && (pos.stopUntil ?? 0) > now
      ? { verb: 'guard' as const, days: Math.max(1, Math.ceil(((pos.stopUntil ?? now) - now) / BARS_PER_DAY)), name: '止损便签' }
      : null

  // 用卡选标高亮：可用标的高亮，其余变暗
  const targetCard = targetingCardId ? itemById[targetingCardId] : undefined
  const targetClass = targetCard?.scope === 'target'
    ? (isTargetValidForCard(targetCard, a, g) ? ' is-card-valid' : ' is-card-dim')
    : ''

  const pnlLabel = heldPnl === null ? '' : (heldPnl >= 0 ? '+' : '−') + yuan(Math.abs(heldPnl))
  const hasFoot = heldPnl !== null || intelBadges.length > 0
  return <button className={'quote px-raised' + (limitState ? ' is-limit-' + limitState : '') + targetClass} data-heat={heatLevel(pct, a.category)} aria-pressed={selected} onClick={() => select(a)}>
    <span className="tile-head"><strong>{a.name}</strong><span className="badges">{side || g.homes[a.id] ? <i className="side-badge">{side === 'short' ? '空' : '多'}</i> : null}
      {(active(g, 'shield', a.id) || active(g, 'put', a.id)) && <PixelIcon name="shield" />}
      {a.rating && <i>{a.rating}</i>}{!!warn && <i className="warn" title="违约预警">!</i>}</span>
      {heldPnl !== null && <small className={'head-pnl ' + tone(heldPnl)}>{pnlLabel}</small>}
    </span>
    <span className="tile-meta-row">
      <small className="tile-code">{a.code}</small>
      <small className="tile-price">{quotePrice(q.price)}</small>
      {(activeEffectBadge || limitState) && (
        <span className="tile-status-pills">
          {activeEffectBadge && (
            <span
              className={`tile-effect-pill verb-${activeEffectBadge.verb}`}
              style={{ borderColor: verbMeta[activeEffectBadge.verb].color, color: verbMeta[activeEffectBadge.verb].color }}
              title={`${activeEffectBadge.name} · 剩余 ${activeEffectBadge.days} 个交易日`}
            >
              {verbMeta[activeEffectBadge.verb].label} {activeEffectBadge.days}日
            </span>
          )}
          {limitState && (
            <span className={'limit-stamp ' + limitState + (heldLimitUp ? ' held-spark' : '')} aria-label={limitState === 'up' ? '涨停' : '跌停'}>
              {limitState === 'up' ? '涨停' : '跌停'}
              {heldLimitUp && <span className="limit-sparks" aria-hidden="true" />}
            </span>
          )}
        </span>
      )}
    </span>
    <span className={'tile-mid ' + tone(pct)}>
      <b className={'heat-pct ' + tone(pct)}>{percent(pct)}</b>
      <small className="tile-price tile-price-mid">{quotePrice(q.price)}</small>
    </span>
    <span className={'tile-spark ' + tone(pct)}>
      <MiniArea values={values} open={q.open} total={total} />
    </span>
    {hasFoot && (
      <span className="tile-foot">
        {heldPnl !== null && (
          <span key={heldPnl} className={'tile-pnl ' + tone(heldPnl)}>
            <span className="pnl-word">{heldPnl >= 0 ? '浮盈 ' : '浮亏 '}</span>{pnlLabel}
          </span>
        )}
        {!!intelBadges.length && (
          <span className="tile-intel-badges" aria-label="标的情报角标">
            {intelBadges.map(b => <i key={b.key} className={b.className} title={b.title} style={b.style}>{b.glyph}</i>)}
          </span>
        )}
      </span>
    )}
    <span className="tick-flash" ref={flash} aria-hidden="true" />
  </button>
}

export function RightMarketGrid({
  g,
  asset,
  select,
  targetingCardId,
}: {
  g: Game
  asset: Asset
  select: (a: Asset) => void
  targetingCardId?: ItemId
}) {
  const list = assets.filter(a => a.category === asset.category)
  const bars = completedBars(g, asset.category)
  const now = clock(g)

  // T028：汇总所有持仓与有效情报标的，供跨页签一键直达，省去 5 页盲翻
  const heldIds = new Set<string>([...Object.keys(g.positions), ...Object.keys(g.homes)])
  const activeTipByAsset = new Map<string, Signal>()
  for (const s of g.signals) {
    if ((s.source !== 'npc' && s.source !== 'card') || s.calm) continue
    if (s.until <= now || s.result !== undefined) continue
    const prev = activeTipByAsset.get(s.assetId)
    if (!prev || s.confidence > prev.confidence) activeTipByAsset.set(s.assetId, s)
  }
  const heldQuick: { asset: Asset; kind: 'held' | 'tip'; label: string; toneCls: string; score: number }[] = []
  const tipQuick: { asset: Asset; kind: 'held' | 'tip'; label: string; toneCls: string; score: number }[] = []
  for (const a of assets) {
    if (heldIds.has(a.id)) {
      const pos = g.positions[a.id]
      if (pos) {
        const pnl = profit(pos, g.quotes[a.id].price)
        const ret = pos.margin > 0 ? (pnl / pos.margin) * 100 : 0
        heldQuick.push({ asset: a, kind: 'held', label: `${a.name} ${ret >= 0 ? '+' : ''}${ret.toFixed(1)}%`, toneCls: tone(pnl), score: Math.abs(pnl) })
      } else {
        heldQuick.push({ asset: a, kind: 'held', label: `${a.name} 产`, toneCls: 'flat', score: 0 })
      }
    } else if (activeTipByAsset.has(a.id)) {
      const sig = activeTipByAsset.get(a.id)!
      const arrow = sig.direction > 0 ? '▲' : sig.direction < 0 ? '▼' : '◆'
      tipQuick.push({ asset: a, kind: 'tip', label: `${a.name} ${arrow}`, toneCls: sig.direction > 0 ? 'up' : sig.direction < 0 ? 'down' : 'flat', score: sig.confidence })
    }
  }
  heldQuick.sort((x, y) => y.score - x.score)
  tipQuick.sort((x, y) => y.score - x.score)
  const quickItems = [...heldQuick, ...tipQuick]
  const quickRef = useRef<HTMLDivElement>(null)

  return <section className="market px-frame" aria-label="全景热力矩阵"><nav className="market-tabs" role="tablist" aria-label="市场" onKeyDown={tabArrows}>
    {(Object.keys(categories) as Category[]).map(cat => {
      const reason = marketClosure(cat, g)
      const group = assets.filter(a => a.category === cat)
      const mean = group.reduce((sum, a) => sum + change(g.quotes[a.id]), 0) / group.length
      const current = cat === asset.category
      const heldCount = group.filter(a => heldIds.has(a.id)).length
      const tipCount = group.filter(a => activeTipByAsset.has(a.id)).length
      return <button key={cat} role="tab" aria-selected={current} tabIndex={current ? 0 : -1} className={current ? 'selected' : 'px-raised'}
        title={reason || categories[cat]} onClick={() => select(group[0])}><strong><span className="folder-icon"><PixelIcon name={cat === 'alt' ? 'collect' : cat} />
          {reason && <PixelIcon name="moon" />}</span>{categories[cat]}</strong>
        <span className="market-tab-sub">
          <small className={reason ? 'closed' : tone(mean)}>{reason ? '休市' : percent(mean)}</small>
          {heldCount > 0 && <i className="tab-pip is-held" title={`本页持有 ${heldCount} 项`}>持{heldCount}</i>}
          {tipCount > 0 && <i className="tab-pip is-tip" title={`本页有 ${tipCount} 条有效情报`}>讯{tipCount}</i>}
        </span></button>
    })}</nav>
    {quickItems.length > 0 && (
      <div className="market-quick-strip" aria-label="持仓与情报速切条">
        <small className="quick-label" title="滚动滚轮可横向浏览全部持仓与情报标的">
          速切{quickItems.length > 6 ? `·${quickItems.length}` : ''}
        </small>
        <div
          className="quick-chips"
          ref={quickRef}
          onWheel={e => {
            if (!quickRef.current || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
            quickRef.current.scrollLeft += e.deltaY
          }}
        >
          {quickItems.slice(0, 24).map(item => (
            <button
              key={item.asset.id}
              type="button"
              className={`quick-chip px-raised is-${item.kind}${item.asset.id === asset.id ? ' is-current' : ''}`}
              onClick={() => select(item.asset)}
            >
              <span className={item.toneCls}>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    )}
    <div className={'quotes' + (list.length === 4 ? ' four' : '')}>{list.map(a =>
      <QuoteTile key={a.id} a={a} g={g} bars={bars} selected={asset.id === a.id} select={select} targetingCardId={targetingCardId} />)}</div></section>
}
