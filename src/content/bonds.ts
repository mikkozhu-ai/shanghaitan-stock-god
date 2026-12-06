import { blue } from './bondStories/blue'
import { purple } from './bondStories/purple'
import { senior } from './bondStories/senior'
import { growth, reputationFromXp } from './growth'
import type { Stat } from './places'

export interface BondChoice {
  id: string
  label: string
  cashDelta?: number
  stat?: Stat
  statXp?: number
  reputation?: number
  favor?: number
  flag?: string
  note: string
}

export interface BondStory {
  npcId: string
  level: 2 | 3 | 4 | 5
  title: string
  body: string
  choices: readonly [BondChoice, BondChoice]
}

/** 换算后的来信选项由实际奖励生成括号中的说明。 */
function rewardChoice(choice: BondChoice): BondChoice {
  const effects: string[] = []
  if (choice.cashDelta) effects.push('现金 ¥' + choice.cashDelta.toLocaleString('zh-CN'))
  if (choice.reputation) effects.push('声望 +' + choice.reputation)
  if (choice.stat && choice.statXp) {
    const names = { ability: '能力', charm: '魅力', vitality: '体力', wealth: '财力', background: '背景' }
    effects.push(names[choice.stat] + '经验 +' + choice.statXp)
  }
  if (choice.favor) effects.push('人情 +' + choice.favor)
  return { ...choice, label: choice.label + '（' + effects.join('，') + '）' }
}

function b(
  npcId: string,
  level: 2 | 3 | 4 | 5,
  title: string,
  body: string,
  c1: BondChoice,
  c2: BondChoice,
): BondStory {
  return { npcId, level, title, body, choices: [c1, c2] }
}

