
import { contactById } from '../data/contacts'
import { achievements, endings } from '../data/endings'
import type { Archive } from '../engine/storage'
import type { Game } from '../types/game'
import { directionTone, Icon, money } from './ui'

export function ProfileTab({ archive, game, onRestart, onHome }: {
  archive: Archive; game?: Game; onRestart?: () => void; onHome?: () => void
}) {
  return <section aria-labelledby="profile-title">
    <header className="page-heading">
      <div><h2 id="profile-title">{game ? '人物档案' : '结局与战绩'}</h2><p>{game ? `${game.playerName ?? '陈默'} · ${game.age ?? 24}岁 · 海派声望 ${game.reputation}` : '陆家嘴财经人物档案'}</p></div>
      {onHome && <button className="outline compact" onClick={onHome}>返回开屏</button>}
    </header>
    {game && <>
      <article className="panel profile-hero"><img className="profile-avatar pixel-art" src={`./art/${game.avatar ?? 'avatar_coder.jpg'}`} alt="主角像素半身像"/><div><b>2008 沪上入场档案</b><span>出身：{({heir:'本地二代',coder:'张江码农',broker:'券商牛马',host:'KTV男模'} as Record<string,string>)[game.origin ?? 'coder']}</span><small>{game.age ?? 24}岁 · 第 {game.week} 周</small></div></article>
      <img className="profile-scene pixel-art" src="./art/scene_lujiazui_night.jpg" alt="陆家嘴雨夜像素景窗"/>
      <article className="panel profile-summary"><h3>出身与收支概览</h3><div><span>起始路线</span><b>{({heir:'家族资产与房产',coder:'科技薪资与投资',broker:'券商薪资与交易',host:'公关收入与弹性投资'} as Record<string,string>)[game.origin ?? 'coder']}</b></div><div><span>当前现金</span><b>{money(game.cash)}</b></div><div><span>固定月支出</span><b>{game.origin==='heir'?'¥18,000':game.origin==='coder'?'¥9,000':game.origin==='broker'?'¥8,000':'¥9,500'} · 持房减免最高 ¥4,500</b></div><div><span>融资与房贷</span><b>{money(game.debt + (game.properties??[]).reduce((sum,item)=>sum+item.loan,0))}</b></div></article>
      <article className="panel profile-preview"><span className="eyebrow">下一阶段</span><h3>阶段三 · 陆家嘴资管</h3><p>Primary Book / Risk Capital 交易员团队 · v0.4 筹备中</p></article>
      <h3 className="section-title">个人情报记事本</h3>
      {game.intel.length === 0 && <p className="empty">拜访联系人后，研报将在这里留档。</p>}
      <div className="feed-list intel-list">{game.intel.map(note => <article className="feed-card" key={note.id}>
        <div className="feed-meta"><b>{contactById[note.contact].name}</b><span>第 {note.week} 周展望</span>
          {note.badge && <span className={`news-label ${directionTone(note.direction)}`}>{note.badge}</span>}</div>
        <p>{note.text}</p>
      </article>)}</div>
    </>}
    <h3 className="section-title">成就徽章 <small>{archive.medals.length}/{achievements.length}</small></h3>
    <div className="medal-list">{achievements.map(item => {
      const earned = archive.medals.includes(item.id)
      return <article className="panel medal" data-earned={earned} key={item.id}>
        <Icon name="award" size={17} /><div><b>{item.title}</b><small>{item.detail}</small></div>
        <span className="medal-state">{earned ? '已获得' : '待解锁'}</span>
      </article>
    })}</div>
    <h3 className="section-title">历史战绩</h3>
    {archive.history.length === 0 && <p className="empty">完成一局后，战绩将在这里留档。</p>}
    <div className="feed-list">{[...archive.history].sort((a, b) => b.equity - a.equity).map(result => <article className="feed-card archive-row" key={result.id}>
      <span>{endings.find(item => item.id === result.ending)?.title}<small>第 {result.week} 周收官</small></span>
      <b>{money(result.equity)}</b>
    </article>)}</div>
    {!game && <>
      <h3 className="section-title">结局图鉴</h3>
      <div className="feed-list">{endings.map(ending => <article className="feed-card archive-row" key={ending.id}>
        <span>{ending.title}</span><b>{ending.id === 'bust' ? '≤ ¥0' : ending.id === 'rookie' ? '> ¥0' : `≥ ${money(ending.floor)}`}</b>
      </article>)}</div>
    </>}
    {onRestart && <button className="outline full restart" onClick={onRestart}>重新开局</button>}
  </section>
}
