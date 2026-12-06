import { startingStats } from '../sim/derivedStats'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { assets, categories } from '../content/assets'
import { avatarFaceBox, origins, type Gender, type OriginId } from '../content/origins'
import { statKeys, statRules, type Stat } from '../content/places'
import { npcById } from '../content/roster'
import { scenes } from '../content/scenes'
import { stamp } from '../sim/macro'
import { assetById, type Profile } from '../sim/model'
import { projectBill } from '../sim/billing'
import { createGame, startingAge } from '../sim/state'
import { salaryMultiplier } from '../sim/stats'
import type { Archive } from '../sim/storage'
import { Dialog } from './Dialog'
import { avatarPath, faceBoxImgStyle, percent, quotePrice, tone, yuan } from './format'
import { PixelIcon, statNames } from './Visuals'

const originIds = Object.keys(origins) as OriginId[]
const shortStamp = (week: number) => stamp(week).replace(' · ', ' ')
const sum = (values: Record<string, number>) => Object.values(values).reduce((a, b) => a + b, 0)

/** 开屏底边的行情跑马灯：只是氛围装饰，涨跌幅是随机生成的假数据 */
function TitleTicker() {
  const [items] = useState(() => assets
    .filter(a => a.category === 'cn' || a.category === 'global' || a.category === 'comm')
    .map(a => ({ id: a.id, name: a.name, code: a.code, price: a.price, pct: (Math.random() + Math.random() - 1) * 5.2 })))
  const row = (copy: number) => (
    <div className="ticker-row" key={copy}>
      {items.map(item => (
        <span key={item.id} className="ticker-item">
          <i>{item.code}</i>
          <b>{item.name}</b>
          <span>{quotePrice(item.price * (1 + item.pct / 100))}</span>
          <em className={tone(item.pct)}>{item.pct >= 0 ? '▲' : '▼'}{percent(item.pct)}</em>
        </span>
      ))}
    </div>
  )
  return <div className="title-ticker" aria-hidden="true"><div className="ticker-track">{[0, 1].map(row)}</div></div>
}

