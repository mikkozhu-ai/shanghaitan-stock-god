import { useEffect, useMemo, useRef, useState } from 'react'
import { hostessById, hostesses, hostessesByTier, hostessTierById, type Hostess, type HostessTier } from '../../content/hostesses'
import { decideLiarsDiceAction } from '../../sim/minigames/liarsDice/ai'
import { applyAction, createLiarsDiceGame, legalActions, type LiarsDiceAction, type LiarsDiceState } from '../../sim/minigames/liarsDice/game'
import { createRng, type Rng } from '../../sim/minigames/rng'
import { HOSTESS_ALT_UNLOCK_STREAK, isHostessAltActive, isHostessAltUnlocked, ktvCost, ktvRoundsForTier, PLAYER_SEAT_ID } from '../../sim/minigameFlow'
import type { Game } from '../../sim/model'
import { yuan } from '../format'
import { PixelIcon } from '../Visuals'
import type { Send } from '../Workspace'

const TIER_ORDER: HostessTier[] = ['normal', 'blue', 'purple', 'gold', 'red']
const QUALITY_NAMES = ['普通道具', '精良道具', '优质道具', '稀有道具', '史诗道具', '顶级道具'] as const
const PIP_LAYOUTS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
}

function PixelDie({ face, wild, hit }: { face: number; wild?: boolean; hit?: boolean }) {
  const pips = PIP_LAYOUTS[face] ?? PIP_LAYOUTS[1]
  return (
    <svg className={'pixel-die' + (wild ? ' is-wild' : '') + (hit ? ' is-hit' : '')} viewBox="0 0 100 100" aria-label={`${face}点`}>
      <rect x="4" y="4" width="92" height="92" rx="12" fill="#f3ead3" stroke="#2c2419" strokeWidth="6" />
      {pips.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={face === 1 ? 14 : 9.5} fill={face === 1 || face === 4 ? '#c93a32' : '#1b201c'} />
      ))}
    </svg>
  )
}

function HostessSprite({ g, hostess, className }: { g: Game; hostess: Hostess; className?: string }) {
  const useAlt = isHostessAltActive(g, hostess.id)
  const [fallback, setFallback] = useState(false)
  useEffect(() => { setFallback(false) }, [hostess.id, useAlt])
  const src = useAlt && !fallback ? hostess.altPortrait : hostess.portrait
  return (
    <img
      src={src}
      alt={hostess.name}
      className={className}
      onError={() => { if (useAlt && !fallback) setFallback(true) }}
    />
  )
}

function formatBid(bid: { count: number; face: number; zhai: boolean }) {
  return `${bid.count} 个 ${bid.face}（${bid.zhai ? '斋' : '飞'}）`
}

