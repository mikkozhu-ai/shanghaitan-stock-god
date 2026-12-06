import { LifeHistory } from './LifeHistory'
import { profitHint } from '../sim/relationships'
import { outingSlot } from '../sim/outingClock'
import { useState, type CSSProperties } from 'react'
import { cards, tiers } from '../content/cards'
import { circles } from '../content/growth'
import { gateProgress, xpCost } from '../sim/training'
import { backgroundParts } from '../sim/derivedStats'
import { netWorth } from '../sim/trading'
import { cityEvents } from '../content/cityEvents'
import { achievements, directoryBooks } from '../content/commissions'
import { origins } from '../content/origins'
import { districtById, equipment, equipmentById, gearSlots, type GearSlot, statKeys, type Equipment, type Stat } from '../content/places'
import { roster, type Npc, type NpcTier, type UnlockReq } from '../content/roster'
import { statColors, statUnlocksByStat } from '../content/statUnlocks'
import { CrewBonuses, CrewSeats } from './Crew'
import type { Send } from './Workspace'
import { cardBackSkinsUnlocked } from '../sim/bonds'
import { passiveStrength, type Game } from '../sim/model'
import { hasStatUnlock, nextStatUnlock } from '../sim/statUnlocks'
import { contactThreshold } from '../sim/stats'
import { Empty } from './Empty'
import { avatarPath, faceBoxImgStyle, yuan } from './format'
import { ListRow } from './ListRow'
import { PanelShell } from './PanelShell'
import { Tabs } from './Tabs'
import { CardFace, PixelIcon, rankNames, statNames, statsText } from './Visuals'

function requirement(g: Game, n: Npc, req: UnlockReq) {
  const threshold = (value: number) => contactThreshold(g, n, value)
  return [
    statsText(Object.fromEntries(Object.entries(req.stats ?? {}).map(([k, v]) => [k, threshold(v)]))).replaceAll('+', '≥'),
    req.netWorth && '净资产 ' + yuan(threshold(req.netWorth)),
    req.holdings && (req.holdings === 'cards' ? '持有卡牌' : '持有藏品') + ' ' + req.count + ' 件',
    req.fixedIncomePeak && '固收持仓峰值 ' + yuan(threshold(req.fixedIncomePeak)),
    req.commodityTrades && '大宗成交 ' + threshold(req.commodityTrades) + ' 笔',
    req.foreignProfit && '外股盈利 ' + yuan(threshold(req.foreignProfit)),
    req.techProfit && '科技股盈利 ' + yuan(threshold(req.techProfit)),
  ].filter(Boolean).join(' · ') || '无额外门槛'
}

function GearArt({ item, owned }: { item: Equipment; owned: boolean }) {
  const [missing, setMissing] = useState(false)
  return (
    <span className={`gear-thumb px-inset${owned ? ' is-owned' : ''}`}>
      {!missing ? (
        <img src={item.art} alt={item.name} onError={() => setMissing(true)} />
      ) : (
        <PixelIcon name="diamond" />
      )}
    </span>
  )
}

type BookId = typeof directoryBooks[number]['id']

