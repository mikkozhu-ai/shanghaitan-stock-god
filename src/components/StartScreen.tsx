
import { equity, INITIAL_CASH } from '../engine/trading'
import type { Game } from '../types/game'
import { Icon, money } from './ui'

export function StartScreen({ game, onContinue, onStart, onArchive }: {
  game: Game | null; onContinue: () => void; onStart: () => void; onArchive: () => void
}) {
  return <main className="start-screen">
    <div className="poster">
      <div className="poster-frame" aria-hidden="true" />
      <p className="poster-location">上海 · 浦东</p>
      <p className="poster-years">2008–2025</p>
      <h1>上海滩股神</h1>
      <p className="poster-subtitle">陆家嘴风云</p>
      <svg className="skyline" viewBox="0 0 400 164" aria-hidden="true">
        <defs>
          <linearGradient id="skyline-fill" x2="0" y2="1">
            <stop stopColor="#725331" /><stop offset="1" stopColor="#141f19" />
          </linearGradient>
          <linearGradient id="skyline-water" x2="0" y2="1">
            <stop stopColor="#c79453" stopOpacity=".42" /><stop offset="1" stopColor="#c79453" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g fill="url(#skyline-fill)" stroke="#d2a76b" strokeWidth=".8">
          <path d="M0 125V113h20v-9h20v21m-3 0V97h13v-8h19v36m-3 0v-17h25V96h18v29m-4 0V107h17v-8h13v26m5 0V89h27v36m-8 0V76h17v49m0 0V103h23v22" />
          <path d="M77 125l9-34V62h-3v-2h4V46h1V22h2v24h2v14h4v2h-4v29l9 34z" />
          <circle cx="89" cy="63" r="5" /><circle cx="89" cy="88" r="9" />
          <path d="M195 125V69h7V56h4V43h5V32h6v11h5v13h4v13h7v56z M201 74h26m-21-14h16m-12-15h8" />
          <path fillRule="evenodd" d="M230 125l6-83 2-28h33l2 29 6 82zm12-104 4 16h17l4-16z" />
          <path d="M277 125c0-20 4-43 8-71s11-42 20-50c8 11 15 38 15 68v53z M288 46c7-6 16-7 28-5m-32 20c10-5 23-6 34-5m-37 24c11-6 26-7 38-6m-40 30c12-6 28-7 41-6" />
          <path d="M321 125V94h19v31m-2 0V80h25v45m0 0v-18h12V96h15v29m0 0v-12h10v12M0 125h400" />
        </g>
        <g stroke="#dfb274" strokeWidth=".7" opacity=".32"><path d="M2 132h98m12 0h159m29 0h100M10 142h166m50 0h154m-340 12h59m155 0h110" /></g>
        <g stroke="url(#skyline-water)" strokeWidth="3"><path d="M70 127v17m20-17v30m118-30v20m38-20v32m14-32v18m43-18v28m44-28v18" /></g>
      </svg>
      <p className="poster-note">2008 年 11 月 · 环球金融中心刚落成，危机后的陆家嘴等着下一笔交易。</p>
      <div className="poster-contract"><span>起始资金 <b>{money(INITIAL_CASH).replace('.00', '')}</b></span><span>交易周期 <b>40 周</b></span></div>
    </div>
    <div className="start-actions">
      {game && <button className="gold start-button" onClick={onContinue}>
        <span>{game.result ? '查阅上一局战报' : `继续第 ${game.week} 周`}<small>净资产 {money(equity(game))}</small></span><Icon name="right" />
      </button>}
      <button className={`${game ? 'outline' : 'gold'} start-button`} onClick={onStart}>开启 2008 新局 <Icon name="right" /></button>
      <button className="text-button archive-link" onClick={onArchive}><Icon name="archive" size={17} /> 结局与战绩</button>
    </div>
  </main>
}
