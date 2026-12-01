
import type { Catalyst } from '../types/game'

type Choice = { label: string; detail: string; cash?: number; reputation?: number; catalyst?: Catalyst }
type Story = { id: string; place: string; title: string; body: string; choices: readonly [Choice, Choice]; availableFrom: number }

function story(id: string, place: string, title: string, body: string, choice: Choice, pass: Choice, availableFrom = 1): Story {
  return { id, place, title, body, choices: [choice, pass], availableFrom }
}

export const events = [
  story('tower', '陆家嘴 · 环球金融中心', '一整层楼的授信案', '一家外贸商想拿新签租约做授信担保。银行项目组约你去看现金流底稿，名额只剩一个。',
    { label: '出资复核租约', cash: -500, reputation: 2, catalyst: { assetId: 'zhaoshang', pct: .055 }, detail: '项目组拿到了续租数据，零售银行研究席上调了信用预期。' },
    { label: '只看公开披露', detail: '你留下银行的公开授信记录，等下一季财报再做判断。' }),
  story('bund', '黄浦 · 外滩源', '保单上的旧藏', '一批信札将从外滩源的老楼运走，持有人愿意付费，请人核对保单和随附的旧藏目录。',
    { label: '协助清点目录', cash: 320, reputation: 1, catalyst: { assetId: 'painting', pct: .029 }, detail: '你补齐了藏品来源记录，同行开始重新评估这一批海派作品。' },
    { label: '转介给档案修复师', reputation: 1, detail: '修复师接手了这批信札，藏家记下了你的人情。' }),
  story('port', '浦东 · 洋山深水港', '仓单里的铜价', '一位贸易商拿着两份数量相同的铜仓单，交割日期却差了一周。他希望你一起核对库区。',
    { label: '委托实地验仓', cash: -360, reputation: 2, catalyst: { assetId: 'copper', pct: .065 }, detail: '实地数据确认可交割库存偏低，铜合约买盘变厚。' },
    { label: '把疑点交给风控', detail: '风控暂缓授信，你保留了资金和仓单复印件。' }),
  story('freezone', '浦东 · 上海自贸区', '外高桥的第一笔结算', '外高桥服务商准备测试跨境结算流程，缺一位能整理企业账期数据的同行。',
    { label: '协助测试账期模型', cash: 450, reputation: 1, catalyst: { assetId: 'zhaoshang', pct: .037 }, detail: '测试通过，银行研究席重新估算了跨境结算需求。' },
    { label: '旁听结算说明会', reputation: 1, detail: '你拿到了通用流程，准备留作下一笔交易的研究笔记。' }, 16),
  story('lab', '浦东 · 张江科学城', '电芯实验室的夜班', '一批试产电芯刚跑完高温测试。实验室可以开放原始曲线，需要共同分担第三方复测费用。',
    { label: '参加第三方复测', cash: -680, reputation: 2, catalyst: { assetId: 'ningneng', pct: .09 }, detail: '复测结果让订单兑现的预期升温，新能源席位提高了估值。' },
    { label: '等待量产公告', detail: '你把工艺风险留在观察名单上，等量产良率再进场。' }, 21),
  story('clinic', '浦东 · 医疗器械园', '三家医院的试用表', '工程师需要有人归纳三家医院试用同一台设备的反馈，报告会进入年底采购评审。',
    { label: '参加反馈评审', cash: 380, reputation: 2, catalyst: { assetId: 'yixie', pct: .045 }, detail: '维护成本数据得到验证，设备商进入新一轮采购名单。' },
    { label: '留下采购渠道名录', detail: '你记下了三家供应商，保留了等待正式招标的余地。' }),
  story('xujiahui', '徐家汇 · 数码商圈', '发布日前的柜台', '零售商希望找人核对门店预订单，区分付过定金的客户和只留了电话号码的客户。',
    { label: '买一份门店样本', cash: -280, reputation: 1, catalyst: { assetId: 'qingguo', pct: .06 }, detail: '有效预订超出渠道预期，海外研究席提高了销量预测。' },
    { label: '等渠道周报', detail: '你以已出货的数据作为下一次入场的依据。' }),
  story('auction', '静安 · 朵云轩拍卖会', '青花瓶底的旧标签', '预展上有件青花瓶的箱签与旧目录不符。拍卖行招募旁证，愿意支付档案核对报酬。',
    { label: '参与核验并留档', cash: 520, reputation: 2, catalyst: { assetId: 'porcelain', pct: -.085 }, detail: '旧目录证实部分报价依据有误，场内主动下修估值。' },
    { label: '撤下自己的竞价计划', detail: '你把品相和出处留到下次预展再核对。' }),
  story('watch', '静安 · 嘉里中心', '限量表的寄售争议', '柜台有只限量表等待寄售，买卖双方对保卡和原装零件各执一词。店主邀你共同见证核验。',
    { label: '共同委托检测', cash: -420, reputation: 2, catalyst: { assetId: 'watch', pct: .07 }, detail: '原装件和连续保养记录得到确认，限量表报价走高。' },
    { label: '暂缓寄售议价', detail: '你保留出入库记录，等下一笔公开成交。' }),
  story('cellar', '长乐路 · 私人酒窖', '十年前的出厂单', '老酒藏家找到一批封存多年的佳酿，需要核对出厂单与窖藏温湿度记录。',
    { label: '付费核对批次', cash: -300, reputation: 2, catalyst: { assetId: 'liquor', pct: .08 }, detail: '批次和保存条件有据可查，藏家恢复了对这批年份酒的竞价。' },
    { label: '等整批公开上拍', detail: '你把年份加入收藏清单，准备以公开成交为参照。' }),
  story('rates', '陆家嘴 · 银行间交易室', '久期与隔夜资金', '长端利率波动，固定收益交易员邀你整理机构询价，辨别来自保费的真买盘。',
    { label: '接受报价整理委托', cash: 260, reputation: 1, catalyst: { assetId: 'cn10y', pct: .004 }, detail: '买盘证实来自长期配置资金，十年国债报价稳住。' },
    { label: '维持现金头寸', detail: '你把隔夜资金留作缓冲，等待长端利率趋稳。' }),
  story('freight', '浦东 · 临港新片区', '油轮的替代航线', '原油船期延误，一位临港同行带来替代靠泊方案，请你帮忙核查额外运费。',
    { label: '订购运价数据', cash: -370, reputation: 2, catalyst: { assetId: 'oil', pct: .082 }, detail: '替代航线的费用超预期，市场开始上调短期到岸油价。' },
    { label: '关注港口公开到货', detail: '你记录了到港窗口，等待最新库存周报。' }, 28),
  story('compute', '浦东 · 张江科学城', '机房的长期订单', '算力服务商准备签长单，想找外部同行复核机柜功耗与算力交付成本。',
    { label: '参与容量测算', cash: 440, reputation: 2, catalyst: { assetId: 'yingsuan', pct: .09 }, detail: '预算覆盖了扩容，海外算力席提高了下一季加速卡需求预测。' },
    { label: '坚持只看已交付数据', detail: '你把供应商承诺记下，等交付量公布再更新估值。' }, 35),
  story('liquidity', '外滩源 · 跨境资管会', '避险资金去向', '利率预期摇摆，跨境资管团队希望有人把金库询价与基金份额变化放在同一张表上。',
    { label: '接受对账委托', cash: 300, reputation: 1, catalyst: { assetId: 'gold', pct: .054 }, detail: '两路数据确认了避险买盘，沪金报价走高。' },
    { label: '保留两份独立记录', detail: '你将未核实的差异留到下一期对账。' }),
]
export const eventById = new Map(events.map(event => [event.id, event]))