export function Entry({
  archive, enter, resume, initialScreen = 'title',
}: {
  archive: Archive
  enter: (p: Profile) => void
  resume: () => void
  initialScreen?: 'title' | 'select'
}) {
  const titleScene = scenes.bund
  const [screen, setScreen] = useState<'title' | 'select'>(initialScreen)
  const [origin, setOrigin] = useState<OriginId>('coder')
  const [prevScene, setPrevScene] = useState<string>(origins.coder.scene)
  const [gender, setGender] = useState<Gender>('m')
  const [name, setName] = useState('')
  const [age, setAge] = useState(origins.coder.defaultAge)
  const [rule, setRule] = useState<Stat | ''>('')
  const [panel, setPanel] = useState<'' | 'history' | 'replace'>('')

  const holdTimeout = useRef<number | null>(null)
  const holdInterval = useRef<number | null>(null)
  const o = origins[origin]
  const previewStats = startingStats(origin)
  const avatar = o.avatars[gender]

  function stopHold() {
    if (holdTimeout.current !== null) { clearTimeout(holdTimeout.current); holdTimeout.current = null }
    if (holdInterval.current !== null) { clearInterval(holdInterval.current); holdInterval.current = null }
  }
  useEffect(() => stopHold, [])

  function chooseOrigin(id: OriginId) {
    if (id === origin) return
    setPrevScene(origins[origin].scene)
    setOrigin(id)
    setAge(origins[id].defaultAge)
    setRule('')
  }

  function stepAge(delta: number) {
    setAge(cur => Math.min(o.maxAge, Math.max(o.minAge, cur + delta)))
  }

  function startHold(delta: number) {
    stopHold()
    holdTimeout.current = window.setTimeout(() => {
      holdInterval.current = window.setInterval(() => {
        setAge(cur => {
          const next = Math.min(o.maxAge, Math.max(o.minAge, cur + delta))
          if (next === cur) stopHold()
          return next
        })
      }, 75)
    }, 340)
  }

  const begin = () => enter({
    origin,
    avatar,
    name: name.trim() || '沪上客',
    age: startingAge(origin, age),
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    if (archive.game && !archive.game.ended) setPanel('replace')
    else begin()
  }

  const hasSave = Boolean(archive.game)
  const monthlyIncome = Math.round(o.income * salaryMultiplier(o.stats.ability, 0))
  const housing = o.home ? assetById[o.home].name : origin === 'prodigy' ? '随家人居住' : '租住上海'
  const benefits = o.benefit.split(' · ')
  // 用引擎自己的月结算预估开局第一个月的收支，让玩家选出身时就看得到月净现金流
  const flow = useMemo(() => {
    const bill = projectBill(createGame({ origin, avatar: origins[origin].avatars.m, name: '', age: startingAge(origin, age) }, 1))
    const income = sum(bill.income), spend = sum(bill.expenses), net = bill.net
    return { income, spend, net, runway: net < 0 ? Math.floor(origins[origin].cash / -net) : null }
  }, [origin, age])

  return (
    <main className={'entry ' + (screen === 'title' ? 'entry-title' : 'entry-select')}>
      {screen === 'title' ? (
        <>
          <img className="title-city" src={titleScene.src} alt={titleScene.landmark + '像素夜景'} />
          <div className="title-shade" aria-hidden="true" />
          <div className="title-rain" aria-hidden="true" />
          <div className="title-mast"><PixelIcon name="skyline" /><span>{titleScene.landmark}</span></div>
          <section className="title-hero">
            <h1>上海滩股神</h1>
            <div className="title-actions">
              {archive.game && (
                <button type="button" className="entry-cta" title={'继续 · ' + shortStamp(archive.game.week)} data-action="resume" onClick={resume}>
                  {archive.game.ended ? '查阅终刊' : '继续'}
                </button>
              )}
              <button
                type="button"
                className={hasSave ? undefined : 'entry-cta'}
                data-action="new"
                onClick={() => setScreen('select')}
              >
                新开一局
              </button>
              <button type="button" data-action="history" onClick={() => setPanel('history')}>
                历史战绩
              </button>
            </div>
          </section>
          <TitleTicker />
        </>
      ) : (
        <form className="select-form" noValidate onSubmit={submit}>
          <div className="stage-bg" aria-hidden="true">
            <img className="stage-scene stage-scene-prev" src={prevScene} alt="" />
            <img key={o.scene} className="stage-scene stage-scene-now" src={o.scene} alt="" />
            <div className="stage-shade" />
          </div>

          <section className="entry-stage" aria-label="主角形象">
            <button type="button" className="px-raised back-btn" onClick={() => { setRule(''); setScreen('title') }}>
              ← 返回
            </button>
            <div className="hero-wrap">
              <div className="hero-shadow" aria-hidden="true" />
              <img
                key={origin + '-' + gender}
                className="hero-figure"
                src={avatarPath(avatar)}
                alt={o.name + (gender === 'm' ? '男' : '女') + '主角全身立绘'}
              />
            </div>
            <div className="gender-switch" role="group" aria-label="选择性别">
              <button type="button" className="px-raised" aria-pressed={gender === 'm'} onClick={() => setGender('m')}>
                ♂ 男
              </button>
              <button type="button" className="px-raised" aria-pressed={gender === 'f'} onClick={() => setGender('f')}>
                ♀ 女
              </button>
            </div>
          </section>

          <section className="entry-identity" aria-label="称呼与年龄">
            <label className="id-name">
              <span>称呼</span>
              <input maxLength={10} value={name} placeholder="沪上客" onChange={e => setName(e.target.value)} />
            </label>
            <div className="id-age">
              <span>年龄</span>
              <div className="age-stepper">
                <button
                  type="button"
                  className="px-raised age-step"
                  aria-label="减少年龄"
                  disabled={age <= o.minAge}
                  onClick={() => stepAge(-1)}
                  onPointerDown={() => startHold(-1)}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                >−</button>
                <output className="age-value px-inset" aria-label="年龄">{age}</output>
                <button
                  type="button"
                  className="px-raised age-step"
                  aria-label="增加年龄"
                  disabled={age >= o.maxAge}
                  onClick={() => stepAge(1)}
                  onPointerDown={() => startHold(1)}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                >+</button>
                <small className="age-range">{o.minAge}–{o.maxAge}</small>
              </div>
            </div>
          </section>

          <section className="entry-builder">
            <div className="builder-head">
              <h2>开局出身</h2>
              <div className="benefit-tags" aria-label="出身天赋">
                {benefits.map(tag => <span key={tag} className="benefit-tag">{tag}</span>)}
              </div>
            </div>

            <div className="origin-grid" role="group" aria-label="开局出身">
              {originIds.map(id => {
                const item = origins[id]
                return (
                  <button
                    key={id}
                    type="button"
                    className="origin-card px-raised"
                    data-origin={id}
                    aria-pressed={origin === id}
                    onClick={() => chooseOrigin(id)}
                  >
                    <span className="face origin-face"><img src={avatarPath(item.avatars[gender])} alt="" style={faceBoxImgStyle(avatarFaceBox[item.avatars[gender]])} /></span>
                    <span className="origin-meta">
                      <strong className="origin-name">{item.name}</strong>
                      <span className="origin-trait">{item.benefit.split(' · ')[0]}</span>
                      <small className="origin-cash">{yuan(item.cash)}</small>
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="origin-detail px-inset">
              <div className="origin-brief">
                <p className="origin-story">{o.story}</p>
                <div className="origin-net" aria-label="开局每月净现金流">
                  <small>每月净现金流</small>
                  <b className={tone(flow.net)}>{flow.net >= 0 ? '+' : '−'}{yuan(Math.abs(flow.net))}</b>
                  <small className="origin-net-note">
                    收入 {yuan(flow.income)} − 支出 {yuan(flow.spend)}
                    {flow.runway !== null && ` · 不交易约撑 ${flow.runway} 个月`}
                  </small>
                </div>
              </div>
              <div className="entry-stats">
                {statKeys.map(k => {
                  const n = previewStats[k]
                  return (
                    <div className="entry-stat" key={k}>
                      <b>{statNames[k]}</b>
                      <meter min="0" max="100" value={n} aria-label={statNames[k] + ' ' + n} />
                      <span className="stat-num">{n}</span>
                      <button
                        type="button"
                        className="px-raised stat-help"
                        aria-label={statNames[k] + '规则'}
                        aria-expanded={rule === k}
                        onClick={() => setRule(rule === k ? '' : k)}
                      >?</button>
                    </div>
                  )
                })}
                {rule && (
                  <p className="entry-rule-tip" role="note">
                    <b>{statNames[rule]}：</b>{statRules[rule]}
                  </p>
                )}
              </div>

              <div className="entry-facts">
                <dl className="fact-list">
                  <div><dt>{origin === 'retiree' ? '养老金' : '月收入'}</dt><dd>{yuan(monthlyIncome)}</dd></div>
                  <div><dt>住房</dt><dd>{housing}</dd></div>
                  <div><dt>风向</dt><dd>{categories[o.wind]}</dd></div>
                  <div><dt>起步</dt><dd>{yuan(o.cash)}</dd></div>
                </dl>
                <div className="entry-contacts">
                  <span className="contacts-label">人脉</span>
                  <div className="contacts-list">
                    {o.contacts.map(id => (
                      <span key={id} className="contact-chip">
                        <i className="face"><img src={npcById[id].portrait} alt="" style={faceBoxImgStyle(npcById[id].faceBox)} /></i>
                        {npcById[id].name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div className="entry-submit">
            <button type="submit" className="px-raised entry-cta">
              <span>入场开盘</span>
              <PixelIcon name="arrow" />
            </button>
          </div>
        </form>
      )}

      {panel === 'replace' && (
        <Dialog title="另立档案" close={() => setPanel('')}>
          <p>当前进度为 {archive.game?.person.name} 的 {stamp(archive.game!.week)}。新档案将覆盖这局进度。</p>
          <button className="px-raised entry-cta" onClick={begin}>建立新档案</button>
        </Dialog>
      )}
      {panel === 'history' && (
        <Dialog title="历史战绩" close={() => setPanel('')}>
          <div className="records">
            {archive.history.length
              ? archive.history.map(r => <article key={r.id}><b>{r.name} · {r.title}</b><strong>{yuan(r.worth)}</strong></article>)
              : <p>首份战绩将于收官后归档。</p>}
          </div>
        </Dialog>
      )}
    </main>
  )
}
