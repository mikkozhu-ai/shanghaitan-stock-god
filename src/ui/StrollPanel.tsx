import { useEffect, useRef, useState } from 'react'
import { beatOf } from '../content/beats'
import {
  districtById,
  equipment,
  equipmentSets,
  venueKindLabels,
  venues,
  type DistrictId,
  type Equipment,
  type ShopId,
  type Venue,
} from '../content/places'
import { npcById, roster, type Npc, type UnlockReq } from '../content/roster'
import { FAMILIARITY_TIERS } from '../content/weekendSpecials'
import { assetById, type Game } from '../sim/model'
import { ktvCost, tableCost } from '../sim/minigameFlow'
import { venueAvailability } from '../sim/social'
import { contactThreshold, eligible, purchasePrice } from '../sim/stats'
import { activeWeekendSpecial, districtFamiliarity, weekendSightingsForWeek } from '../sim/weekend'
import { Dialog } from './Dialog'
import { FloatText } from './FloatText'
import { faceBoxImgStyle, yuan } from './format'
import { ListRow } from './ListRow'
import { PanelShell } from './PanelShell'
import { StrollMap } from './StrollMap'
import { PixelIcon, rankNames, statsText, type PixelIconName } from './Visuals'
import type { Send } from './Workspace'

function requirementText(g: Game, n: Npc, req: UnlockReq) {
  const th = (v: number) => contactThreshold(g, n, v)
  return [
    statsText(Object.fromEntries(Object.entries(req.stats ?? {}).map(([k, v]) => [k, th(v)]))).replaceAll('+', '≥'),
    req.netWorth && '净资产 ' + yuan(th(req.netWorth)),
    req.holdings && (req.holdings === 'cards' ? '持有卡牌' : '持有藏品') + ' ' + req.count + ' 件',
    req.fixedIncomePeak && '固收持仓峰值 ' + yuan(th(req.fixedIncomePeak)),
    req.commodityTrades && '大宗成交 ' + th(req.commodityTrades) + ' 笔',
    req.foreignProfit && '外股盈利 ' + yuan(th(req.foreignProfit)),
    req.techProfit && '科技股盈利 ' + yuan(th(req.techProfit)),
  ].filter(Boolean).join(' · ') || '自由偶遇'
}

function ShopGearIcon({ item }: { item: Equipment }) {
  const [missing, setMissing] = useState(false)
  return !missing
    ? <img src={item.art} alt={item.name} onError={() => setMissing(true)} />
    : <PixelIcon name="diamond" />
}

export function RevealNpcDialog({
  npcId,
  onClose,
  onMeet,
}: {
  npcId: string
  onClose: () => void
  onMeet?: (id: string) => void
}) {
  const n = npcById[npcId]
  if (!n) return null
  const beatNames = beatOf(npcId).map(id => assetById[id]?.name).filter(Boolean)
  return (
    <Dialog title="结识新人物" close={onClose}>
      <div className={`reveal-npc tier-border-${n.tier}`}>
        <div className="reveal-npc-portrait px-inset">
          <img src={n.portrait} alt={n.name} />
        </div>
        <div className="reveal-npc-info">
          <small>{rankNames[n.tier]}卡 · {n.role} · {n.district}</small>
          <h3>{n.name}</h3>
          <p className="reveal-passive">{n.passiveDesc}</p>
          <div className="reveal-beats">
            <small>圈子标的（以后可以找他打听这些）：</small>
            <div className="reveal-beat-pills">
              {beatNames.slice(0, 8).map(name => (
                <span key={name} className="px-inset beat-chip">{name}</span>
              ))}
              {beatNames.length > 8 && <span className="px-inset beat-chip">等 {beatNames.length} 只</span>}
            </div>
          </div>
          <div className="decision">
            {onMeet && <button className="px-raised gold" onClick={() => onMeet(npcId)}>立即约见</button>}
            <button className="px-raised" onClick={onClose}>收下名片</button>
          </div>
        </div>
      </div>
    </Dialog>
  )
}

