import { useState, type FormEvent } from 'react'
import { assetById } from '../sim/model'
import { npcById } from '../content/roster'
import { Radar, PixelIcon } from './Visuals'
import { scenes, type ShanghaiScene } from '../content/scenes'
import { origins, portraits, type Avatar, type OriginId } from '../content/origins'
import { stamp } from '../sim/macro'
import type { Profile } from '../sim/model'
import type { Archive } from '../sim/storage'
import { Pager } from './Pager'
import { Dialog } from './Dialog'
import { avatarPath, yuan } from './format'

export function Entry({ archive, enter, resume }: { archive: Archive; enter: (p: Profile) => void; resume: () => void }) {
  const [scene, setScene] = useState<ShanghaiScene>(scenes.bund)
  const [origin, setOrigin] = useState<OriginId>('coder')
  const [avatar, setAvatar] = useState<Avatar>('coder')
  const [name, setName] = useState('')
  const [age, setAge] = useState('25')
  const [panel, setPanel] = useState<'' | 'history' | 'replace'>('')
  const [historyPage, setHistoryPage] = useState(0)
  const o = origins[origin]
  const begin = () => enter({ origin, avatar, name: name.trim() || '沪上客', age: Number(age) })
  function submit(e: FormEvent) {
    e.preventDefault()
    if (archive.game && !archive.game.ended) setPanel('replace')
    else begin()
  }
  return <main className="entry">
    <section className="night">
      <img className="city" src={scene.src} alt={scene.landmark + '像素夜景'} />
      <div className="night-shade" />
      <div className="mast"><PixelIcon name="skyline"/><span>{scene.landmark}</span></div>
      <div className="night-caption"><h1>上海滩股神</h1></div>
      <div className="scene-picker" role="group" aria-label="切换上海地标">
        {Object.values(scenes).map(place => <button key={place.src} type="button" aria-pressed={scene === place}
          onClick={() => setScene(place)}>{place.label}</button>)}
      </div>
    </section>
    <form className="entry-form" onSubmit={submit}>
      <div className="entry-heading"><h2>入场档案</h2><button type="button" className="text-button" onClick={() => setPanel('history')}>历史战绩 ↗</button></div>
      <div className="identity"><label>称呼<input maxLength={10} value={name} placeholder="沪上客" onChange={e => setName(e.target.value)} /></label>
        <label>年龄<input required type="number" min={18} max={45} step={1} value={age} onChange={e => setAge(e.target.value)} /></label></div>
      <fieldset><legend>人物肖像</legend><div className="portraits">{portraits.map(p => <button type="button" key={p.id} title={p.name}
        aria-label={p.name} aria-pressed={avatar === p.id} onClick={() => setAvatar(p.id)}><img src={avatarPath(p.id)} alt="" /></button>)}</div></fieldset>
      <fieldset><legend>开局出身</legend><div className="origins">{(Object.keys(origins) as OriginId[]).map(id =>
        <button type="button" key={id} aria-pressed={origin === id} onClick={() => setOrigin(id)}>{origins[id].name}</button>)}</div></fieldset>
      <div className="origin-preview"><Radar stats={o.stats}/><div><small>初始现金</small><strong>{yuan(o.cash)}</strong>
        <span>{o.home ? assetById[o.home].name : '租住上海'} · 月薪 {yuan(o.income)}</span>
        <div className="friends">{o.contacts.map(id => <span key={id}><img src={npcById[id].portrait} alt=""/>{npcById[id].name}</span>)}</div></div></div>
      <div className="entry-submit">{archive.game && <button type="button" onClick={resume}>{archive.game.ended ? '查阅终刊' : '继续存档'}<small>{stamp(archive.game.week)}</small></button>}
        <button className="gold" type="submit">入场开盘 <span>→</span></button></div>
    </form>
    {panel === 'replace' && <Dialog title="另立档案" close={() => setPanel('')}><p>当前进度为 {archive.game?.person.name} 的 {stamp(archive.game!.week)}。新档案将覆盖这局进度。</p>
      <button className="gold" onClick={begin}>建立新档案</button></Dialog>}
    {panel === 'history' && <Dialog title="历史战绩" close={() => setPanel('')}><div className="records">
      {archive.history.length ? archive.history.slice(historyPage*5, (historyPage+1)*5).map(r => <article key={r.id}><b>{r.name} · {r.title}</b><strong>{yuan(r.worth)}</strong></article>) : <p>首份战绩将于收官后归档。</p>}</div><Pager page={historyPage} size={5} count={archive.history.length} go={setHistoryPage}/></Dialog>}
  </main>
}
