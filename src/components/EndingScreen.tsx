
import { categories } from '../data/assets'
import { endings } from '../data/endings'
import { INITIAL_CASH } from '../engine/trading'
import type { Result } from '../types/game'
import { SparklineSvg } from './SparklineSvg'
import { money, percent, signed, tone } from './ui'

export function EndingScreen({ result, onRestart, onHome, onCopy }: {
  result: Result; onRestart: () => void; onHome: () => void; onCopy: (text: string) => void
}) {
  const ending = endings.find(item => item.id === result.ending)!
  const gain = result.equity / INITIAL_CASH - 1
  const summary = `《上海滩股神 · 2008–2025 陆家嘴风云》\n${ending.title}｜第 ${result.week} 周收官\n净资产 ${money(result.equity)}｜总收益 ${percent(gain)}\n${categories.map(item => `${item.label} ${signed(result.contributions[item.id])}`).join(' · ')}`
  return <main className="main ending-main">
    <article className="ending-paper">
      <header><img className="ending-avatar pixel-art" src={`./art/${result.avatar ?? 'avatar_coder.jpg'}`} alt="主角像素半身像"/><p className="eyebrow">2008–2025 · 陆家嘴风云</p><h1>2025 陆家嘴风云人物特刊</h1><p>{result.playerName ?? '陈默'} · {result.age ?? '—'}岁</p></header>
      <img className="ending-scene pixel-art" src="./art/scene_lujiazui_night.jpg" alt="陆家嘴雨夜"/>
      <div className="ending-title"><span className="seal" aria-hidden="true">收官</span><div><h2>{ending.title}</h2><p>{ending.note}</p></div></div>
      <div className="ending-net"><span>第 {result.week} 周 · 终局净资产</span><strong>{money(result.equity)}</strong><b className={tone(gain)}>{percent(gain)}</b></div>
      <SparklineSvg detailed data={result.equityHistory} color={`var(--${tone(gain)})`} label="终局周度净资产走势图" range={['开局', `第 ${result.week} 周`]} />
      <h3 className="section-title">四类资产盈亏贡献</h3>
      <dl className="ending-contributions">{categories.map(item => <div key={item.id}><dt>{item.label}</dt>
        <dd className={tone(result.contributions[item.id])}>{signed(result.contributions[item.id])}</dd></div>)}</dl>
      <p className="ending-foot">成交 {result.trades} 笔 · 票息 {money(result.coupons)} · 融资利息 {money(result.interest)}</p>
    </article>
    <div className="split ending-actions"><button className="outline" onClick={() => onCopy(summary)}>复制战绩</button><button className="gold" onClick={onRestart}>再战 2008</button></div>
    <button className="text-button full" onClick={onHome}>返回开屏</button>
  </main>
}