function Directory({ g, goStroll }: { g: Game; goStroll: () => void }) {
  const [book, setBook] = useState<BookId>('npcs')
  const [tier, setTier] = useState<NpcTier | ''>('')
  const [cardTier, setCardTier] = useState<string>(tiers[0])
  const [key, select] = useState('')

  const npcCount = Object.keys(g.contacts).length
  const cardCount = g.collection.length
  const gearCount = g.equipment.length
  const eventCount = g.seenCityEvents?.length ?? 0
  const achCount = g.achievements?.length ?? 0

  const bookTabs = [
    { id: 'npcs' as const, label: `人物 ${npcCount}/${roster.length}` },
    { id: 'cards' as const, label: `道具 ${cardCount}/${cards.length}` },
    { id: 'gear' as const, label: `装备 ${gearCount}/${equipment.length}` },
    { id: 'events' as const, label: `事件 ${eventCount}/${cityEvents.length}` },
    { id: 'achievements' as const, label: `成就 ${achCount}/${achievements.length}` },
  ]
  const activeBookMeta = directoryBooks.find(b => b.id === book)!

  return (
    <div className="directory-wrap">
      <div className="directory-top">
        <Tabs label="上海滩名录" value={book} change={v => { setBook(v); select('') }} items={bookTabs} />
        <small className="directory-reward">收集奖励：{activeBookMeta.reward}</small>
      </div>

      <div className="directory-body">
        {book === 'npcs' && (() => {
          const list = roster.filter(n => !tier || n.tier === tier)
          const n = list.find(x => x.id === key) ?? list[0]
          const unlocked = Boolean(g.contacts[n.id])
          const rec = g.npcRecord[n.id]
          return (
            <>
              <section className="panel-list">
                <Tabs
                  label="人物品阶"
                  value={tier}
                  change={setTier}
                  items={(['', ...Object.keys(rankNames)] as (NpcTier | '')[]).map(id => ({ id, label: id ? rankNames[id] : '全部' }))}
                />
                {list.map(r => {
                  const known = Boolean(g.contacts[r.id])
                  const rr = g.npcRecord[r.id]
                  const hit = rr && rr.total > 0 ? ` · 命中 ${rr.hit}/${rr.total}` : ''
                  return (
                    <ListRow
                      key={r.id}
                      title={known ? r.name : `${rankNames[r.tier]}卡人物`}
                      subtitle={known ? r.role + hit : r.district}
                      icon={<img src={r.portrait} alt="" className={known ? '' : 'sil-portrait'} style={faceBoxImgStyle(r.faceBox)} />}
                      selected={n.id === r.id}
                      info={known ? 'Lv.' + g.contacts[r.id] : '未结识'}
                      onClick={() => select(r.id)}
                    />
                  )
                })}
              </section>
              <article className="panel-detail dossier">
                <img src={n.portrait} alt={unlocked ? n.name + '全身立绘' : '未结识人物剪影'} className={unlocked ? '' : 'sil-portrait'} />
                <div>
                  <small>{rankNames[n.tier]}卡 · {unlocked ? n.role : '尚未结识'}</small>
                  <h3>{unlocked ? n.name : `${n.district} · 神秘人物`}</h3>
                  <p>{unlocked ? n.passiveDesc + '（现在 ' + Math.round(passiveStrength(g,n.passiveEffect)*100) + '%）' : '结识后可查看档案，加入班底即可启用被动。'}</p>
                  <p>常驻城区：{n.district}</p>
                  <small>
                    {unlocked
                      ? `亲密 Lv.${g.contacts[n.id]}${rec && rec.total > 0 ? ` · 命中 ${rec.hit}/${rec.total}` : ''}`
                      : `结识门槛：${n.unlockReq.map(r => requirement(g, n, r)).join(' 或 ')}`}
                  </small>
                  {unlocked && g.contacts[n.id] >= 3 && <p>{profitHint(g,n.id)}</p>}
                </div>
              </article>
            </>
          )
        })()}

        {book === 'cards' && (() => {
          const list = cards.filter(c => tiers[c.tier - 1] === cardTier)
          const card = list.find(c => c.id === key) ?? list[0]
          return (
            <>
              <section className="panel-list">
                <Tabs label="道具品质" value={cardTier} change={setCardTier} items={tiers.map(t => ({ id: t, label: t }))} />
                {list.map(c => (
                  <ListRow
                    key={c.id}
                    title={c.name}
                    info={g.collection.includes(c.id) ? '✓' : '未收'}
                    selected={c.id === card.id}
                    onClick={() => select(c.id)}
                  />
                ))}
              </section>
              <article className="panel-detail dossier">
                <CardFace id={card.id} />
                <div>
                  <small>{cardTier}</small>
                  <h3>{card.name}</h3>
                  <p>{card.desc}</p>
                </div>
              </article>
            </>
          )
        })()}

        {book === 'gear' && (
          <section className="panel-detail directory-grid-panel">
            <div className="gear-art-grid">{equipment.map(e=><div key={e.id} className="gear-art-card" data-owned={g.equipment.includes(e.id)}>
              <GearArt item={e} owned={g.equipment.includes(e.id)}/><div className="gear-art-copy"><b>{e.name}</b><small>{gearSlots[e.slot]} · {e.effect}</small></div>
            </div>)}</div>
            {!gearCount ? <Empty kind="wallet" text="尚未购置城区装备" action="去逛逛采购" go={goStroll} /> : (
              <button type="button" className="px-raised" onClick={goStroll}>去逛逛采购</button>
            )}
          </section>
        )}

        {book === 'events' && (
          <section className="panel-detail directory-grid-panel">
            <div className="ach-grid">
              {cityEvents.map(ev => {
                const seen = (g.seenCityEvents ?? []).includes(ev.id)
                return (
                  <article key={ev.id} className={`ach-card${seen ? ' is-done' : ''}`}>
                    <strong>{seen ? ev.title : '？？？'}</strong>
                    <small>{districtById[ev.districtId].name} · {seen ? '已见识' : '待探索'}</small>
                  </article>
                )
              })}
            </div>
          </section>
        )}

        {book === 'achievements' && (
          <section className="panel-detail directory-grid-panel">
            <p className="ach-skin-note">已解锁手牌卡背皮肤：{cardBackSkinsUnlocked(g)} / 3 款（每 10 项成就解锁 1 款）</p>
            <div className="ach-grid">
              {achievements.map(a => {
                const done = (g.achievements ?? []).includes(a.id)
                return (
                  <article key={a.id} className={`ach-card${done ? ' is-done' : ''}`}>
                    <strong>{done ? '✓ ' : ''}{a.name}</strong>
                    <small>{a.desc}</small>
                  </article>
                )
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

export function Profile({ g, close, goStroll, send }: { g: Game; send: Send; close: () => void; goStroll: () => void }) {
  const [tab, select] = useState<'我' | '生涯' | '名录'>('我')
  const [expandedStat, setExpandedStat] = useState<Stat | ''>('')
  const allGear = g.equipment.length === equipment.length
  const career = circles[g.circle]
  const nextCareer = circles[g.circle + 1]
  const parts = backgroundParts(g)

  return (
    <PanelShell
      g={g}
      kind="profile"
      title="人物"
      banner="./art/banners/profile.png"
      close={close}
      tabs={
        <Tabs
          label="人物档案"
          value={tab}
          change={select}
          items={[
            { id: '我' as const, label: '我' },
            { id: '生涯' as const, label: '生涯' },
            { id: '名录' as const, label: '上海滩名录' },
          ]}
        />
      }
    >
      {tab === '我' ? (
        <>
          <section className="panel-list identity-card">
            <img src={avatarPath(g.person.avatar)} alt="主角" />
            <h3>{g.person.name}</h3>
            <small className="identity-facts"><span>{g.person.age} 岁</span><span>· {origins[g.person.origin].name}</span><span>· {career.title}</span></small>
            <span className="copper-plaque">声望 {g.reputation}{allGear ? ' · 沪上名流' : ''}</span>
            <small className="career-next-note">
              {nextCareer
                ? `距${nextCareer.title} · 净资产差 ${yuan(Math.max(0, nextCareer.worth - netWorth(g)))} · 声望差 ${Math.max(0, nextCareer.reputation - g.reputation)}`
                : '已达最高圈层'}
            </small>
            <div className="wardrobe">{(Object.keys(gearSlots) as GearSlot[]).map(slot=>{
              const owned=equipment.filter(e=>e.slot===slot && g.equipment.includes(e.id))
              return <label key={slot}>{gearSlots[slot]}<select aria-label={gearSlots[slot]} value={g.outing.worn[slot]??''}
                disabled={!outingSlot(g)||!owned.length} onChange={e=>send({type:'EQUIP',id:e.target.value})}>
                <option value="" disabled>未穿戴</option>{owned.map(e=><option value={e.id} key={e.id}>{e.name}</option>)}</select>
              </label>
            })}<small>{!outingSlot(g)?'休市可换装':Object.values(g.outing.worn).map(id=>equipmentById[id].effect).join(' · ')}</small></div>
          </section>
          <CrewSeats g={g} send={send}/>
          <section className="panel-detail profile-stats">
            {statKeys.map(k => {
              const n = g.stats[k]
              const next = nextStatUnlock(g, k)
              const gate = k === 'wealth' || k === 'background' ? undefined : gateProgress(g, k)
              const detail = k === 'wealth' ? '净资产 ' + yuan(netWorth(g))
                : k === 'background' ? `出身 ${parts.origin} · 人脉 ${parts.network} · 声望 ${parts.reputation}`
                : n === 100 ? '修炼已满' : `经验 ${g.xp[k]} / ${xpCost(n)}`
              const color = statColors[k]
              return (
                <div key={k} className="stat-block" style={{ '--stat-color': color } as CSSProperties}>
                  <div className="stat-line">
                    <b className={`stat-label stat-tag-${k}`}>{statNames[k]} {n}</b>
                    <div className="stat-bar-track" aria-label={`${statNames[k]} ${n} / 100`}>
                      <i className="stat-bar-fill" style={{ width: `${n}%` }} />
                      {[25, 50, 75].map(t => (
                        <span key={t} className={`stat-tick${n >= t ? ' is-reached' : ''}`} style={{ left: `${t}%` }} />
                      ))}
                    </div>
                    <small className="stat-next">
                      {next ? `差 ${next.remaining} → ${next.unlock.label}` : '✓ 全部门槛已解锁'}
                    </small>
                    <button
                      type="button"
                      className="px-raised stat-expand-btn"
                      aria-label={statNames[k] + '解锁表'}
                      aria-expanded={expandedStat === k}
                      onClick={() => setExpandedStat(expandedStat === k ? '' : k)}
                    >
                      ?
                    </button>
                  </div>
                  <small className="growth-detail">{detail}{gate && g.xp[k] >= xpCost(n) && ` · 卡在 ${n} · ${gate.label}（${Math.min(gate.need, gate.count)} / ${gate.need}）`}</small>
                  {expandedStat === k && (
                    <ul className="stat-tier-list">
                      {statUnlocksByStat[k].map(u => (
                        <li key={u.id} className={hasStatUnlock(g, k, u.threshold) ? 'is-done' : ''}>
                          <b>{u.threshold}</b>
                          <span>{u.label}</span>
                          <small>{u.detail}</small>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
            <CrewBonuses g={g}/>
          </section>
        </>
      ) : tab === '生涯' ? <LifeHistory g={g} /> : (
        <Directory g={g} goStroll={goStroll} />
      )}
    </PanelShell>
  )
}
