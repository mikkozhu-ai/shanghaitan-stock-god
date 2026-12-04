import { useEffect, useMemo, useRef, useState } from 'react'
import { npcById } from '../../content/roster'
import { tablePersonalityFor } from '../../content/tablePersonalities'
import type { Card as PlayingCard } from '../../sim/minigames/cards'
import { decideMengZhaAction } from '../../sim/minigames/mengZha/ai'
import { applyAction, createMengZhaGame, type MengZhaAction, type MengZhaState } from '../../sim/minigames/mengZha/game'
import { tablePercentile } from '../../sim/minigames/mengZha/rules'
import { createRng, type Rng } from '../../sim/minigames/rng'
import { estimateMengZhaAllWinPct, PLAYER_SEAT_ID } from '../../sim/minigameFlow'
import type { Game } from '../../sim/model'
import { faceBoxImgStyle } from '../format'
import { PixelIcon, rankNames } from '../Visuals'
import type { Send } from '../Workspace'

const RANK_LABEL: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }
const SUIT_GLYPH: Record<PlayingCard['suit'], string> = { spade: '♠', heart: '♥', club: '♣', diamond: '♦' }
/** 按全赢家数直白说明产出道具品质，避免与扎金花牌型名（豹子/金花等）混淆 */
const REWARD_QUALITY = ['普通道具', '精良道具', '优质道具', '稀有道具', '史诗道具', '顶级道具'] as const

function PokerCardView({
  card,
  hidden,
  selected,
  onClick,
  disabled,
}: {
  card?: PlayingCard
  hidden?: boolean
  selected?: boolean
  onClick?: () => void
  disabled?: boolean
}) {
  if (hidden || !card) {
    return <span className="mz-card is-back" aria-hidden="true">❖</span>
  }
  const red = card.suit === 'heart' || card.suit === 'diamond'
  const label = `${RANK_LABEL[card.rank] ?? card.rank}${SUIT_GLYPH[card.suit]}`
  if (onClick) {
    return (
      <button
        type="button"
        className={`mz-card px-raised${red ? ' is-red' : ''}${selected ? ' is-selected' : ''}`}
        disabled={disabled}
        onClick={onClick}
      >
        <b>{RANK_LABEL[card.rank] ?? card.rank}</b>
        <i>{SUIT_GLYPH[card.suit]}</i>
      </button>
    )
  }
  return (
    <span className={`mz-card${red ? ' is-red' : ''}`} aria-label={label}>
      <b>{RANK_LABEL[card.rank] ?? card.rank}</b>
      <i>{SUIT_GLYPH[card.suit]}</i>
    </span>
  )
}

