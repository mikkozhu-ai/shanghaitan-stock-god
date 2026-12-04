import type { DistrictId, Venue } from './places'

export type WeekendSpecialEffect =
  | 'shopDiscount30'
  | 'encounter2x'
  | 'artCircleAccess'
  | 'freeCollectibleRumor'
  | 'extraXp50'
  | 'discount15AndArt'

export interface WeekendSpecial {
  id: string
  districtId: DistrictId
  title: string
  badge: string
  desc: string
  effect: WeekendSpecialEffect
}

export const weekendSpecialPool: readonly WeekendSpecial[] = [
  // 外滩
  { id: 'wk_bund_auction', districtId: 'bund', title: '外滩拍卖预展', badge: '免费传闻', desc: '逛外滩任一场所即免费得一条藏品传闻', effect: 'freeCollectibleRumor' },
  { id: 'wk_bund_salon', districtId: 'bund', title: '外滩私行沙龙', badge: '偶遇×2', desc: '外滩人物偶遇概率翻倍', effect: 'encounter2x' },
  // 陆家嘴
  { id: 'wk_ljz_forum', districtId: 'lujiazui', title: '陆家嘴周末峰会', badge: '偶遇×2', desc: '陆家嘴投行与券商人物偶遇率翻倍', effect: 'encounter2x' },
  { id: 'wk_ljz_bootcamp', districtId: 'lujiazui', title: '投研闭门特训', badge: '经验+50%', desc: '陆家嘴所有场所属性经验 +50%', effect: 'extraXp50' },
  // 静安寺
  { id: 'wk_ja_sale', districtId: 'jingan', title: '静安寺商场限时 7 折', badge: '限时7折', desc: '静安寺装备与场所消费统一 7 折', effect: 'shopDiscount30' },
  { id: 'wk_ja_media', districtId: 'jingan', title: '静安传媒酒会', badge: '偶遇×2', desc: '静安寺偶遇概率翻倍', effect: 'encounter2x' },
  // 梧桐区
  { id: 'wk_wt_market', districtId: 'wutong', title: '梧桐洋房跳蚤市集', badge: '85折+淘货', desc: '消费 85 折且古玩淘货必得传闻或折扣', effect: 'discount15AndArt' },
  { id: 'wk_wt_tea', districtId: 'wutong', title: '老洋房藏家茶会', badge: '免费传闻', desc: '到访即赠一条房产/藏品圈风声', effect: 'freeCollectibleRumor' },
  // 张江
  { id: 'wk_zj_launch', districtId: 'zhangjiang', title: '张江硬科技发布会', badge: '偶遇×2', desc: '张江芯片医药圈人物偶遇率 ×2', effect: 'encounter2x' },
  { id: 'wk_zj_lab', districtId: 'zhangjiang', title: '极客硬件折扣日', badge: '限时7折', desc: '张江极客装备与培训消费 7 折', effect: 'shopDiscount30' },
  // 前滩
  { id: 'wk_qt_art', districtId: 'qiantan', title: '前滩艺博会', badge: '画作圈开放', desc: '可跨区结识画作与收藏圈人物，偶遇率提升', effect: 'artCircleAccess' },
  { id: 'wk_qt_macro', districtId: 'qiantan', title: '前滩宏观早餐会', badge: '经验+50%', desc: '前滩全部活动属性经验 +50%', effect: 'extraXp50' },
] as const

export const weekendSpecialById = Object.fromEntries(weekendSpecialPool.map(s => [s.id, s])) as Record<string, WeekendSpecial>

export const weekendWeatherLabels = [
  '微风晴夜', '江畔薄雾', '黄浦灯火', '梧桐晚风', '陆家嘴晴空', '梅雨初歇',
] as const

/** 城区熟络度 5 次解锁的隐藏场所（每区 1 个） */
export const hiddenDistrictVenues: readonly Venue[] = [
  { id: 'shiliupuNight', districtId: 'bund', kind: 'night', name: '十六铺码头夜市', price: 320, energy: 1, xp: { background: 14, charm: 10 }, recover: 0, encounterMul: 1.7, effectDesc: '背景 +14 · 魅力 +10（隐藏）', stylePlace: 'tea' },
  { id: 'ifcSkyLounge', districtId: 'lujiazui', kind: 'social', name: '国金天台酒廊', price: 980, energy: 1, xp: { ability: 12, wealth: 10 }, recover: 0, encounterMul: 1.8, effectDesc: '能力 +12 · 财力 +10（隐藏）', stylePlace: 'cafe' },
  { id: 'jiuguangTea', districtId: 'jingan', kind: 'rest', name: '久光会员茶室', price: 260, energy: 0, xp: { charm: 8 }, recover: 2, encounterMul: 0.9, limit: 'day', effectDesc: '精力 +2 · 魅力 +8（隐藏）', stylePlace: 'mall' },
  { id: 'juluGallery', districtId: 'wutong', kind: 'social', name: '巨鹿路私房画廊', price: 680, energy: 1, xp: { background: 12, ability: 10 }, recover: 0, encounterMul: 1.7, special: 'artDiscountRoll', effectDesc: '背景 +12 · 易得淘货券（隐藏）', stylePlace: 'gallery' },
  { id: 'chipNightTalk', districtId: 'zhangjiang', kind: 'train', name: '芯片实验室夜话', price: 420, energy: 1, xp: { ability: 24 }, recover: 0, encounterMul: 1.5, effectDesc: '能力 +24（隐藏）', stylePlace: 'school' },
  { id: 'riverYacht', districtId: 'qiantan', kind: 'social', name: '滨江游艇会', price: 1600, energy: 1, xp: { wealth: 14, vitality: 10 }, recover: 0, encounterMul: 1.8, effectDesc: '财力 +14 · 体力 +10（隐藏）', stylePlace: 'gym' },
] as const

export const hiddenVenueByDistrict = Object.fromEntries(
  hiddenDistrictVenues.map(v => [v.districtId, v]),
) as Record<DistrictId, Venue>

export const FAMILIARITY_TIERS = [
  { visits: 5, label: '解锁隐藏场所' },
  { visits: 15, label: '本区消费 −10%' },
  { visits: 30, label: '本区人物结识门槛 −15%' },
] as const
