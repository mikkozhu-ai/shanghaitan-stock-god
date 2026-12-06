import { quietLife } from '../../src/sim/lifeLine'
﻿import { createGame, reduceGame, titleFor } from '../../src/sim/state'
import { netWorth } from '../../src/sim/trading'
for (const origin of ['coder','broker','host','retiree','prodigy','heir'] as const) {
  let g = createGame({ origin, avatar: 'coder_m' as never, name: 't', age: origin==='retiree'?62:origin==='prodigy'?16:27 }, 7)
  const marks: string[] = []
  for (let i = 0; i < 6000 && !g.ended; i++) {
    quietLife(g)

    g = reduceGame(g, { type: 'nextDay' } as never)
    while (g.pendingStatement) g = reduceGame(g, { type: 'CONFIRM_STATEMENT' } as never)
    if (g.week % 96 === 0 && g.tick < 40) { const m = Math.round(netWorth(g)/1e4)+'万'; if (marks.at(-1)!==m) marks.push('y'+(g.week/48)+':'+m) }
  }
  console.log(origin, 'start', g.startingWorth, 'end', Math.round(netWorth(g)/1e4)+'万', 'x'+(netWorth(g)/g.startingWorth).toFixed(1), titleFor(g), 'weeks', g.week, marks.join(' '))
}

