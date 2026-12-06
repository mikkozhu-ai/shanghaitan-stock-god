import { useMemo, useState } from 'react'
import { assets } from '../content/assets'
import { topicMeta } from '../content/beats'
import { npcById } from '../content/roster'
import { TICKS } from '../sim/calendar'
import { signalDateLabel } from '../sim/intel/signals'
import { tierArrows } from '../sim/intel/truth'
import { assetById, clock, type Game, type Signal } from '../sim/model'
import { Empty } from './Empty'
import { faceBoxImgStyle, percent, tone, yuan } from './format'
import { ListRow } from './ListRow'
import { Tabs } from './Tabs'

function PathSparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const high = Math.max(...values)
  const low = Math.min(...values)
  const points = values.map((v, i) => {
    const x = 2 + (i * 156) / Math.max(1, values.length - 1)
    const y = high === low ? 18 : 34 - ((v - low) / (high - low)) * 30
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
  const up = values[values.length - 1] >= values[0]
  return (
    <svg className={`intel-spark ${up ? 'up' : 'down'}`} viewBox="0 0 160 36" aria-label="真实走势小图">
      <line x1="0" y1="18" x2="160" y2="18" stroke="var(--line)" strokeDasharray="2 3" />
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function progressBar(from: number, until: number, now: number) {
  const span = Math.max(1, until - from)
  const pct = Math.max(0, Math.min(1, (now - from) / span))
  const filled = Math.round(pct * 3)
  return '▮'.repeat(filled) + '▯'.repeat(3 - filled)
}

function sourceLabel(s: Signal): string {
  if (s.source === 'npc') return npcById[s.sourceId ?? '']?.name ?? '人物'
  if (s.source === 'card') return s.cardName ?? '量化卡'
  if (s.source === 'field') return '调研'
  if (s.source === 'calendar') return '日历预告'
  if (s.source === 'street') return '街头风声'
  if (s.source === 'news') return '市场快讯'
  return '宏观月报'
}

function signalBrief(s: Signal): string {
  if (s.calm) return '风平浪静'
  if (s.creditWarning) return s.creditWarning
  if (s.source === 'card' && s.precise !== undefined) {
    return `${s.precise >= 0 ? '+' : ''}${(s.precise * 100).toFixed(2)}%`
  }
  return tierArrows(s.direction, s.strength)
}

function statusLabel(s: Signal, now: number): string {
  if (s.until > now && s.result === undefined) return `进行中 ${progressBar(s.from, s.until, now)}`
  if (s.source === 'news') return '已充分反映'
  if (s.source === 'card') return '✓ 精确'
  if (s.calm) return '✓ 准确'
  if (s.result === 'hit') return '✓ 说中'
  if (s.result === 'miss') return '✗ 说错'
  return '◆ 持平'
}

export function IntelBook({
  g,
  initialSignalId,
  onTrade,
  onOpenMail,
}: {
  g: Game
  initialSignalId?: string
  onTrade: (assetId: string, signalId?: string) => void
  onOpenMail?: (mailId: string) => void
}) {
  const now = clock(g)
  const [sourceFilter, setSourceFilter] = useState<'all' | 'npc' | 'card' | 'field' | 'calendar' | 'street'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired'>('all')
  const [assetFilter, setAssetFilter] = useState<string>('all')
  const [selectedId, setSelectedId] = useState<string>(initialSignalId ?? '')

  // 情报页仅归档私密前瞻情报（人物打听 + 道具卡测算）；公开市场新闻统一在「快讯」页签查看
  const privateSignals = useMemo(
    () => g.signals.filter(s => s.source !== 'news' && s.source !== 'report'),
    [g.signals],
  )

  const assetOptions = useMemo(() => {
    const ids = new Set(privateSignals.map(s => s.assetId))
    return assets.filter(a => ids.has(a.id))
  }, [privateSignals])

  const filtered = useMemo(() => {
    return [...privateSignals]
      .reverse()
      .filter(s => {
        if (sourceFilter !== 'all' && s.source !== sourceFilter) return false
        const active = s.until > now && s.result === undefined
        if (statusFilter === 'active' && !active) return false
        if (statusFilter === 'expired' && active) return false
        if (assetFilter !== 'all' && s.assetId !== assetFilter) return false
        return true
      })
  }, [privateSignals, sourceFilter, statusFilter, assetFilter, now])

  const current = filtered.find(s => s.id === selectedId) ?? filtered[0]

  // 本月统计汇总
  const monthStartTick = Math.floor(g.week / 4) * 4 * TICKS
  const monthSignals = privateSignals.filter(s => s.from >= monthStartTick)
  const settledNpc = privateSignals.filter(s => s.source === 'npc' && !s.calm && (s.result === 'hit' || s.result === 'miss'))
  const hitNpc = settledNpc.filter(s => s.result === 'hit').length
  const hitRate = settledNpc.length ? Math.round((hitNpc / settledNpc.length) * 100) : null
  const trackedPnl = privateSignals.reduce((sum, s) => sum + (s.playerPnl ?? 0), 0)

  const expired = current ? current.until <= now || current.result !== undefined : false
  const showPath = current && (expired || (current.source === 'card' && current.precise !== undefined))

  return (
    <div className="intel-book">
      <div className="intel-book-filters">
        <Tabs
          label="情报来源"
          value={sourceFilter}
          change={v => setSourceFilter(v)}
          items={[
            { id: 'all', label: '全部线索' },
            { id: 'npc', label: '人物打听' },
            { id: 'card', label: '道具卡' }, {id:'field',label:'调研'}, {id:'calendar',label:'日历'}, {id:'street',label:'街头'},
          ]}
        />
        <Tabs
          label="情报状态"
          value={statusFilter}
          change={v => setStatusFilter(v)}
          items={[
            { id: 'all', label: '全部状态' },
            { id: 'active', label: '进行中' },
            { id: 'expired', label: '已到期' },
          ]}
        />
        <label className="intel-asset-select">
          <span>标的</span>
          <select value={assetFilter} onChange={e => setAssetFilter(e.target.value)} aria-label="按标的筛选">
            <option value="all">全部</option>
            {assetOptions.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
      </div>

      <div className="intel-book-main">
        <section className="panel-list intel-book-list" aria-label="情报列表">
          {filtered.length ? filtered.map(s => {
            const npc = s.source === 'npc' && s.sourceId ? npcById[s.sourceId] : undefined
            const asset = assetById[s.assetId]
            return (
              <ListRow
                key={s.id}
                selected={current?.id === s.id}
                icon={npc ? <img src={npc.portrait} alt="" style={faceBoxImgStyle(npc.faceBox)} /> : <span className={`src-glyph ${s.source}`}>{s.source === 'news' ? '讯' : '◆'}</span>}
                title={`${asset?.name ?? s.assetId} · ${signalBrief(s)}`}
                subtitle={`${signalDateLabel(s.from)} ${sourceLabel(s)}${s.source === 'npc' && !s.calm ? ` · 可信度 ${Math.round(s.confidence * 100)}%` : ''} · 至 ${signalDateLabel(s.until)}`}
                info={statusLabel(s, now)}
                onClick={() => setSelectedId(s.id)}
              />
            )
              }) : <Empty text="暂无私密情报，去「行动」约见人物或使用道具卡获取（公开市场新闻在「快讯」页查看）" />}
        </section>

        <section className="panel-detail intel-book-detail">
          {current ? (
            <article className="intel-detail-card px-inset">
              <header className="intel-detail-head">
                <div>
                  <small>
                    {signalDateLabel(current.from)} → {signalDateLabel(current.until)} · {sourceLabel(current)}
                    {current.topic ? ' · ' + (topicMeta.find(t => t.id === current.topic)?.label ?? '') : ''}
                  </small>
                  <h3>
                    {assetById[current.assetId]?.name ?? current.assetId}　
                    <span className={current.direction > 0 ? 'up' : current.direction < 0 ? 'down' : ''}>{signalBrief(current)}</span>
                    {current.source === 'npc' && !current.calm && (
                      <span className="intel-conf-badge">可信度 {Math.round(current.confidence * 100)}%</span>
                    )}
                  </h3>
                </div>
                <span className="intel-status-pill">{statusLabel(current, now)}</span>
              </header>
              {current.quote && <p className="intel-detail-quote">“{current.quote}”</p>}
              {current.source === 'npc' && !current.calm && (
                <p className="intel-detail-meta">方向可信度：{Math.round(current.confidence * 100)}%</p>
              )}
              {showPath && current.actualPath && current.actualPath.length > 1 && (
                <div className="intel-detail-chart">
                  <small>{expired ? '期内真实走势' : '量化预测路径'}</small>
                  <PathSparkline values={current.actualPath} />
                </div>
              )}
              {expired && current.actualReturn !== undefined && (
                <p className="intel-detail-meta">
                  期内实际涨跌：<b className={tone(current.actualReturn)}>{percent(current.actualReturn * 100)}</b>
                </p>
              )}
              {current.playerPnl !== undefined && current.trackedSide && (
                <p className="intel-detail-meta">
                  据此{current.trackedSide === 'long' ? '做多' : '做空'}盈亏：
                  <b className={tone(current.playerPnl)}>{yuan(current.playerPnl)}</b>
                </p>
              )}
              <div className="intel-card-actions">
                <button className="px-raised gold" onClick={() => onTrade(current.assetId, current.id)}>去交易</button>
                {current.mailId && onOpenMail && (
                  <button className="px-raised" onClick={() => onOpenMail(current.mailId!)}>查看原信件</button>
                )}
              </div>
            </article>
          ) : <Empty text="选中左侧一条情报查看详情与复盘走势" />}
        </section>
      </div>

      <footer className="intel-book-foot px-inset">
        <span>本月情报 <b>{monthSignals.length}</b> 条</span>
        <span>人物命中率 <b>{hitRate !== null ? `${hitRate}%（${hitNpc}/${settledNpc.length}）` : '暂无复盘'}</b></span>
        <span>据此交易盈亏 <b className={tone(trackedPnl)}>{trackedPnl >= 0 ? '+' : ''}{yuan(trackedPnl)}</b></span>
      </footer>
    </div>
  )
}