export function KtvDiceModal({
  g,
  send,
  close,
  reduced = false,
}: {
  g: Game
  send: Send
  close: () => void
  reduced?: boolean
}) {
  const session = g.activeMinigame?.kind === 'ktv' ? g.activeMinigame : null
  const hostess = session ? hostessById[session.hostessId] : null
  const tierCfg = session ? hostessTierById[session.tier] : null
  const totalRounds = session ? ktvRoundsForTier(session.tier) : 1

  // 选人状态：顶部 5 档筛选（默认普卡），左侧直接展示大立绘 + 人名
  const [filterTier, setFilterTier] = useState<HostessTier>('normal')
  const visibleHostesses = hostessesByTier[filterTier]
  const [pickedId, setPickedId] = useState<string>(() => hostessesByTier.normal[0]?.id ?? hostesses[0].id)
  const pickedHostess = useMemo(() => {
    const found = visibleHostesses.find(h => h.id === pickedId)
    return found ?? visibleHostesses[0] ?? hostesses[0]
  }, [visibleHostesses, pickedId])

  const [entered, setEntered] = useState(false)
  const [roundIdx, setRoundIdx] = useState(0)
  const [wins, setWins] = useState(0)
  const [losses, setLosses] = useState(0)
  const [state, setState] = useState<LiarsDiceState | null>(null)
  const [banner, setBanner] = useState('')
  const [bidCount, setBidCount] = useState(3)
  const [bidFace, setBidFace] = useState(2)
  const [bidZhai, setBidZhai] = useState(false)

  const aiRngRef = useRef<Rng | null>(null)
  const roundsLogRef = useRef<LiarsDiceAction[][]>([])
  const nextFirstRef = useRef<string>(PLAYER_SEAT_ID)

  // 初始化新会话或新一把（首把玩家先手，此后永远输家先手）
  useEffect(() => {
    if (!session || !hostess) {
      setEntered(false)
      setRoundIdx(0)
      setWins(0)
      setLosses(0)
      setState(null)
      roundsLogRef.current = []
      nextFirstRef.current = PLAYER_SEAT_ID
      return
    }
    const dealRng = createRng(session.roundSeeds[roundIdx])
    aiRngRef.current = createRng((session.roundSeeds[roundIdx] ^ 0xa5a5a5a5) >>> 0)
    const firstPlayerId = roundIdx === 0 ? PLAYER_SEAT_ID : nextFirstRef.current
    const next = createLiarsDiceGame({ playerIds: [PLAYER_SEAT_ID, hostess.id], firstPlayerId }, dealRng)
    if (!roundsLogRef.current[roundIdx]) roundsLogRef.current[roundIdx] = []
    setState(next)
    setBanner(
      roundIdx === 0
        ? '你的先手，先叫点吧'
        : firstPlayerId === PLAYER_SEAT_ID
          ? '输家先手，这把你先叫'
          : `输家先手，${hostess.name} 先叫点…`,
    )
    setBidCount(3)
    setBidFace(2)
    setBidZhai(false)
  }, [session?.hostessId, session?.roundSeeds[0], roundIdx])

  // 陪侍入场演出自动进入对局
  useEffect(() => {
    if (!session || entered) return
    const t = window.setTimeout(() => setEntered(true), reduced ? 40 : 700)
    return () => window.clearTimeout(t)
  }, [session, entered, reduced])

  const legal = useMemo(
    () => (state && state.status === 'playing' && state.currentPlayerId === PLAYER_SEAT_ID
      ? legalActions(state, PLAYER_SEAT_ID)
      : []),
    [state],
  )

  useEffect(() => {
    if (!legal.length) return
    const validBidNow = legal.some(
      a => a.type === 'bid' && a.bid.count === bidCount && a.bid.face === bidFace && a.bid.zhai === (bidFace === 1 || bidZhai),
    )
    if (!validBidNow) {
      const firstBid = legal.find((a): a is Extract<LiarsDiceAction, { type: 'bid' }> => a.type === 'bid')
      if (firstBid) {
        setBidCount(firstBid.bid.count)
        setBidFace(firstBid.bid.face)
        setBidZhai(firstBid.bid.zhai)
      }
    }
  }, [legal, bidCount, bidFace, bidZhai])

  useEffect(() => {
    if (!session || !hostess || !entered || !state || state.status !== 'playing') return
    if (state.currentPlayerId !== hostess.id) return
    const t = window.setTimeout(() => {
      const aiAction = decideLiarsDiceAction(state, hostess.id, hostess.ai, aiRngRef.current!)
      const res = applyAction(state, hostess.id, aiAction)
      if (!res.ok) return
      setState(res.state)
      if (aiAction.type === 'bid') {
        setBanner(`${hostess.name} 叫了 ${formatBid(aiAction.bid)}`)
      } else if (res.state.status === 'finished') {
        const won = res.state.winnerId === PLAYER_SEAT_ID
        nextFirstRef.current = won ? hostess.id : PLAYER_SEAT_ID
        if (won) setWins(w => w + 1)
        else setLosses(l => l + 1)
        setBanner(won ? `${hostess.name} 开你却失算，本把你赢！` : `${hostess.name} 抓到你吹牛，本把她赢`)
      }
    }, reduced ? 20 : 420)
    return () => window.clearTimeout(t)
  }, [session, hostess, entered, state, reduced])

  function submitPlayerAction(action: LiarsDiceAction) {
    if (!state || state.status !== 'playing' || state.currentPlayerId !== PLAYER_SEAT_ID) return
    const res = applyAction(state, PLAYER_SEAT_ID, action)
    if (!res.ok) return
    roundsLogRef.current[roundIdx] = [...(roundsLogRef.current[roundIdx] ?? []), action]
    setState(res.state)
    if (action.type === 'bid') {
      setBanner(`你叫了 ${formatBid(action.bid)}`)
    } else if (res.state.status === 'finished') {
      const won = res.state.winnerId === PLAYER_SEAT_ID
      nextFirstRef.current = won ? hostess!.id : PLAYER_SEAT_ID
      if (won) setWins(w => w + 1)
      else setLosses(l => l + 1)
      setBanner(won ? '开盅成功！本把你赢' : '开盅失算，点数够了，本把她赢')
    }
  }

  function finishOrNextRound() {
    if (roundIdx + 1 < totalRounds) {
      setRoundIdx(r => r + 1)
    } else {
      send({ type: 'MINIGAME_RESULT', kind: 'ktv', rounds: roundsLogRef.current.slice(0, totalRounds) })
    }
  }

  // ── 阶段 1：直接挑选陪侍（按档次筛选 + 左侧头像墙 + 右侧全身预览） ──
  if (!session || !hostess || !tierCfg) {
    const selCfg = hostessTierById[pickedHostess.tier]
    const selCost = ktvCost(g, pickedHostess.tier)
    const canStart = g.ktvLeft > 0 && g.energy >= 2 && g.cash >= selCost
    const blockReason = g.ktvLeft <= 0
      ? '本周商K次数已用完'
      : g.energy < 2
        ? '精力不足（需 2⚡）'
        : g.cash < selCost
          ? `现金不足（需 ${yuan(selCost)}）`
          : ''

    return (
      <div className="mg-backdrop" role="dialog" aria-modal="true" aria-label="商K · 选人开局">
        <div className="mg-stage px-frame ktv-stage" style={{ backgroundImage: "url('./art/bg_ktv_room.jpg')" }}>
          <div className="mg-scrim" />
          <header className="mg-head">
            <div>
              <h2><PixelIcon name="diceCup" /> 钱柜商务 KTV · 吹牛骰子</h2>
              <small>直接点选陪侍开局 · 普1/蓝2/紫3/金4/红5把 · 按赢的把数定道具品质 · 消耗 2⚡ · 本周剩 {g.ktvLeft} 次</small>
            </div>
            <button type="button" className="px-raised panel-close" onClick={close} aria-label="关闭">
              <PixelIcon name="close" />
            </button>
          </header>

          <div className="ktv-filter-bar" role="tablist" aria-label="按档次筛选陪侍">
            {TIER_ORDER.map(t => {
              const cfg = hostessTierById[t]
              return (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  className={`px-raised ktv-filter-tab tier-border-${t}`}
                  aria-selected={filterTier === t}
                  onClick={() => {
                    setFilterTier(t)
                    setPickedId(hostessesByTier[t][0].id)
                  }}
                >
                  <span className={`tier-pill tier-bg-${t}`}>{cfg.label}·{cfg.rounds}把</span>
                  <b>{yuan(ktvCost(g, t))}</b>
                </button>
              )
            })}
          </div>

          <div className="ktv-pick-layout">
            <section className="ktv-roster-grid px-inset" aria-label="陪侍列表">
              {visibleHostesses.map(h => {
                const active = pickedHostess.id === h.id
                const unlocked = isHostessAltUnlocked(g, h.id)
                return (
                  <button
                    key={h.id}
                    type="button"
                    className={`ktv-girl-card px-raised tier-border-${h.tier}${active ? ' is-selected' : ''}`}
                    aria-pressed={active}
                    onClick={() => setPickedId(h.id)}
                  >
                    <span className="ktv-girl-portrait">
                      <HostessSprite g={g} hostess={h} />
                      {unlocked && <i className="ktv-alt-star" title="已解锁限定换装">★</i>}
                    </span>
                    <strong className="ktv-girl-name">{h.name}</strong>
                  </button>
                )
              })}
            </section>

            <aside className="ktv-preview-col px-inset">
              <div className="ktv-preview-art">
                <HostessSprite g={g} hostess={pickedHostess} />
              </div>
              <div className="ktv-preview-meta">
                <div className="ktv-preview-title">
                  <span className={`tier-pill tier-bg-${pickedHostess.tier}`}>{selCfg.label}</span>
                  <h3>{pickedHostess.name}</h3>
                  <strong className="ktv-preview-price">{yuan(selCost)}</strong>
                </div>
                <p className="ktv-preview-ai">{selCfg.aiLabel}</p>
                <div className="ktv-preview-tags">
                  <span>共 {selCfg.rounds} 把 · 最高{QUALITY_NAMES[selCfg.rounds]}</span>
                  <span>{selCfg.offerCount} 张选 1</span>
                  <span>魅力 +{selCfg.xp.charm}{selCfg.xp.background ? ` · 背景 +${selCfg.xp.background}` : ''}</span>
                  {isHostessAltUnlocked(g, pickedHostess.id) ? (
                    <button
                      type="button"
                      className="px-raised ktv-alt-toggle"
                      onClick={() => send({ type: 'TOGGLE_HOSTESS_ALT', hostessId: pickedHostess.id })}
                    >
                      {isHostessAltActive(g, pickedHostess.id) ? '★ 限定礼服（点切原版）' : '原版造型（点切限定）'}
                    </button>
                  ) : (
                    <span>连胜 {g.hostessStreaks?.[pickedHostess.id] ?? 0}/{HOSTESS_ALT_UNLOCK_STREAK} 解锁限定礼服</span>
                  )}
                </div>
                {g.incensePity && <small className="mg-pity-note">静安寺上香生效：本场保底精良道具</small>}
                <button
                  type="button"
                  className="px-raised entry-cta ktv-start-btn"
                  disabled={!canStart}
                  onClick={() => send({ type: 'START_MINIGAME', kind: 'ktv', tier: pickedHostess.tier, hostessId: pickedHostess.id })}
                >
                  {canStart ? `点 ${pickedHostess.name} 开局 · ${yuan(selCost)}（2⚡）` : blockReason}
                </button>
              </div>
            </aside>
          </div>
        </div>
      </div>
    )
  }

  // ── 阶段 2：紧凑聚焦的吹牛骰子对局 ──
  const mySeat = state?.players.find(p => p.playerId === PLAYER_SEAT_ID)
  const foeSeat = state?.players.find(p => p.playerId === hostess.id)
  const isMyTurn = state?.status === 'playing' && state.currentPlayerId === PLAYER_SEAT_ID
  const isFinished = state?.status === 'finished'
  const effectiveZhai = bidFace === 1 || bidZhai
  const canSubmitBid = legal.some(
    a => a.type === 'bid' && a.bid.count === bidCount && a.bid.face === bidFace && a.bid.zhai === effectiveZhai,
  )
  const canChallenge = legal.some(a => a.type === 'challenge')
  const lastBid = state?.lastBid?.bid
  const isHitDie = (d: number) => Boolean(isFinished && lastBid && (d === lastBid.face || (!lastBid.zhai && d === 1)))
  const previewTierIdx = Math.max(wins, tierCfg.minRewardTier - 1)

  return (
    <div className="mg-backdrop" role="dialog" aria-modal="true" aria-label="商K · 吹牛骰子对局">
      <div className="mg-stage px-frame ktv-stage" style={{ backgroundImage: "url('./art/bg_ktv_room.jpg')" }}>
        <div className="mg-scrim" />
        <header className="mg-head">
          <div className="ktv-scorebar">
            <span className={`tier-pill tier-bg-${session.tier}`}>{tierCfg.label}</span>
            <strong>{hostess.name}</strong>
            <span className="ktv-score px-inset">你 <b>{wins}</b> : <b>{losses}</b> 她</span>
            <small>
              第 {roundIdx + 1}/{totalRounds} 把 · 赢 {wins} 把可领 {QUALITY_NAMES[previewTierIdx]}
            </small>
          </div>
          <button
            type="button"
            className="px-raised mg-forfeit"
            onClick={() => send({ type: 'MINIGAME_RESULT', kind: 'ktv', rounds: [], forfeited: true })}
          >
            认输离场
          </button>
        </header>

        <div className="ktv-arena">
          <aside className={'ktv-hostess-col' + (entered ? ' is-entered' : ' is-entering')} onClick={() => setEntered(true)}>
            <HostessSprite g={g} hostess={hostess} className="ktv-hostess-img" />
            {!entered && (
              <div className="ktv-intro-stamp">
                <span className={`tier-pill tier-bg-${session.tier}`}>{tierCfg.label}</span>
                <h3>{hostess.name}</h3>
                <small>入座敬酒 · 共 {totalRounds} 把吹牛骰子开始</small>
              </div>
            )}
          </aside>

          <section className="ktv-table-col px-inset">
            <div className="ktv-cup-row">
              <small>{hostess.name} 的骰盅</small>
              <div className="dice-tray">
                {(foeSeat?.cup ?? [1, 1, 1, 1, 1]).map((d, i) =>
                  isFinished
                    ? <PixelDie key={i} face={d} wild={!lastBid?.zhai && d === 1} hit={isHitDie(d)} />
                    : <span key={i} className="die-hidden" aria-label="未知骰子">?</span>,
                )}
              </div>
            </div>

            <div className="ktv-center-focal">
              <div className="ktv-speech" role="status">{banner}</div>
              <div className="ktv-bid-status">
                {state?.lastBid
                  ? <><span>当前台面：</span><strong>{formatBid(state.lastBid.bid)}</strong><small>（{state.lastBid.playerId === PLAYER_SEAT_ID ? '你' : hostess.name}）</small></>
                  : <span>起叫 ≥ 2 斋或 ≥ 3 飞（1 点平时作万能）</span>}
              </div>
            </div>

            <div className="ktv-cup-row is-player">
              <small>你的手骰</small>
              <div className="dice-tray">
                {(mySeat?.cup ?? []).map((d, i) => (
                  <PixelDie key={i} face={d} wild={!effectiveZhai && d === 1} hit={isHitDie(d)} />
                ))}
              </div>
            </div>

            {isFinished ? (
              <div className="ktv-round-end">
                <button type="button" className="px-raised entry-cta" onClick={finishOrNextRound}>
                  {roundIdx + 1 < totalRounds
                    ? `下一把（${roundIdx + 2}/${totalRounds}）→`
                    : `结束对局 · 领【${QUALITY_NAMES[previewTierIdx]}】→`}
                </button>
              </div>
            ) : (
              <div className="ktv-controls">
                <div className="ktv-pick-row">
                  <div className="ktv-stepper">
                    <span>数量</span>
                    <button type="button" className="px-raised" disabled={!isMyTurn || bidCount <= 2} onClick={() => setBidCount(c => Math.max(2, c - 1))}>−</button>
                    <b>{bidCount}</b>
                    <button type="button" className="px-raised" disabled={!isMyTurn || bidCount >= 12} onClick={() => setBidCount(c => Math.min(12, c + 1))}>+</button>
                  </div>
                  <div className="ktv-faces" role="group" aria-label="选择点数">
                    {[1, 2, 3, 4, 5, 6].map(f => (
                      <button
                        key={f}
                        type="button"
                        className="px-raised"
                        disabled={!isMyTurn}
                        aria-pressed={bidFace === f}
                        onClick={() => { setBidFace(f); if (f === 1) setBidZhai(true) }}
                      >
                        {f}点
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="px-raised"
                    disabled={!isMyTurn || bidFace === 1}
                    aria-pressed={effectiveZhai}
                    onClick={() => setBidZhai(z => !z)}
                    title="斋：1 点不当万能"
                  >
                    {effectiveZhai ? '斋' : '飞'}
                  </button>
                </div>

                <div className="ktv-action-row">
                  <button
                    type="button"
                    className="px-raised entry-cta"
                    disabled={!isMyTurn || !canSubmitBid}
                    onClick={() => submitPlayerAction({ type: 'bid', bid: { count: bidCount, face: bidFace, zhai: effectiveZhai } })}
                  >
                    叫 {formatBid({ count: bidCount, face: bidFace, zhai: effectiveZhai })}
                  </button>
                  <button
                    type="button"
                    className="px-raised ktv-open-btn"
                    disabled={!isMyTurn || !canChallenge}
                    onClick={() => submitPlayerAction({ type: 'challenge' })}
                  >
                    开她！
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