/** T026 §4.3 首批 18 位人物（12 普卡 + 6 蓝卡）× Lv.2~5 羁绊剧情（共 72 段） */
export const bondStories: readonly BondStory[] = [
  ...blue, ...purple, ...senior,
  // n01 小周（营业部客户经理）
  b('n01', 2, '小周的开户礼', '营业部刚拿到一批内部投教册子，我给你留了一本，顺便想听听你对今年成交量的看法。',
    { id: 'study', label: '认真研读（能力 +8）', stat: 'ability', statXp: 8, note: '盘面复盘思路清晰了不少。' },
    { id: 'treat', label: '请他喝咖啡（−¥300，人情 +1）', cashDelta: -300, favor: 1, note: '小周记住你的情分了。' }),
  b('n01', 3, '营业部大客户席位', '营业部准备把二楼静室留给高频大户，经理问我推不推荐你。',
    { id: 'join', label: '签字入驻（声望 +4）', reputation: 4, note: '你在陆家嘴营业部有了固定位子。' },
    rewardChoice({ id: 'low', label: '低调行事', reputation: reputationFromXp(growth.formerXp.bonds.n01.low), note: '低调反而引来老交易员的注意。' })),
  b('n01', 4, '券商通道费谈判', '小周悄悄提醒，今年业绩达标可以帮你向总部再压一档隐性成本。',
    { id: 'push', label: '联名递交申请（魅力 +10）', stat: 'charm', statXp: 10, note: '你在大厅里话语权更重了。' },
    { id: 'gift', label: '送份伴手礼（−¥2,000，声望 +6）', cashDelta: -2000, reputation: 6, note: '营业部上下对你格外照应。' }),
  b('n01', 5, '营业部的老伙计', '小周升任机构服务部主管，发来庆功邀约：“以后你一个电话，我都第一时间回。”',
    { id: 'toast', label: '赴宴举杯（声望 +8，魅力 +8）', reputation: 8, stat: 'charm', statXp: 8, note: '你们成了陆家嘴的老战友。' },
    { id: 'advice', label: '请教机构仓位习惯（能力 +12）', stat: 'ability', statXp: 12, note: '小周倾囊相授机构下单节奏。' }),

  // n02 老陈（茶楼掌柜）
  b('n02', 2, '老陈的新茶', '明前龙井刚到静安寺老茶楼，老陈留了一壶给你尝鲜。',
    rewardChoice({ id: 'drink', label: '坐下听他聊旧上海商帮', reputation: reputationFromXp(growth.formerXp.bonds.n02.drink), note: '懂了些圈里的老规矩。' }),
    { id: 'buy', label: '买两罐带走（−¥800，魅力 +10）', cashDelta: -800, stat: 'charm', statXp: 10, note: '老陈夸你懂行。' }),
  b('n02', 3, '包间里的酒饮商', '昨晚隔壁包间坐着两家高端酒饮代理，老陈问你要不要顺路递张名片。',
    rewardChoice({ id: 'meet', label: '托老陈引荐', reputation: reputationFromXp(growth.formerXp.bonds.n02.meet), note: '渠道酒价的门道摸清了一半。' }),
    { id: 'listen', label: '只记风声不露面（能力 +10）', stat: 'ability', statXp: 10, note: '记下了季度动销的关键信号。' }),
  b('n02', 4, '茶楼翻修募资', '老陈想把二楼改成私密雅间，手头差一笔周转钱，不好意思张口。',
    { id: 'lend', label: '资助翻修（−¥15,000，声望 +8）', cashDelta: -15000, reputation: 8, flag: 'chen_tea', note: '雅间常年为你留一席。' },
    { id: 'plan', label: '帮他算翻台现金流（能力 +12）', stat: 'ability', statXp: 12, note: '老陈按你的账本省下不少开销。' }),
  b('n02', 5, '静安茶楼的招牌客', '新雅间落成，老陈亲自挂上“常客留座”铜牌：“风浪大的时候来喝口热茶。”',
    rewardChoice({ id: 'accept', label: '收下铜牌', reputation: 6 + reputationFromXp(growth.formerXp.bonds.n02.accept), note: '茶楼成了你的秘密情报站。' }),
    { id: 'share', label: '回赠一笔茶钱（+¥20,000 分红）', cashDelta: 20000, note: '老陈硬塞回来的雅间分成。' }),

  // n03 阿凯（芯片测试工程师）—— 含 T026 §4.3 指定创业剧情
  b('n03', 2, '张江宵夜摊', '阿凯刚从无尘室下夜班，约你在张江路口吃碗阳春面，吐槽良率爬坡的细节。',
    { id: 'ask', label: '细问产线良率口径（能力 +10）', stat: 'ability', statXp: 10, note: '硬科技财报里的暗语一下听懂了。' },
    { id: 'pay', label: '抢着买单（−¥200，人情 +1）', cashDelta: -200, favor: 1, note: '阿凯觉得你够意思。' }),
  b('n03', 3, '阿凯想辞职创业', '阿凯深夜发来长信：“我想辞职去做国产测试夹具，手里还差一点启动钱，你怎么看？”',
    { id: 'invest', label: '掏 ¥2 万支持他创业（−¥20,000，解锁后续入股）', cashDelta: -20000, flag: 'akai_startup', reputation: 4, note: '阿凯红着眼眶写下你的名字。' },
    { id: 'steady', label: '劝他再稳一稳攒资源（能力 +6）', stat: 'ability', statXp: 6, note: '阿凯冷静复盘了行业周期，对你更佩服。' }),
  b('n03', 4, '芯片流片关键夜', '阿凯的团队（或实验室）迎来关键一次流片验证，问你能不能帮着看份上游订单表。',
    { id: 'review', label: '连夜帮他核对交付表（能力 +12）', stat: 'ability', statXp: 12, note: '看穿了产业链真正的瓶颈环节。' },
    { id: 'encourage', label: '送去慰问夜宵（−¥1,500，魅力 +10）', cashDelta: -1500, stat: 'charm', statXp: 10, note: '整个测试组都把你当自己人。' }),
  b('n03', 5, '张江初创公司的原始股', '阿凯的测试夹具拿到了大厂认证，发来感谢信：“当年要是没你，我撑不到今天！”',
    rewardChoice({ id: 'equity', label: '低价行权兑现分红', cashDelta: 65000 + growth.formerXp.bonds.n03.equity * growth.cashPerWealthXp, note: '早期眼光换来了丰厚私募回报！' }),
    rewardChoice({ id: 'bond', label: '留作长期产业顾问', reputation: 8 + reputationFromXp(growth.formerXp.bonds.n03.bond), note: '你在张江芯片圈站稳了脚跟。' })),

  // n04 林小满（咖啡店长）
  b('n04', 2, '手冲咖啡的秘密', '林小满在陆家嘴店里试了新豆子，笑说每天早上基金经理排队都在聊消费股。',
    { id: 'chat', label: '坐吧台听客人闲聊（魅力 +8）', stat: 'charm', statXp: 8, note: '记住了不少机构口风。' },
    { id: 'card', label: '办张储值卡（−¥500，体力 +8）', cashDelta: -500, stat: 'vitality', statXp: 8, note: '每天早盘提神不少。' }),
  b('n04', 3, '咖啡店扩张选址', '林小满想在国金旁边开第二家外带档口，拿两份租约请你参谋。',
    { id: 'calc', label: '帮她算坪效与租金比（能力 +10）', stat: 'ability', statXp: 10, note: '避开了一个虚高租金坑。' },
    rewardChoice({ id: 'intro', label: '替她牵线熟人房东', reputation: reputationFromXp(growth.formerXp.bonds.n04.intro), note: '小满顺利签下好铺位。' })),
  b('n04', 4, '消费品联名活动', '品牌方找小满做联名快闪，她把一线动销数据先分享给了你。',
    { id: 'analyze', label: '拆解复购与客单价（能力 +12）', stat: 'ability', statXp: 12, note: '消费赛道的草根调研功力大涨。' },
    { id: 'support', label: '包场请朋友捧场（−¥3,000，魅力 +12）', cashDelta: -3000, stat: 'charm', statXp: 12, note: '你在陆家嘴人缘大涨。' }),
  b('n04', 5, '陆家嘴的常驻座位', '二店开业爆满，林小满把靠窗小桌永久留给你：“以后盯盘累了就来歇脚。”',
    { id: 'rest', label: '常驻小憩（体力 +12，魅力 +8）', stat: 'vitality', statXp: 12, reputation: 6, note: '身心松弛，状态极佳。' },
    { id: 'dividend', label: '收下开业分红礼（+¥18,000）', cashDelta: 18000, note: '小满坚持把咨询费折成红利给你。' }),

  // n05 孙哥（夜班专车司机）
  b('n05', 2, '深夜外滩客流', '孙哥跑完夜班顺路送你，念叨最近商圈打车单量明显变了。',
    rewardChoice({ id: 'note', label: '记下商圈冷暖', reputation: reputationFromXp(growth.formerXp.bonds.n05.note), note: '接地气的消费晴雨表。' }),
    { id: 'tip', label: '多给点夜宵钱（−¥200，人情 +1）', cashDelta: -200, favor: 1, note: '孙哥拍胸脯说随叫随到。' }),
  b('n05', 3, '换新能源车还是留油车', '孙哥纠结要不要换电车跑专车，想听听你对油价和电池的判断。',
    { id: 'ev', label: '帮他算充电与折旧账（能力 +10）', stat: 'ability', statXp: 10, note: '顺带理清了能源产业链逻辑。' },
    { id: 'cash', label: '借他一笔置换押金（−¥5,000，声望 +5）', cashDelta: -5000, reputation: 5, note: '孙哥逢人就夸你讲义气。' }),
  b('n05', 4, '后座听来的只言片语', '孙哥拉了几位半夜加班出来的零售高管，把听见的关键词转述给你。',
    { id: 'dig', label: '交叉核对门店排班（能力 +12）', stat: 'ability', statXp: 12, note: '学会了从草根信息里去伪存真。' },
    { id: 'thank', label: '送他一套护腰靠垫（−¥800，体力 +10）', cashDelta: -800, stat: 'vitality', statXp: 10, note: '孙哥更乐意替你跑腿打听。' }),
  b('n05', 5, '申城夜路活地图', '孙哥带起一支高端接送车队，给你留了专属热号：“外滩到机场，随时有车。”',
    { id: 'vip', label: '收下车队专线（体力 +12，声望 +6）', stat: 'vitality', statXp: 12, reputation: 6, note: '奔波全城轻松许多。' },
    { id: 'repay', label: '收回押金与分红（+¥12,000）', cashDelta: 12000, note: '孙哥连本带利把人情还清。' }),

  // n06 王会计（审计项目经理）
  b('n06', 2, '财报附注里的猫腻', '王会计熬夜翻完几份年报，圈出应收账款异常的几页给你看。',
    { id: 'learn', label: '学拆合并报表（能力 +10）', stat: 'ability', statXp: 10, note: '排雷本事上了个台阶。' },
    { id: 'dinner', label: '请他吃顿本帮菜（−¥400，人情 +1）', cashDelta: -400, favor: 1, note: '王会计难得放松一晚。' }),
  b('n06', 3, '底稿风波', '一家发债企业想让审计放松口径，王会计问你值不值得顶住压力。',
    { id: 'stand', label: '支持他守住底线（声望 +6）', reputation: 6, note: '后来那家公司果然暴雷，他庆幸听了你的。' },
    rewardChoice({ id: 'method', label: '教他留痕自保', reputation: reputationFromXp(growth.formerXp.bonds.n06.method), note: '王会计学会了职场周旋。' })),
  b('n06', 4, '家庭资产体检', '王会计主动帮你梳理了一遍个人现金流和税务优化空间。',
    rewardChoice({ id: 'opt', label: '按表压缩隐性支出', cashDelta: 8000 + growth.formerXp.bonds.n06.opt * growth.cashPerWealthXp, note: '省出一笔实打实的现金。' }),
    { id: 'deep', label: '请教信用债久期模型（能力 +12）', stat: 'ability', statXp: 12, note: '固收定价功底大增。' }),
  b('n06', 5, '四大合伙人预备役', '王会计升任总监，发来私信：“只要报表有坑，我第一眼就给你标出来。”',
    { id: 'accept', label: '建立长期复核机制（能力 +14，声望 +6）', stat: 'ability', statXp: 14, reputation: 6, note: '身边多了一双最稳的排雷眼。' },
    { id: 'wealth', label: '合办财税沙龙（+¥22,000）', cashDelta: 22000, note: '收了一笔高净值顾问费。' }),

  // n07 阿杰（老西门卡店老板）
  b('n07', 2, '老西门拆盒夜', '阿杰进了几盒老版评级卡，喊你去老西门看他拆盒验品相。',
    { id: 'check', label: '学看居中与边角（能力 +8）', stat: 'ability', statXp: 8, note: '对藏品溢价有了直观感觉。' },
    { id: 'chip', label: '凑份子拆一盒（−¥1,200，魅力 +10）', cashDelta: -1200, stat: 'charm', statXp: 10, note: '店里熟客都认识你了。' }),
  b('n07', 3, '急售孤品风波', '有藏家急着用钱，想把一批高分卡低价转给阿杰，但阿杰周转资金紧张。',
    rewardChoice({ id: 'fund', label: '垫付定金分成', cashDelta: -10000 + growth.formerXp.bonds.n07.fund * growth.cashPerWealthXp, note: '你们成了老西门最稳的搭档。' }),
    { id: 'refer', label: '帮他介绍靠谱买家（魅力 +10，声望 +4）', stat: 'charm', statXp: 10, reputation: 4, note: '两边都承你的情。' }),
  b('n07', 4, '海外评级通道', '阿杰打通了直邮送评渠道，邀请你一起研究海外成交价差。',
    { id: 'arb', label: '套利分账（+¥16,000）', cashDelta: 16000, note: '跨市场藏品价差稳稳到手。' },
    rewardChoice({ id: 'circle', label: '结识更多藏家', reputation: reputationFromXp(growth.formerXp.bonds.n07.circle), note: '打进了魔都高端卡牌圈。' })),
  b('n07', 5, '魔都卡圈金字招牌', '阿杰的新展厅开进静安寺，给你留了展柜：“以后好货先过你的眼。”',
    { id: 'show', label: '挂名首席顾问（声望 +8，魅力 +10）', reputation: 8, stat: 'charm', statXp: 10, note: '圈内新货消息永远领先一步。' },
    { id: 'payout', label: '结算老店分红（+¥28,000）', cashDelta: 28000, note: '一笔漂亮的另类投资回报。' }),

  // n08 方姨（老洋房二房东）
  b('n08', 2, '弄堂里的家常菜', '方姨顺手给你端来一碗腌笃鲜，顺便打听今年房贷利率会不会松。',
    rewardChoice({ id: 'chat', label: '陪她聊弄堂行情', reputation: reputationFromXp(growth.formerXp.bonds.n08.chat), note: '摸清了梧桐区真实租金底线。' }),
    { id: 'gift', label: '回送一盒点心（−¥300，人情 +1）', cashDelta: -300, favor: 1, note: '方姨笑得合不拢嘴。' }),
  b('n08', 3, '老洋房腾退消息', '方姨听说隔壁两套带院子的老房要挂牌，先悄悄给你透了底价。',
    { id: 'inspect', label: '陪她实地估价（能力 +10）', stat: 'ability', statXp: 10, note: '学会了看地段与产权瑕疵。' },
    { id: 'help', label: '帮她审阅租约条款（魅力 +10）', stat: 'charm', statXp: 10, note: '方姨对你格外信任。' }),
  b('n08', 4, '租客欠租纠纷', '方姨遇到难缠的商铺租客，请你想想体面又稳妥的办法。',
    { id: 'mediate', label: '出面调解化解（魅力 +12，声望 +5）', stat: 'charm', statXp: 12, reputation: 5, note: '邻里都说你会办事。' },
    rewardChoice({ id: 'legal', label: '找律师朋友函告', reputation: reputationFromXp(growth.formerXp.bonds.n08.legal), note: '三天内顺利收回欠款。' })),
  b('n08', 5, '梧桐区自家人', '方姨把压箱底的老照片和片区业主通讯录都给你看：“以后有好房源，第一个叫你。”',
    rewardChoice({ id: 'family', label: '常来走动', reputation: 8 + reputationFromXp(growth.formerXp.bonds.n08.family), note: '你在梧桐区扎下了深根。' }),
    { id: 'rebate', label: '收下老洋房茶水礼（+¥15,000）', cashDelta: 15000, note: '方姨执意塞给你的中介谢礼。' }),

  // n09 小梁（银行个贷专员）
  b('n09', 2, '利率窗口小抄', '小梁发来一张最新 LPR 与存款利率对比表，提醒你留心债市节奏。',
    { id: 'read', label: '研读利率曲线（能力 +8）', stat: 'ability', statXp: 8, note: '国债和按揭的关系更清楚了。' },
    { id: 'coffee', label: '回请下午茶（−¥300，人情 +1）', cashDelta: -300, favor: 1, note: '小梁以后审批更上心。' }),
  b('n09', 3, '季度揽储冲刺', '季末银行冲存款规模，小梁恳请你把闲置资金过一下他手里的存单。',
    rewardChoice({ id: 'help', label: '帮他完成任务', reputation: 5, cashDelta: growth.formerXp.bonds.n09.help * growth.cashPerWealthXp, note: '支行行长记住了你的名字。' }),
    { id: 'decline', label: '委婉拒绝但介绍客户（魅力 +10）', stat: 'charm', statXp: 10, note: '小梁同样非常感激。' }),
  b('n09', 4, '大额授信预审', '小梁通知你已进入支行白名单，融资渠道比普通散户宽得多。',
    rewardChoice({ id: 'upgrade', label: '完善高净值档案', cashDelta: growth.formerXp.bonds.n09.upgrade * growth.cashPerWealthXp, note: '你的信用背书更厚实了。' }),
    rewardChoice({ id: 'macro', label: '打听总行信贷投放节奏', reputation: reputationFromXp(growth.formerXp.bonds.n09.macro), note: '提前感知到了流动性变化。' })),
  b('n09', 5, '支行 VIP 绿色通道', '小梁升为私人客户部经理，专门为你预留了免排队通道。',
    rewardChoice({ id: 'vip', label: '开启私行对接', reputation: 6, cashDelta: growth.formerXp.bonds.n09.vip * growth.cashPerWealthXp, note: '全上海银行体系畅行无阻。' }),
    { id: 'bonus', label: '领取理财返现券（+¥18,000）', cashDelta: 18000, note: '实打实的资金回馈。' }),

  // n10 老吴（港务货代）
  b('n10', 2, '洋山港夜班调度', '老吴刚盯完一批铜精矿清关，给你发了张码头堆场照片。',
    { id: 'study', label: '核对港口库存周期（能力 +8）', stat: 'ability', statXp: 8, note: '大宗商品的现货脉搏摸到了。' },
    { id: 'meal', label: '请他吃海鲜面（−¥300，体力 +8）', cashDelta: -300, stat: 'vitality', statXp: 8, note: '老吴讲了一堆码头趣闻。' }),
  b('n10', 3, '舱位突然紧俏', '老吴说本周发往欧美的集装箱一柜难求，问你要不要一起留意航运股。',
    { id: 'track', label: '记下运价拐点（能力 +10）', stat: 'ability', statXp: 10, note: '周期股先手信号get。' },
    rewardChoice({ id: 'connect', label: '托他认识船东代表', reputation: reputationFromXp(growth.formerXp.bonds.n10.connect), note: '人脉伸到了国际航运线。' })),
  b('n10', 4, '台风滞港危机', '台风导致一批现货船期延误，老吴通宵协调，顺手给你传了第一手滞港天数。',
    { id: 'care', label: '送去防暑补给（−¥1,000，人情 +1）', cashDelta: -1000, favor: 1, note: '老吴说这辈子认你这个兄弟。' },
    { id: 'trade', label: '研判现货紧缺弹性（能力 +12）', stat: 'ability', statXp: 12, note: '抓住了大宗波动节奏。' }),
  b('n10', 5, '洋山港第一手耳目', '老吴自己开了货代公司，每次订舱异动都第一时间抄送给你。',
    rewardChoice({ id: 'partner', label: '挂名顾问', reputation: 8, cashDelta: growth.formerXp.bonds.n10.partner * growth.cashPerWealthXp, note: '大宗现货视野远超常人。' }),
    { id: 'share', label: '收下货运咨询费（+¥24,000）', cashDelta: 24000, note: '老吴豪爽打来谢礼。' }),

  // n11 苏菲（拍卖行图录实习生）
  b('n11', 2, '图录校对的午后', '苏菲在整理春秋拍图录，发现两幅海派水墨的流传记录特别干净。',
    { id: 'read', label: '细看真迹著录（能力 +8）', stat: 'ability', statXp: 8, note: '艺术品鉴赏眼力见长。' },
    { id: 'tea', label: '请她吃梧桐区甜点（−¥350，魅力 +8）', cashDelta: -350, stat: 'charm', statXp: 8, note: '苏菲更爱和你分享见闻了。' }),
  b('n11', 3, '转正答辩前夜', '苏菲要向首席掌眼做一场市场汇报，紧张得睡不着，请你帮她顺逻辑。',
    { id: 'coach', label: '帮她打磨估值模型（能力 +10，声望 +4）', stat: 'ability', statXp: 10, reputation: 4, note: '苏菲答辩拿到全场最高评价。' },
    { id: 'calm', label: '带她散步放松（魅力 +12）', stat: 'charm', statXp: 12, note: '苏菲心态稳住了。' }),
  b('n11', 4, '预展私下看画', '苏菲偷偷给了你一张 VIP 预展手环，可以提前一天近距离看拍品。',
    rewardChoice({ id: 'go', label: '赴约看画', reputation: reputationFromXp(growth.formerXp.bonds.n11.go), note: '在展厅里混了个脸熟。' }),
    { id: 'study', label: '研究流拍与成交规律（能力 +12）', stat: 'ability', statXp: 12, note: '摸透了拍卖季的价格脉冲。' }),
  b('n11', 5, '正式拍卖师苏菲', '苏菲成了朵云轩最年轻的业务主管，寄来烫金请柬：“大拍头排永远有你的座。”',
    rewardChoice({ id: 'seat', label: '收下头排请柬', reputation: 8 + reputationFromXp(growth.formerXp.bonds.n11.seat), note: '魔都艺术收藏圈正式接纳了你。' }),
    { id: 'gift', label: '获赠图录润笔费（+¥20,000）', cashDelta: 20000, note: '苏菲坚持为你争取的专家稿费。' }),

  // n12 老赵（俱乐部领班）
  b('n12', 2, '牌桌边的规矩', '老赵递来一条热毛巾，小声点拨你观察同桌客人的下注节奏。',
    { id: 'listen', label: '请教读牌心法（魅力 +8）', stat: 'charm', statXp: 8, note: '牌桌气场沉稳了不少。' },
    { id: 'tip', label: '塞个小红包（−¥500，人情 +1）', cashDelta: -500, favor: 1, note: '老赵悄悄帮你留好位置。' }),
  b('n12', 3, '大户闭门饭局', '周五晚外滩俱乐部有场大户私宴，老赵问你敢不敢去露个脸。',
    rewardChoice({ id: 'attend', label: '盛装赴宴', reputation: 5 + reputationFromXp(growth.formerXp.bonds.n12.attend), note: '一晚认识了半桌老钱。' }),
    { id: 'observe', label: '只坐外席听风声（能力 +10）', stat: 'ability', statXp: 10, note: '听出几路游资的动向。' }),
  b('n12', 4, '俱乐部酒水风波', '老赵替客人挡下一场尴尬争执，事后邀你喝一杯压惊。',
    { id: 'backup', label: '替他在老板面前美言（声望 +8）', reputation: 8, note: '老赵对你死心塌地。' },
    { id: 'toast', label: '陪他小酌畅谈（魅力 +12）', stat: 'charm', statXp: 12, note: '收获了外滩夜场的隐秘人情网。' }),
  b('n12', 5, '外滩夜场老熟人', '老赵升任俱乐部经理，把你的名字写进免签黑卡册：“以后来牌桌，全都按熟客价。”',
    { id: 'card', label: '收下熟客黑卡（魅力 +12，声望 +8）', stat: 'charm', statXp: 12, reputation: 8, note: '外滩场子畅通无阻。' },
    { id: 'cash', label: '笑纳贵宾返利（+¥22,000）', cashDelta: 22000, note: '老赵按年度流水平分给你的礼金。' }),

  // b01 宋明哲（固收信用研究员）
  b('b01', 2, '信用利差笔记', '宋明哲把一份信用债违约复盘发给你，字字句句都在讲现金流覆盖倍数。',
    { id: 'study', label: '逐页消化（能力 +12）', stat: 'ability', statXp: 12, note: '看穿高息债陷阱的能力飙升。' },
    rewardChoice({ id: 'discuss', label: '约他探讨地产债', reputation: reputationFromXp(growth.formerXp.bonds.b01.discuss), note: '他对你刮目相看。' })),
  b('b01', 3, '评级下调前夜', '宋明哲察觉某发债主体担保链紧绷，问你市场上资金情绪如何。',
    { id: 'share', label: '互通一线盘面感受（声望 +6）', reputation: 6, note: '你们成了固收圈的互信盟友。' },
    { id: 'deep', label: '深挖偿债日历（能力 +12）', stat: 'ability', statXp: 12, note: '避险敏感度再上一层。' }),
  b('b01', 4, '机构路演邀约', '宋明哲邀你以个人资深投资者身份参加闭门固收圆桌。',
    { id: 'speak', label: '上台发言（声望 +8，魅力 +10）', reputation: 8, stat: 'charm', statXp: 10, note: '陆家嘴固收圈记住了你。' },
    rewardChoice({ id: 'listen', label: '台下收集机构底牌', reputation: reputationFromXp(growth.formerXp.bonds.b01.listen), note: '摸清了大资金的配置方向。' })),
  b('b01', 5, '固收首席的私人备忘', '宋明哲晋升研究主管，把每季未公开发布的信用排雷名单先给你过目。',
    rewardChoice({ id: 'accept', label: '长期互换观点', stat: 'ability', statXp: 15, reputation: 8, note: '从此高息债不再是盲盒。' }),
    { id: 'fee', label: '收取闭门顾问费（+¥35,000）', cashDelta: 35000, note: '机构给你的高规格讲课费。' }),

  // b02 赵明朗（结构化固收产品经理）
  b('b02', 2, 'ABS 分层拆解', '赵明朗在咖啡馆随手画了张优先/劣后结构图，讲清了车贷池的现金流瀑布。',
    { id: 'learn', label: '认真做笔记（能力 +12）', stat: 'ability', statXp: 12, note: '结构化固收再也不抽象。' },
    { id: 'treat', label: '请他喝单品（−¥400，人情 +1）', cashDelta: -400, favor: 1, note: '赵明朗聊兴更浓。' }),
  b('b02', 3, '新产品路演测试', '赵明朗设计了一款高票息结构化产品，想先听听你的风控挑刺。',
    { id: 'critique', label: '指出尾部风险点（能力 +12，声望 +5）', stat: 'ability', statXp: 12, reputation: 5, note: '他按你的意见改掉了隐患。' },
    rewardChoice({ id: 'promote', label: '帮他引荐潜在认购人', cashDelta: growth.formerXp.bonds.b02.promote * growth.cashPerWealthXp, note: '产品首募超额完成。' })),
  b('b02', 4, '存单与利差套利', '赵明朗分享了一套跨境息差与存单对冲的实操表。',
    { id: 'apply', label: '落袋一笔套利红利（+¥28,000）', cashDelta: 28000, note: '稳稳吃下无风险利差。' },
    { id: 'study', label: '吃透结构化定价（能力 +14）', stat: 'ability', statXp: 14, note: '固收交易功力大进。' }),
  b('b02', 5, '陆家嘴结构化老友', '赵明朗执掌资产证券化团队，给你留了优先认购额度。',
    rewardChoice({ id: 'quota', label: '锁定长期额度', reputation: 8, cashDelta: growth.formerXp.bonds.b02.quota * growth.cashPerWealthXp, note: '大额资金有了最稳的避风港。' }),
    { id: 'bonus', label: '收取产品设计顾问费（+¥42,000）', cashDelta: 42000, note: '专业挑刺换来的丰厚报酬。' }),

  // b03 方知行（消费首席分析师）
  b('b03', 2, '商超草根调研', '方知行拉你去逛静安与外滩商超，数货架排面和批价签。',
    { id: 'count', label: '一起抄录批价（能力 +10）', stat: 'ability', statXp: 10, note: '学会了消费股的一手调研法。' },
    { id: 'chat', label: '和店长套近乎（魅力 +12）', stat: 'charm', statXp: 12, note: '顺手问出了真实库存天数。' }),
  b('b03', 3, '新财富拉票季', '方知行正在冲榜年度首席，请你在圈里帮他说句公道话。',
    { id: 'vote', label: '全力替他站台（声望 +6，魅力 +8）', reputation: 6, stat: 'charm', statXp: 8, note: '方知行成功夺魁，对你念念不忘。' },
    { id: 'data', label: '帮他补齐渠道数据（能力 +12）', stat: 'ability', statXp: 12, note: '研报质量一骑绝尘。' }),
  b('b03', 4, '经销商大会密谈', '方知行带你混进春季酒食经销商闭门会，一线订单冷暖尽收眼底。',
    { id: 'note', label: '整理核心动销纪要（能力 +14）', stat: 'ability', statXp: 14, note: '消费蓝筹拐点一目了然。' },
    rewardChoice({ id: 'mingle', label: '结识大区总代', reputation: reputationFromXp(growth.formerXp.bonds.b03.mingle), note: '拿到了多家大商的私人电话。' })),
  b('b03', 5, '消费圈双子星', '方知行获评白金分析师，邀你共进外滩庆功宴。',
    { id: 'feast', label: '举杯共庆（魅力 +14，声望 +10）', stat: 'charm', statXp: 14, reputation: 10, note: '你在沪上消费圈声名鹊起。' },
    { id: 'consult', label: '收下联合调研酬金（+¥38,000）', cashDelta: 38000, note: '机构买单的实战洞察费。' }),

  // b04 吴启航（航运周期研究员）
  b('b04', 2, '波罗的海运价图', '吴启航发来一张干散货与集运指数对比，提醒你周期股看的是拐点不是市盈率。',
    { id: 'study', label: '钻研周期赔率（能力 +12）', stat: 'ability', statXp: 12, note: '周期思维豁然开朗。' },
    { id: 'gym', label: '陪他滨江夜跑（体力 +12）', stat: 'vitality', statXp: 12, note: '边跑边聊，体力眼光双丰收。' }),
  b('b04', 3, '运河堵船预警', '吴启航盯着卫星船位图一整夜，怀疑国际航线即将出现运力错配。',
    { id: 'verify', label: '一起盯盘验算运费弹性（能力 +12）', stat: 'ability', statXp: 12, note: '提前算清了利润爆发倍数。' },
    rewardChoice({ id: 'backup', label: '帮他联系货代核实', reputation: reputationFromXp(growth.formerXp.bonds.b04.backup), note: '一手证据坐实了他的判断。' })),
  b('b04', 4, '船厂订单周期', '吴启航带你去考察造船与能源码头，看懂了未来三年的供给天花板。',
    { id: 'field', label: '走完现场全流程（体力 +12，能力 +10）', stat: 'vitality', statXp: 12, reputation: 5, note: '脚上沾泥才敢下重注。' },
    { id: 'note', label: '整理周期日历（能力 +14）', stat: 'ability', statXp: 14, note: '周期轮动节奏尽在掌握。' }),
  b('b04', 5, '外滩周期猎手', '吴启航受邀赴私募任周期总监，离开前把整套航运高频指标库拷给了你。',
    { id: 'db', label: '收下高频指标库（能力 +15，声望 +8）', stat: 'ability', statXp: 15, reputation: 8, note: '大宗与航运从此洞若观火。' },
    { id: 'gift', label: '收下合著研报稿酬（+¥36,000）', cashDelta: 36000, note: '真金白银的智识回报。' }),

  // b05 高思远（半导体设备分析师）
  b('b05', 2, '光刻机与晶圆厂', '高思远给你科普了先进制程与成熟制程的资本开支差异。',
    { id: 'learn', label: '啃完半导体产业链图（能力 +12）', stat: 'ability', statXp: 12, note: '硬科技估值逻辑完全通透。' },
    rewardChoice({ id: 'ask', label: '追问海外算力芯片交付', reputation: reputationFromXp(growth.formerXp.bonds.b05.ask), note: '高思远夸你问到了命门。' })),
  b('b05', 3, '张江闭门技术会', '高思远手头多出一张芯片大厂闭门交流会的旁听证。',
    { id: 'go', label: '低调旁听记录（能力 +14）', stat: 'ability', statXp: 14, note: '摸清了下季度产能稼动率。' },
    rewardChoice({ id: 'social', label: '会后结交高管', reputation: 5 + reputationFromXp(growth.formerXp.bonds.b05.social), note: '在张江刷出了存在感。' })),
  b('b05', 4, '周期筑底之争', '市场都在喊半导体见顶，高思远却觉得库存周期已经见底，问你敢不敢逆势看多。',
    { id: 'agree', label: '与他共研库存拐点（能力 +14）', stat: 'ability', statXp: 14, note: '敢在无人问津处埋伏的底气更足。' },
    { id: 'hedge', label: '提出多空配对思路（声望 +8）', reputation: 8, note: '高思远把你的思路写进了季报。' }),
  b('b05', 5, '张江硅谷直通线', '高思远成了海内外算力链最有话语权的分析师之一，拉你进了核心产业群。',
    rewardChoice({ id: 'group', label: '入驻核心产业群', stat: 'ability', statXp: 15, reputation: 8, note: '全球算力芯片风向第一时间到手。' }),
    { id: 'pay', label: '收下产业沙龙顾问费（+¥45,000）', cashDelta: 45000, note: '顶级科技研究圈的回报。' }),

  // b06 韩素心（医疗器械研究专家）
  b('b06', 2, '临床数据读法', '韩素心教你如何从三期临床终点和集采降幅里分辨真假创新药。',
    { id: 'study', label: '掌握临床里程碑（能力 +12）', stat: 'ability', statXp: 12, note: '医药股不再靠猜。' },
    { id: 'tea', label: '请她喝养生花茶（−¥400，人情 +1）', cashDelta: -400, favor: 1, note: '韩素心难得卸下防备。' }),
  b('b06', 3, '张江药谷参访', '韩素心带队走访张江创新药企实验室，邀你同行。',
    rewardChoice({ id: 'visit', label: '细看管线进度', stat: 'ability', statXp: 12, reputation: 4, note: '拿到一手研发进度印象。' }),
    { id: 'rest', label: '请教健康管理秘诀（体力 +14）', stat: 'vitality', statXp: 14, note: '盯盘熬夜的恢复力更强。' }),
  b('b06', 4, '集采传闻澄清', '市场突发医保谈判恐慌，韩素心连夜核对了目录，第一时间发你定心丸。',
    { id: 'calm', label: '稳住心态梳理标的（能力 +14）', stat: 'ability', statXp: 14, note: '躲过一次盲目踩踏。' },
    { id: 'thanks', label: '赠她绝版医学史画册（−¥2,500，声望 +8）', cashDelta: -2500, reputation: 8, note: '韩素心珍藏在办公桌上。' }),
  b('b06', 5, '张江药谷智囊团', '韩素心受聘为头部医疗基金首席科学顾问，请你一起把关二级市场节奏。',
    rewardChoice({ id: 'join', label: '加入医药智囊团', reputation: 10 + reputationFromXp(growth.formerXp.bonds.b06.join), note: '医药医疗赛道如虎添翼。' }),
    { id: 'fee', label: '领取医药顾问酬劳（+¥40,000）', cashDelta: 40000, note: '知识变现，稳稳落袋。' }),
] as const

export function findBondStory(npcId: string, level: number): BondStory | undefined {
  return bondStories.find(s => s.npcId === npcId && s.level === level)
}
