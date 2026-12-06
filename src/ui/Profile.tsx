import { useState, type CSSProperties } from 'react'
import { cards, tiers } from '../content/cards'
import { careerTierFor, nextCareerTier } from '../content/career'
import { cityEvents } from '../content/cityEvents'
import { achievements, directoryBooks } from '../content/commissions'
import { origins } from '../content/origins'
import { districtById, equipment, equipmentById, equipmentSets, statKeys, type Equipment, type Stat } from '../content/places'
import { roster, type Npc, type NpcTier, type UnlockReq } from '../content/roster'
import { statColors, statUnlocksByStat } from '../content/statUnlocks'
import { cardBackSkinsUnlocked } from '../sim/bonds'
import { type Game } from '../sim/model'
import { nextStatUnlock } from '../sim/statUnlocks'
import { contactThreshold, hasEquipmentSet } from '../sim/stats'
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
  ].filter(Boolean).join(' · ') || '自由偶遇'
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
                  <p>{unlocked ? n.passiveDesc : '在对应城区逛逛偶遇后解锁全部档案与被动效果。'}</p>
                  <p>常驻城区：{n.district}</p>
                  <small>
                    {unlocked
                      ? `亲密 Lv.${g.contacts[n.id]}${rec && rec.total > 0 ? ` · 命中 ${rec.hit}/${rec.total}` : ''}`
                      : `结识门槛：${n.unlockReq.map(r => requirement(g, n, r)).join(' 或 ')}`}
                  </small>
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
            <div className="equipment-sets">
              {equipmentSets.map(set => {
                const complete = hasEquipmentSet(g, set.id)
                const ownedCount = set.items.filter(id => g.equipment.includes(id)).length
                return (
                  <div key={set.id} className="equip-set-row" data-complete={complete}>
                    <div className="equip-set-head">
                      <strong>{set.name} {ownedCount}/3{complete ? ' ✓' : ''}</strong>
                      <small>{set.desc}</small>
                    </div>
                    <div className="equip-set-items gear-art-grid">
                      {set.items.map(id => {
                        const e = equipmentById[id]
                        const owned = g.equipment.includes(id)
                        return (
                          <div key={id} className="gear-art-card" data-owned={owned} title={e.name + ' · ' + statsText(e.bonus)}>
                            <GearArt item={e} owned={owned} />
                            <div className="gear-art-copy">
                              <b>{e.name}</b>
                              <small>{statsText(e.bonus)}</small>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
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

export function Profile({ g, close, goStroll }: { g: Game; close: () => void; goStroll: () => void }) {
  const [tab, select] = useState<'档案' | '名录'>('档案')
  const [expandedStat, setExpandedStat] = useState<Stat | ''>('')
  const allSetsDone = equipmentSets.every(s => hasEquipmentSet(g, s.id))
  const career = careerTierFor(g.stats.ability, g.reputation, Object.keys(g.contacts).length)
  const nextCareer = nextCareerTier(career)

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
            { id: '档案' as const, label: '主角档案' },
            { id: '名录' as const, label: '上海滩名录' },
          ]}
        />
      }
    >
      {tab === '档案' ? (
        <>
          <section className="panel-list identity-card">
            <img src={avatarPath(g.person.avatar)} alt="主角" />
            <h3>{g.person.name}</h3>
            <small>{g.person.age} 岁 · {origins[g.person.origin].name} · {career.title}</small>
            <span className="copper-plaque">声望 {g.reputation}{allSetsDone ? ' · 沪上名流' : ''}</span>
            <small className="career-next-note">
              {nextCareer
                ? `晋升【${nextCareer.title}】：能力≥${nextCareer.minAbility} · 声望≥${nextCareer.minReputation} · 人脉≥${nextCareer.minContacts}（月分红 +${yuan(nextCareer.monthlyBonus)}）`
                : `已达巅峰职级 · 月分红 +${yuan(career.monthlyBonus)}`}
            </small>
          </section>
          <section className="panel-detail profile-stats">
            {statKeys.map(k => {
              const n = g.stats[k]
              const next = nextStatUnlock(g, k)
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
                  {expandedStat === k && (
                    <ul className="stat-tier-list">
                      {statUnlocksByStat[k].map(u => (
                        <li key={u.id} className={n >= u.threshold ? 'is-done' : ''}>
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
          </section>
        </>
      ) : (
        <Directory g={g} goStroll={goStroll} />
      )}
    </PanelShell>
  )
}