export function StrollPanel({
  g,
  send,
  close,
  openNpc,
  onEventDelay,
  onOpenKtv,
}: {
  g: Game
  send: Send
  close: () => void
  openNpc?: (npcId: string) => void
  onEventDelay?: (hold: boolean) => void
  onOpenKtv?: () => void
}) {
  const [districtId, setDistrictId] = useState<DistrictId>('lujiazui')
  const [openShop, setOpenShop] = useState<ShopId | null>(null)
  const [clicked, setClicked] = useState<{ id: string; seq: number; text: string } | null>(null)
  const [revealNpcId, setRevealNpcId] = useState<string | null>(null)
  const [familiarBanner, setFamiliarBanner] = useState<string | null>(null)
  const seenStrollRef = useRef<number>(g.lastStroll?.id ?? 0)

  const district = districtById[districtId]
  const fam = districtFamiliarity(g, districtId)
  const baseVenues = venues.filter(v => v.districtId === districtId)
  const districtVenues = fam.hasHiddenVenue ? [...baseVenues, fam.hiddenVenue] : baseVenues
  const residents = roster.filter(n => n.district === district.name)
  const isNight = g.session === 'night'
  const isWeekend = g.phase === 'weekend'
  const wkSpecial = activeWeekendSpecial(g, districtId)
  const sightedIds = new Set(
    isWeekend ? weekendSightingsForWeek(g).filter(s => s.districtId === districtId).map(s => s.npc.id) : [],
  )

  useEffect(() => () => onEventDelay?.(false), [onEventDelay])

  useEffect(() => {
    const out = g.lastStroll
    if (!out || out.id === seenStrollRef.current) return
    seenStrollRef.current = out.id
    onEventDelay?.(true)
    const timers: number[] = []
    if (out.newNpcId) {
      timers.push(window.setTimeout(() => {
        setRevealNpcId(out.newNpcId!)
      }, 300))
    } else if (out.familiarNpcId) {
      timers.push(window.setTimeout(() => {
        setFamiliarBanner(`偶遇 ${npcById[out.familiarNpcId!]?.name ?? ''} · 亲密 +1`)
      }, 300))
      timers.push(window.setTimeout(() => {
        onEventDelay?.(false)
      }, 600))
      timers.push(window.setTimeout(() => setFamiliarBanner(null), 2600))
    } else {
      timers.push(window.setTimeout(() => {
        onEventDelay?.(false)
      }, 300))
    }
    return () => timers.forEach(t => window.clearTimeout(t))
  }, [g.lastStroll?.id, onEventDelay])

  function closeReveal() {
    setRevealNpcId(null)
    window.setTimeout(() => onEventDelay?.(false), 300)
  }

  function handleVenueClick(v: Venue) {
    if (v.kind === 'shop' && v.shopId) {
      setOpenShop(v.shopId)
      return
    }
    const status = venueAvailability(g, v)
    if (!status.available) return
    const parts = [status.price > 0 ? `-¥${status.price}` : '', v.energy > 0 ? `-${v.energy}⚡` : '', v.effectDesc].filter(Boolean)
    setClicked(c => ({ id: v.id, seq: (c?.seq ?? 0) + 1, text: parts.join(' ') }))
    send({ type: 'STROLL_PLACE', placeId: districtId, activityId: v.id })
  }

  const activeSet = openShop ? equipmentSets.find(s => s.shopId === openShop) : undefined
  const shopItems = openShop ? equipment.filter(e => e.shopId === openShop) : []
  const ownedInSet = activeSet ? activeSet.items.filter(id => g.equipment.includes(id)).length : 0
  const nextFam = FAMILIARITY_TIERS.find(t => fam.visits < t.visits)

  return (
    <PanelShell kind="stroll" g={g} title="逛逛" banner={district.scene} close={close}>
      <StrollMap
        g={g}
        selected={districtId}
        onSelect={id => {
          setDistrictId(id)
          setOpenShop(null)
        }}
      />

      <section className="panel-detail stroll-v2-detail">
        {/* T027 §2：逛逛右栏最上方固定“今晚去哪玩”两张大卡（任意城区均可点击） */}
        <section className="tonight-strip" aria-label="今晚去哪玩">
          <div className="tonight-head">
            <h4>今晚去哪玩</h4>
            <small>赢取行动卡 · 每周一重置次数{g.incensePity ? ' · 上香保底对子已激活' : ''}</small>
          </div>
          <div className="tonight-cards">
            <button
              type="button"
              className="tonight-card px-raised is-ktv"
              disabled={g.ktvLeft <= 0 || g.energy < 2 || g.cash < ktvCost(g, 'normal')}
              onClick={() => onOpenKtv?.()}
            >
              <span className="tonight-icon"><PixelIcon name="diceCup" /></span>
              <span className="tonight-copy">
                <strong>商K</strong>
                <span>吹牛骰子 · 5 把</span>
                <small>2⚡ · {yuan(ktvCost(g, 'normal'))} 起 · 本周剩 {g.ktvLeft} 次</small>
              </span>
            </button>
            <button
              type="button"
              className="tonight-card px-raised is-table"
              disabled={g.tableLeft <= 0 || g.energy < 2 || g.cash < tableCost(g)}
              onClick={() => { close(); send({ type: 'START_MINIGAME', kind: 'table' }) }}
            >
              <span className="tonight-icon"><PixelIcon name="cardTable" /></span>
              <span className="tonight-copy">
                <strong>牌局</strong>
                <span>梦幻扎金花 · 7 人 · 你坐庄</span>
                <small>2⚡ · 入场 {yuan(tableCost(g))} · 本周剩 {g.tableLeft} 次</small>
              </span>
            </button>
          </div>
        </section>

        <header className="stroll-district-head">
          <div className="stroll-head-title">
            <h3>{district.name}</h3>
            <span className="fam-badge" title={FAMILIARITY_TIERS.map(t => `${t.visits}次：${t.label}`).join(' / ')}>
              熟络 {fam.visits}{nextFam ? ` → ${nextFam.visits} ${nextFam.label}` : ' · 已满阶'}
            </span>
          </div>
          <div className="stroll-head-right">
            <span className={`session-pill ${isWeekend ? 'is-weekend' : isNight ? 'is-night' : 'is-day'}`}>
              {isWeekend ? '周末限定 · 全场所开放' : isNight ? '夜盘 · 夜场营业中' : '日盘 · 夜场未开'}
            </span>
            {isWeekend && (
              <button
                type="button"
                className="px-raised entry-cta start-week-inline"
                onClick={() => { send({ type: 'startNextWeek' }); close() }}
              >
                开始新的一周
              </button>
            )}
          </div>
        </header>

        {wkSpecial && (
          <div className="weekend-special-bar" role="note">
            <strong>★ {wkSpecial.title}</strong>
            <span>{wkSpecial.desc}</span>
          </div>
        )}

        {familiarBanner && (
          <div className="familiar-banner" role="status">
            {familiarBanner}
          </div>
        )}

        {openShop && activeSet ? (
          <div className="stroll-shop">
            <div className="stroll-shop-head">
              <button type="button" className="px-raised" onClick={() => setOpenShop(null)}>← 返回场所</button>
              <div className="set-progress">
                <strong>{activeSet.name} {ownedInSet}/3</strong>
                <small>{activeSet.desc}</small>
              </div>
            </div>
            <div className="activity-rows">
              {shopItems.map(item => {
                const owned = g.equipment.includes(item.id)
                const discount = g.cityBuffs.gearDiscount ?? 1
                const cost = Math.round(purchasePrice(g, item.price, districtId) * discount)
                const disabled = owned || g.cash < cost || g.energy < 1
                return (
                  <ListRow
                    key={item.id}
                    icon={<ShopGearIcon item={item} />}
                    title={item.name}
                    subtitle={statsText(item.bonus) + ' · 永久' + (discount < 1 ? ' · 85折凭证' : '')}
                    info={owned ? '✓ 已持有' : `¥${cost.toLocaleString('zh-CN')} · 1⚡`}
                    disabled={disabled}
                    feedback={`-¥${cost} · -1⚡`}
                    onClick={() => send({ type: 'STROLL_PLACE', placeId: districtId, activityId: item.id })}
                  />
                )
              })}
            </div>
          </div>
        ) : (
          <div className="venue-cards" role="list" aria-label="城区场所">
            {districtVenues.map(v => {
              const status = venueAvailability(g, v)
              const isShop = v.kind === 'shop'
              const isEnergyLack = status.reason === '精力不足'
              const isFirst = !isShop && !(g.visitedVenues ?? []).includes(v.id)
              const shopSet = v.shopId ? equipmentSets.find(s => s.shopId === v.shopId) : undefined
              const shopOwned = shopSet ? shopSet.items.filter(id => g.equipment.includes(id)).length : 0
              const tip = `${v.name} · ${v.effectDesc} · 偶遇 ${status.encounterPct}%${isFirst ? ' · 首次到访必遇城市事件' : ''}`
              return (
                <div key={v.id} className={`venue-card-wrap${!status.available && !isShop ? ' is-locked' : ''}`} role="listitem">
                  <button
                    type="button"
                    className={`venue-card px-raised kind-card-${v.kind}`}
                    disabled={!isShop && !status.available}
                    title={tip}
                    onClick={() => handleVenueClick(v)}
                  >
                    <div className="venue-card-top">
                      <PixelIcon name={v.id as PixelIconName} />
                      <span className={`venue-kind kind-${v.kind}`}>{venueKindLabels[v.kind]}</span>
                      {isFirst && <span className="venue-first-tag">首访事件</span>}
                    </div>
                    <strong className="venue-name">{v.name}</strong>
                    <div className="venue-keyline">
                      {isShop ? (
                        <span>{shopSet?.name} {shopOwned}/3</span>
                      ) : !status.available ? (
                        <span className={isEnergyLack ? 'up' : 'venue-reason'}>{status.reason}</span>
                      ) : (
                        <span>
                          {status.price > 0 ? `¥${status.price.toLocaleString('zh-CN')}` : '免费'} · {v.energy}⚡ · 偶遇{status.encounterPct}%
                        </span>
                      )}
                    </div>
                    {clicked?.id === v.id && <FloatText key={clicked.seq}>{clicked.text}</FloatText>}
                  </button>
                  {!isShop && v.shopId && shopSet && (
                    <button
                      type="button"
                      className="px-raised venue-subshop-btn"
                      onClick={() => setOpenShop(v.shopId!)}
                    >
                      内购装备 · {shopSet.name} {shopOwned}/3
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <section className="district-residents" aria-label="此区人物">
          <header className="residents-head">
            <h4>此区人物</h4>
            <small>
              已结识 {residents.filter(n => g.contacts[n.id]).length}/{residents.length} · 悬停剪影查看圈子与门槛
            </small>
          </header>
          <div className="residents-grid">
            {residents.map(n => {
              const unlocked = Boolean(g.contacts[n.id])
              const canMeet = eligible(g, n)
              const isSighted = sightedIds.has(n.id)
              const beatNames = beatOf(n.id).map(id => assetById[id]?.name).filter(Boolean).slice(0, 4).join('、')
              const reqs = n.unlockReq.map(r => requirementText(g, n, r)).join(' 或 ')
              if (unlocked) {
                return (
                  <button
                    key={n.id}
                    type="button"
                    className={`resident-chip px-raised tier-chip-${n.tier}`}
                    title={`${n.name}（${n.role}）· 圈子：${beatNames} · 点击前往约见`}
                    onClick={() => openNpc?.(n.id)}
                  >
                    <span className="resident-face"><img src={n.portrait} alt={n.name} style={faceBoxImgStyle(n.faceBox)} /></span>
                    <span>
                      <b>{n.name}</b>
                      <small>Lv.{g.contacts[n.id]}</small>
                    </span>
                  </button>
                )
              }
              return (
                <div
                  key={n.id}
                  className={`resident-silhouette tier-sil-${n.tier}${canMeet ? ' is-eligible' : ' is-locked'}${isSighted ? ' is-sighted' : ''}`}
                  title={`${rankNames[n.tier]}卡 · 圈子：${beatNames} · 解锁：${reqs}${isSighted ? ' · 本周末出没中' : ''}`}
                  aria-label={`未结识${rankNames[n.tier]}卡人物剪影`}
                >
                  <span className="sil-frame">
                    <img src={n.portrait} alt="" className="sil-portrait" style={faceBoxImgStyle(n.faceBox)} />
                  </span>
                  <span className="sil-meta">
                    <b>{rankNames[n.tier]}卡{isSighted ? ' ★' : canMeet ? '' : ' 🔒'}</b>
                    <small>{isSighted ? '今日出没' : canMeet ? '可偶遇' : '未达门槛'}</small>
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      </section>

      {revealNpcId && (
        <RevealNpcDialog
          npcId={revealNpcId}
          onClose={closeReveal}
          onMeet={openNpc ? id => { closeReveal(); openNpc(id) } : undefined}
        />
      )}
    </PanelShell>
  )
}
