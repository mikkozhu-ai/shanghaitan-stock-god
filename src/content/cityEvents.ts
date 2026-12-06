import type { DistrictId } from './places'

export interface CityEventChoice {
  id: string
  label: string
  costText?: string
  energyCost?: number
  cashCost?: number
}

export interface CityEventDef {
  id: string
  districtId: DistrictId
  title: string
  desc: string
  choices: readonly CityEventChoice[]
}

/** §4.5 首批 18 个城市事件（6 城区 × 3 个，纯数据） */
export const cityEvents: readonly CityEventDef[] = [
  // 外滩
  {
    id: 'bund_wallet',
    districtId: 'bund',
    title: '江边捡到一个鼓鼓的钱包',
    desc: '外滩石阶旁落着一只压纹鳄鱼皮钱夹，里面除了现金还有一张鎏金名片。',
    choices: [
      { id: 'police', label: '交给巡警', costText: '免费' },
      { id: 'contact', label: '按名片联系失主', costText: '免费' },
    ],
  },
  {
    id: 'bund_note',
    districtId: 'bund',
    title: '老茶客塞来一张写着代码的纸条',
    desc: '邻桌老茶客临走前把一张折好的便签压在你茶杯下，只写着一串证券代码。',
    choices: [
      { id: 'take', label: '收下纸条', costText: '免费' },
      { id: 'decline', label: '婉拒不收', costText: '免费' },
    ],
  },
  {
    id: 'bund_singer',
    districtId: 'bund',
    title: '爵士吧的歌手认出了你',
    desc: '中场休息时，驻唱女歌手端着杯子走到吧台边，笑着向你打招呼。',
    choices: [
      { id: 'drink', label: '请她喝一杯', costText: '¥800', cashCost: 800 },
      { id: 'leave', label: '点头离开', costText: '免费' },
    ],
  },

  // 陆家嘴
  {
    id: 'ljz_badge',
    districtId: 'lujiazui',
    title: '天桥上捡到一张券商工牌',
    desc: '陆家嘴环形天桥扶手边挂着一张某头部券商的门禁卡，楼下正好有一场闭门路演。',
    choices: [
      { id: 'return', label: '交还前台', costText: '免费' },
      { id: 'sneak', label: '冒用混进内场路演', costText: '免费' },
    ],
  },
  {
    id: 'ljz_ma',
    districtId: 'lujiazui',
    title: '咖啡厅邻座大声谈论一笔并购',
    desc: '两位刚下飞机的投行顾问压低声音又忍不住激动，正反复提到一家上市公司的估值方案。',
    choices: [
      { id: 'eavesdrop', label: '装作看手机偷听', costText: '免费' },
      { id: 'headphones', label: '戴上耳机看财报', costText: '免费' },
    ],
  },
  {
    id: 'ljz_headhunter',
    districtId: 'lujiazui',
    title: '金融猎头递来名片',
    desc: '电梯口遇到资深金融猎头，说有家同业机构正在高薪挖人，约你立刻面谈。',
    choices: [
      { id: 'interview', label: '接受面试', costText: '精力 2', energyCost: 2 },
      { id: 'decline', label: '礼貌拒绝', costText: '免费' },
    ],
  },

  // 静安寺
  {
    id: 'ja_queue',
    districtId: 'jingan',
    title: '商场限量款排起长队',
    desc: '静安寺商圈正发售一批限量配饰，门口排着长队，旁边也有黄牛在低声揽客。',
    choices: [
      { id: 'queue', label: '自己排队', costText: '精力 1', energyCost: 1 },
      { id: 'scalper', label: '找黄牛直接买', costText: '¥3,000', cashCost: 3000 },
    ],
  },
  {
    id: 'ja_lot',
    districtId: 'jingan',
    title: '静安寺求到一支签',
    desc: '殿前签筒叮当作响，落出一支竹签，解签师傅正等着帮你拆解签文。',
    choices: [
      { id: 'read', label: '听师傅解签', costText: '免费' },
      { id: 'skip', label: '合十离去', costText: '免费' },
    ],
  },
  {
    id: 'ja_press',
    districtId: 'jingan',
    title: '财经记者想采访你',
    desc: '路边遇到一家财经周刊记者做街头快访，想请你谈谈最近最看好的重仓标的。',
    choices: [
      { id: 'accept', label: '接受采访', costText: '免费' },
      { id: 'decline', label: '摆手拒绝', costText: '免费' },
    ],
  },

  // 梧桐区
  {
    id: 'wt_rent',
    districtId: 'wutong',
    title: '二房东方姨提着扳手要涨房租',
    desc: '弄堂口撞见二房东方姨，一边念叨最近行情涨了要调房租，一边抱怨水龙头漏水。',
    choices: [
      { id: 'fix', label: '帮她修水管', costText: '精力 1', energyCost: 1 },
      { id: 'argue', label: '和她讲道理', costText: '免费' },
    ],
  },
  {
    id: 'wt_painting',
    districtId: 'wutong',
    title: '古玩摊上一幅“民国油画”',
    desc: '梧桐树影下的地摊角落摆着一幅积灰油画，落款与外滩源某幅名作颇为相似。',
    choices: [
      { id: 'buy', label: '花钱买下', costText: '¥1,500', cashCost: 1500 },
      { id: 'walk', label: '走开不碰', costText: '精力 1', energyCost: 1 },
    ],
  },
  {
    id: 'wt_chess',
    districtId: 'wutong',
    title: '老洋房门口的老先生请你下棋',
    desc: '铁艺院门半掩，一位气度沉稳的老先生正摆着残局，抬头邀你坐下对弈一盘。',
    choices: [
      { id: 'play', label: '坐下对弈一盘', costText: '精力 1', energyCost: 1 },
      { id: 'decline', label: '欠身告辞', costText: '免费' },
    ],
  },

  // 张江
  {
    id: 'zj_canteen',
    districtId: 'zhangjiang',
    title: '园区食堂工程师吐槽良率',
    desc: '端着餐盘坐下，对面两位芯片封装工程师正低声聊起最新一批产线的良率波动。',
    choices: [
      { id: 'treat', label: '请他加份菜细聊', costText: '¥60', cashCost: 60 },
      { id: 'eat', label: '低头安心吃饭', costText: '免费' },
    ],
  },
  {
    id: 'zj_angel',
    districtId: 'zhangjiang',
    title: '创业团队找你做天使投资',
    desc: '两位刚离职的算法工程师拿着 BP 拦住你，缺一笔 5 万元种子过桥款。',
    choices: [
      { id: 'invest', label: '投 ¥5 万当天使', costText: '¥50,000', cashCost: 50000 },
      { id: 'decline', label: '婉拒离开', costText: '免费' },
    ],
  },
  {
    id: 'zj_subway',
    districtId: 'zhangjiang',
    title: '地铁末班车刚刚开走',
    desc: '从园区大楼出来，高架站台的末班车灯影刚好消失在夜色里。',
    choices: [
      { id: 'taxi', label: '打车回市区', costText: '¥120', cashCost: 120 },
      { id: 'walk', label: '步行一段消食', costText: '精力 1', energyCost: 1 },
    ],
  },

  // 前滩
  {
    id: 'qt_tennis',
    districtId: 'qiantan',
    title: '网球球友竟是大宗交易员',
    desc: '隔壁场地缺人凑双打，发球刚猛的那位恰好在顶级大宗交易台做商品对冲。',
    choices: [
      { id: 'match', label: '打满三盘', costText: '精力 1', energyCost: 1 },
      { id: 'leave', label: '热身完早点离开', costText: '免费' },
    ],
  },
  {
    id: 'qt_run',
    districtId: 'qiantan',
    title: '滨江跑团夜训',
    desc: '沿江跑道上迎面跑来一支节奏整齐的金融从业者跑团，领队朝你挥手招呼跟跑。',
    choices: [
      { id: 'join', label: '加入跑团', costText: '免费' },
      { id: 'solo', label: '按自己节奏独跑', costText: '免费' },
    ],
  },
  {
    id: 'qt_museum',
    districtId: 'qiantan',
    title: '美术馆闭馆前最后一位观众',
    desc: '江畔展厅灯光将熄，策展人正准备收尾，询问你是否要听完最后十分钟导览。',
    choices: [
      { id: 'stay', label: '留下看完', costText: '精力 1', energyCost: 1 },
      { id: 'leave', label: '致谢离开', costText: '免费' },
    ],
  },
] as const

export const cityEventById = Object.fromEntries(cityEvents.map(e => [e.id, e])) as Record<string, CityEventDef>
