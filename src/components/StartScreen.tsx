import { equity } from '../engine/trading'
import type { Game } from '../types/game'
import { Icon, money } from './ui'

export function Skyline() {
  const blocks = [[0,91,29],[28,103,31],[58,77,34],[93,98,25],[117,66,47],[168,94,37],[204,105,23],[227,87,45],[276,97,37],[313,71,36],[352,101,40],[395,87,34],[427,104,26]]
  return <svg className="skyline" viewBox="0 0 452 184" aria-hidden="true">
    <defs>
      <linearGradient id="sky-fill" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#473622"/><stop offset="1" stopColor="#101d18"/></linearGradient>
      <linearGradient id="river-fade" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#fa9c52" stopOpacity=".72"/><stop offset="1" stopColor="#fa9c52" stopOpacity="0"/></linearGradient>
    </defs>
    <g fill="none" stroke="#cc9a56" opacity=".28"><path d="M0 117h452M0 125h452M21 135h90m26 0h83m109 0h91M6 150h132m132 0h174M48 163h44m274 0h45" /><path d="M18 91V42m-10 10 10-10 10 10m407 37V53m-10 10 10-10 10 10" /></g>
    <g fill="url(#sky-fill)" stroke="#b37f47" strokeWidth="1">
      {blocks.map(([x,y,w]) => <g key={x}><path d={`M${x} 118V${y}h${w}v${118-y}z M${x+3} ${y}v-4h${w-6}v4`} />
        {Array.from({length: Math.floor(w/7)-1}, (_,i) => <path key={i} d={`M${x+7+i*7} ${y+6}v${108-y}`} strokeDasharray="2 4" opacity=".85" />)}</g>)}
      <path d="M184 106V72h9V52h6V35h3v17h6v20h9v34z M188 82h25m-19-10h13m-10-17h9" />
      <circle cx="200.5" cy="64" r="4" fill="#f3b36c"/>
      <path d="M237 88V67h4V49q6-18 13 0v18h5v21zM242 68h11m-6-19v14"/>
    </g>
    <path d="M0 118h452" stroke="#ecb575" opacity=".7"/>
    {[36,63,99,121,145,163,187,200,209,237,252,283,295,326,338,372,407,434].map((x,i) =>
      <path key={x} d={`M${x} 121l${(i%5)-2} ${17+i%5*8}`} stroke="url(#river-fade)" strokeWidth={i%3+1} opacity=".58" />)}
  </svg>
}

export function StartScreen({ game, onContinue, onStart, onArchive }: { game: Game | null; onContinue: () => void; onStart: () => void; onArchive: () => void }) {
  return <main className="start-screen">
    <div className="poster">
      <div className="poster-frame" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="poster-location"><span>上海</span><span className="diamond">◆</span><span>西康路</span></div>
      <div className="year"><span />1992<span /></div>
      <h1>上海滩股神</h1>
      <div className="poster-subtitle">黄 河 路 风 云</div>
      <Skyline />
      <p className="poster-quote">“西康路的钟一响，黄河路就有新故事。”</p>
      <div className="poster-contract"><span><b>¥10,000</b> 本钱</span><span><b>30</b> 个交易日</span></div>
    </div>
    <div className="start-actions">
      {game && <button className="gold start-button" onClick={onContinue}>
        <span>{game.result ? '查阅上一局战报' : `继续第 ${game.day} 交易日`}<small>{money(equity(game))} 净资产</small></span><Icon name="right" />
      </button>}
      <button className={game ? 'outline start-button secondary-start' : 'gold start-button'} onClick={onStart}><span>踏入西康路<small>开始新局</small></span><Icon name="right" /></button>
      <button className="text-button archive-link" onClick={onArchive}><Icon name="archive" size={17} /> 结局图鉴与历史战绩</button>
    </div>
  </main>
}
