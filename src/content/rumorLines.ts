/** §3.3 传闻语气与对话模板（纯数据，可由制作人微调） */

export const confidenceOpeners = {
  low: [
    '听人说，',
    '不保真啊，不过听说',
    '外面都在传，',
    '席间听人提了一嘴，',
  ],
  mid: [
    '八九不离十，',
    '我这边看到的是，',
    '从圈里几个口径对下来，',
    '按我手头的情况看，',
  ],
  high: [
    '我手上有单子，',
    '这事你放心，',
    '核心口径已经确认了，',
    '底单我都核过一遍，',
  ],
} as const

export const greetingLines = {
  normal: [
    '最近跑一线挺忙的，坐下来喝口茶，你想聊点什么？',
    '刚下班顺路过来，圈里这点事，你想听哪头？',
    '茶泡好了，今天想打听哪块动静？',
  ],
  blue: [
    '刚核完一份行业底稿，难得清静，想先聊哪边？',
    '你来得正好，最近盘面暗流不少，想看哪一块？',
    '把手头的事先放一放，说说你最关心哪只标的。',
  ],
  purple: [
    '包间里没外人，直接说你今天想看哪条线。',
    '难得碰面，我圈子里这几块最近都有动静，你挑个话题。',
    '时间紧，咱们直奔主题，想听基本面还是风声？',
  ],
  gold: [
    '坐吧。外面消息满天飞，真正值钱的口径没几条，你想听哪段？',
    '这季度资金切换得快，你要看哪只，直接点出来。',
    '我只谈自己经手的圈子，今天从哪里切入？',
  ],
  red: [
    '请坐。大钱看势、小钱看消息，今天你想让我帮你看哪一局？',
    '难得你有空过来一趟，圈子里的事，想问哪样直接开口。',
    '茶已经醒好了。选个话题，我把能说的都给你交底。',
  ],
} as const

export const calmRumorLines = [
  '我把圈子里这几家都过了一遍，未来两周风平浪静，没听到什么要出大事的风声。',
  '这两周我这头挺稳当，各家都没排什么意外动作，最近风平浪静。',
  '刚帮你打听了一圈，未来两周没啥突发消息，按平时节奏看盘就行。',
] as const

export const strengthAdjectives: Record<1 | 2 | 3, { up: string; down: string }> = {
  1: { up: '温和往上走', down: '略微承压往下走' },
  2: { up: '往上走的势头挺明显', down: '往下的压力不小' },
  3: { up: '往上冲的幅度会很大', down: '跌下来的幅度会很猛' },
}

export const timingPhrases = {
  thisWeekEarly: '这周前半段',
  thisWeekLate: '这周后半段',
  nextWeekEarly: '下周前半段',
  nextWeekLate: '下周后半段',
} as const

export function confidenceBand(confidence: number): 'low' | 'mid' | 'high' {
  if (confidence < 0.70) return 'low'
  if (confidence <= 0.85) return 'mid'
  return 'high'
}

export function pickByHash<T>(items: readonly T[], hash: number): T {
  return items[Math.abs(hash) % items.length]
}
