/**
 * T027 §7.3 平衡性模拟：每周 2 次商K + 2 次牌局（随机策略），
 * 统计 12 个月（48 周）内各品质道具卡的月均获得数量。
 * 目标：每月约 1 张顺子、每 2 个月约 1 张金花及以上。
 */
import { tiers } from '../../src/content/cards'
import { hostessesByTier } from '../../src/content/hostesses'
import { tablePersonalityFor } from '../../src/content/tablePersonalities'
import { decideLiarsDiceAction } from '../../src/sim/minigames/liarsDice/ai'
import { applyAction as applyDice, createLiarsDiceGame, legalActions as legalDiceActions } from '../../src/sim/minigames/liarsDice/game'
import { decideMengZhaAction } from '../../src/sim/minigames/mengZha/ai'
import { applyAction as applyMengZha, createMengZhaGame } from '../../src/sim/minigames/mengZha/game'
import { createRng, randInt } from '../../src/sim/minigames/rng'

const MONTHS = 12
const WEEKS = MONTHS * 4
const RUNS = 20

function simulate(mode: 'random' | 'ai') {
  const counts = [0, 0, 0, 0, 0, 0] // tier 1..6
  for (let run = 0; run < RUNS; run++) {
    const rng = createRng(1000 + run * 7919)

    for (let w = 0; w < WEEKS; w++) {
      // 每周 2 次商K（蓝档陪侍）
      for (let k = 0; k < 2; k++) {
        const hostess = hostessesByTier.blue[randInt(rng, 0, hostessesByTier.blue.length - 1)]
        let wins = 0
        for (let r = 0; r < 5; r++) {
          let s = createLiarsDiceGame({ playerIds: ['p', hostess.id], firstPlayerId: r % 2 === 0 ? 'p' : hostess.id }, rng)
          while (s.status === 'playing') {
            const pid = s.currentPlayerId
            let act
            if (pid === 'p') {
              if (mode === 'random') {
                const acts = legalDiceActions(s, 'p')
                // 35% 开盅，65% 从前 4 个最小合法叫点里随机叫
                const bids = acts.filter(a => a.type === 'bid')
                const chal = acts.find(a => a.type === 'challenge')
                act = chal && (!bids.length || rng() < 0.35)
                  ? chal
                  : bids[randInt(rng, 0, Math.min(3, bids.length - 1))]
              } else {
                act = decideLiarsDiceAction(s, 'p', { bluff: 0.4, caution: 0.4 }, rng)
              }
            } else {
              act = decideLiarsDiceAction(s, hostess.id, hostess.ai, rng)
            }
            const res = applyDice(s, pid, act)
            if (!res.ok) throw new Error(res.error)
            s = res.state
          }
          if (s.winnerId === 'p') wins++
        }
        counts[wins]++
      }

      // 每周 2 次牌局（蒙炸 7 人，玩家坐庄）
      for (let t = 0; t < 2; t++) {
        const seats = ['p', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6'].map(id => ({ id }))
        let s = createMengZhaGame({ players: seats, bankerId: 'p', minBet: 1, maxBet: 5, maxRounds: 1, minOpen: 1 }, rng)
        const wantOpen = mode === 'random' ? 1 + randInt(rng, 0, 5) : 2 + randInt(rng, 0, 2)
        while (s.phase !== 'roundResult' && s.phase !== 'finished') {
          if (s.currentPlayerId === 'p') {
            const act = s.phase === 'passing'
              ? { type: 'pass' as const, card: s.players[0].hand[0] }
              : s.phase === 'bankerDiscard'
                ? { type: 'discard' as const, card: s.players[0].hand[0] }
                : { type: 'open' as const, playerIds: s.players.slice(1, 1 + wantOpen).map(x => x.id) }
            const res = applyMengZha(s, 'p', act)
            if (!res.ok) throw new Error(res.error)
            s = res.state
          } else {
            const act = decideMengZhaAction(s, s.currentPlayerId, tablePersonalityFor('blue'), rng)
            const res = applyMengZha(s, s.currentPlayerId, act)
            if (!res.ok) throw new Error(res.error)
            s = res.state
          }
        }
        const opened = s.history[0].opened
        const allWon = opened.every(d => d.winnerId === 'p')
        const tier = allWon ? opened.length : 1
        counts[tier - 1]++
      }
    }
  }
  console.log(`\n=== T027 小游戏月均产出 [${mode === 'random' ? '随机策略' : '均衡策略'}]（${RUNS} 局 × ${MONTHS} 月，每周 2 商K + 2 牌局）===`)
  tiers.forEach((name, idx) => {
    console.log(`${name} (T${idx + 1}): ${(counts[idx] / (RUNS * MONTHS)).toFixed(2)} 张/月`)
  })
  const highTierPerMonth = (counts[3] + counts[4] + counts[5]) / (RUNS * MONTHS)
  console.log(`顺子/月 = ${(counts[2] / (RUNS * MONTHS)).toFixed(2)}  |  金花及以上/2个月 = ${(highTierPerMonth * 2).toFixed(2)}`)
}

simulate('random')
simulate('ai')