export function MengZhaModal({
  g,
  send,
  reduced = false,
}: {
  g: Game
  send: Send
  reduced?: boolean
}) {
  const session = g.activeMinigame?.kind === 'table' ? g.activeMinigame : null
  const [state, setState] = useState<MengZhaState | null>(null)
  const [selectedTargets, setSelectedTargets] = useState<string[]>([])
  const aiRngRef = useRef<Rng | null>(null)
  const actionsLogRef = useRef<MengZhaAction[]>([])

  useEffect(() => {
    if (!session) {
      setState(null)
      setSelectedTargets([])
      actionsLogRef.current = []
      return
    }
    const dealRng = createRng(session.seed)
    aiRngRef.current = createRng((session.seed ^ 0x5a5a5a5a) >>> 0)
    const seats = [{ id: PLAYER_SEAT_ID }, ...session.npcIds.map(id => ({ id }))]
    const initial = createMengZhaGame(
      { players: seats, bankerId: PLAYER_SEAT_ID, minBet: 1, maxBet: 5, maxRounds: 1, minOpen: 1 },
      dealRng,
    )
    actionsLogRef.current = []
    setState(initial)
    setSelectedTargets([])
  }, [session?.seed])

  useEffect(() => {
    if (!session || !state || state.phase === 'roundResult' || state.phase === 'finished') return
    if (state.currentPlayerId === PLAYER_SEAT_ID) return
    const t = window.setTimeout(() => {
      const npc = npcById[state.currentPlayerId]
      const personality = tablePersonalityFor(npc?.tier ?? 'normal')
      const aiAction = decideMengZhaAction(state, state.currentPlayerId, personality, aiRngRef.current!)
      const res = applyAction(state, state.currentPlayerId, aiAction)
      if (res.ok) setState(res.state)
    }, reduced ? 10 : 120)
    return () => window.clearTimeout(t)
  }, [session, state, reduced])

  useEffect(() => {
    if (!state || state.phase !== 'bankerChoose') return
    if (selectedTargets.length) return
    const guests = [...state.players.slice(1)].sort((a, b) => (a.bet ?? 0) - (b.bet ?? 0))
    setSelectedTargets(guests.slice(0, 2).map(p => p.id))
  }, [state?.phase])

  const lastRound = state?.history[0]
  const duelById = useMemo(
    () => Object.fromEntries((lastRound?.opened ?? []).map(d => [d.playerId, d])),
    [lastRound],
  )

  if (!session || !state) return null

  const bankerSeat = state.players[0]
  const guests = state.players.slice(1)
  const settled = state.phase === 'roundResult' || state.phase === 'finished'
  const openedCount = lastRound?.opened.length ?? 0
  const allWon = openedCount > 0 && lastRound!.opened.every(d => d.winnerId === PLAYER_SEAT_ID)
  const settledTier = allWon ? Math.min(6, openedCount) : 1
  const bankerPair = bankerSeat.hand.length === 2 ? ([bankerSeat.hand[0], bankerSeat.hand[1]] as const) : null
  const handPct = bankerPair ? Math.round(tablePercentile(bankerPair) * 100) : null
  const pickedCount = Math.max(1, Math.min(6, selectedTargets.length))

  function runPlayerAction(action: MengZhaAction) {
    if (!state || state.phase === 'finished' || state.currentPlayerId !== PLAYER_SEAT_ID) return
    const res = applyAction(state, PLAYER_SEAT_ID, action)
    if (!res.ok) return
    actionsLogRef.current = [...actionsLogRef.current, action]
    setState(res.state)
  }

  function pickTopNCheapest(n: number) {
    const sorted = [...guests].sort((a, b) => (a.bet ?? 0) - (b.bet ?? 0))
    setSelectedTargets(sorted.slice(0, n).map(p => p.id))
  }

  function toggleGuest(id: string) {
    if (state?.phase !== 'bankerChoose') return
    setSelectedTargets(cur => cur.includes(id)
      ? (cur.length > 1 ? cur.filter(x => x !== id) : cur)
      : [...cur, id])
  }

  const phaseHint = {
    passing: state.currentPlayerId === PLAYER_SEAT_ID ? '步骤 1/3：点选 1 张牌传给下家' : '闲家依次传牌中…',
    bankerDiscard: '步骤 2/3：点选 1 张牌弃掉，保留最终 2 张手牌',
    betting: '闲家根据手牌下注中…',
    bankerChoose: '步骤 3/3：决定开几家（也可点座位换对手）—— 开得越多全赢出越高品质道具，未全赢保底出普通道具',
    roundResult: allWon ? `连赢 ${openedCount} 家！获得【${REWARD_QUALITY[settledTier - 1]}】` : `开 ${openedCount} 家未能全赢，保底获得【普通道具】`,
    finished: allWon ? `连赢 ${openedCount} 家！获得【${REWARD_QUALITY[settledTier - 1]}】` : `开 ${openedCount} 家未能全赢，保底获得【普通道具】`,
  }[state.phase]

  return (
    <div className="mg-backdrop" role="dialog" aria-modal="true" aria-label="弄堂牌局 · 梦幻扎金花">
      <div className="mg-stage px-frame mz-stage">
        <header className="mg-head">
          <div>
            <h2><PixelIcon name="cardTable" /> 弄堂私人牌局 · 梦幻扎金花（7人 · 你坐庄）</h2>
            <small>{phaseHint}</small>
          </div>
          {!settled && (
            <button
              type="button"
              className="px-raised mg-forfeit"
              onClick={() => send({ type: 'MINIGAME_RESULT', kind: 'table', actions: [], forfeited: true })}
            >
              提前离桌
            </button>
          )}
        </header>

        <div className="mz-table-body">
          <div className="mz-guests-grid">
            {guests.map(seat => {
              const npc = npcById[seat.id]
              const known = Boolean(g.contacts[seat.id])
              const chosen = selectedTargets.includes(seat.id)
              const duel = duelById[seat.id]
              const showCards = Boolean(duel)
              return (
                <button
                  key={seat.id}
                  type="button"
                  className={`mz-seat px-raised${chosen && state.phase === 'bankerChoose' ? ' is-picked' : ''}${duel ? (duel.winnerId === PLAYER_SEAT_ID ? ' is-win' : ' is-lose') : ''}`}
                  disabled={state.phase !== 'bankerChoose'}
                  onClick={() => toggleGuest(seat.id)}
                >
                  <div className="mz-seat-top">
                    <span className={`mz-seat-face px-inset${known ? '' : ' is-sil'}`}>
                      {npc && <img src={npc.portrait} alt={npc.name} style={faceBoxImgStyle(npc.faceBox)} />}
                    </span>
                    <div className="mz-seat-meta">
                      <strong>{npc?.name ?? seat.id}</strong>
                      <small>{known ? `熟识 Lv.${g.contacts[seat.id]}` : `${rankNames[npc?.tier ?? 'normal']}卡 · 未结识`}</small>
                    </div>
                    {seat.bet !== null && <span className="mz-bet-pill">{seat.bet} 注</span>}
                  </div>
                  <div className="mz-seat-cards">
                    {seat.hand.slice(0, 2).map((c, i) => (
                      <PokerCardView key={i} card={c} hidden={!showCards} />
                    ))}
                    {duel && (
                      <span className={`mz-duel-stamp ${duel.winnerId === PLAYER_SEAT_ID ? 'up' : 'down'}`}>
                        {duel.winnerId === PLAYER_SEAT_ID ? '你胜' : '你负'}
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>

          <section className="mz-banker-dock px-inset">
            <div className="mz-banker-hand">
              <div className="mz-banker-label">
                <strong>你的庄家手牌</strong>
                {handPct !== null && <small>单挑胜率 ~{handPct}%</small>}
              </div>
              <div className="mz-hand-row">
                {bankerSeat.hand.map((card, idx) => {
                  const clickable = (state.phase === 'passing' && state.currentPlayerId === PLAYER_SEAT_ID) ||
                    state.phase === 'bankerDiscard'
                  return (
                    <PokerCardView
                      key={`${card.suit}-${card.rank}-${idx}`}
                      card={card}
                      disabled={!clickable}
                      onClick={clickable
                        ? () => runPlayerAction({ type: state.phase === 'passing' ? 'pass' : 'discard', card })
                        : undefined}
                    />
                  )
                })}
              </div>
            </div>

            <div className="mz-decision-area">
              {state.phase === 'bankerChoose' && bankerPair && (
                <>
                  <div className="mz-open-tiers" role="group" aria-label="选择开几家">
                    {[1, 2, 3, 4, 5, 6].map(k => {
                      const pct = estimateMengZhaAllWinPct(bankerPair, k)
                      return (
                        <button
                          key={k}
                          type="button"
                          className={`mz-open-btn px-raised tier-${k}`}
                          aria-pressed={selectedTargets.length === k}
                          onClick={() => pickTopNCheapest(k)}
                        >
                          <b>开 {k} 家</b>
                          <span className="mz-open-quality">全赢出{REWARD_QUALITY[k - 1]}</span>
                          <small>胜率 ~{pct}%</small>
                        </button>
                      )
                    })}
                  </div>
                  <button
                    type="button"
                    className="px-raised entry-cta mz-confirm-open"
                    disabled={!selectedTargets.length}
                    onClick={() => runPlayerAction({ type: 'open', playerIds: selectedTargets })}
                  >
                    亮牌！开这 {selectedTargets.length} 家（全赢出【{REWARD_QUALITY[pickedCount - 1]}】）
                  </button>
                </>
              )}

              {!settled && state.phase !== 'bankerChoose' && (
                <p className="mz-step-tip">{phaseHint}</p>
              )}

              {settled && (
                <div className="mz-settled-bar">
                  <p>
                    {allWon
                      ? `满堂红！全赢 ${openedCount} 家，可领取【${REWARD_QUALITY[settledTier - 1]}】`
                      : '未能全赢，按规则保底领取【普通道具】'}
                  </p>
                  <button
                    type="button"
                    className="px-raised entry-cta"
                    onClick={() => send({ type: 'MINIGAME_RESULT', kind: 'table', actions: actionsLogRef.current })}
                  >
                    领取道具卡 →
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
