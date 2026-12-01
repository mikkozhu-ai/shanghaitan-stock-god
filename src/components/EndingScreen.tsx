import { endings } from '../data/endings'
import { INITIAL_CASH } from '../engine/trading'
import type { Result } from '../types/game'
import { SparklineSvg } from './SparklineSvg'
import { Icon, money, percent, tone } from './ui'

export function EndingScreen({ result, onRestart, onHome, onCopy }: { result: Result; onRestart: () => void; onHome: () => void; onCopy: (text: string) => void }) {
  const ending = endings.find(item => item.id === result.ending)!
  const roi = result.equity / INITIAL_CASH - 1
  const winRate = result.sales ? percent(result.wins / result.sales).replace('+', '') : '—'
  return <main className="ending-screen">
    <article className="newsprint ending-paper">
      <div className="masthead"><small>一九九二年 · {result.ending === 'bust' ? '交易告终' : '三十日收官'}</small><h1>申城财经人物特刊</h1><div><span>西康路营业部</span><span>第 {result.day} 日</span></div></div>
      <div className="ending-title"><div><small>{ending.title}</small><h2>{ending.seal}</h2></div><div className="ending-seal">{ending.seal}</div></div>
      <p>{ending.detail}</p>
      <div className="ending-equity"><span>最终净资产</span><strong>{money(result.equity)}</strong><b className={tone(roi)}>{percent(roi)}</b></div>
      <div className="ending-chart"><SparklineSvg data={result.curve} color="var(--paper-red)" label="终局每日净资产走势" detailed range={['第 1 日', `第 ${result.day} 日`]} /></div>
      <div className="ending-stats"><div><span>成交次数</span><b>{result.trades}</b></div><div><span>卖出胜率</span><b>{winRate}</b></div><div><span>最高单日盈利</span><b>{money(result.bestDay)}</b></div><div><span>海派声望</span><b>{result.reputation}</b></div></div>
      <button className="paper-cta full" onClick={() => onCopy(`《上海滩股神 · 1992》${ending.title} · ${ending.seal}\n第 ${result.day} 日收官｜净资产 ${money(result.equity)}｜收益 ${percent(roi)}\n成交 ${result.trades} 笔｜卖出胜率 ${winRate}｜单日最高盈利 ${money(result.bestDay)}｜海派声望 ${result.reputation}`)}>复制战绩文案</button>
    </article>
    <button className="gold full" onClick={onRestart}><Icon name="award" />再战 1992</button>
    <button className="text-button full" onClick={onHome}>返回封面</button>
  </main>
}
