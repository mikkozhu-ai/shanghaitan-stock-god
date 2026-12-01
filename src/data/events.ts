import type { StockId } from '../types/game'
type Choice = { label: string; result: string; cash?: number; reputation?: number; catalyst?: [StockId, number]; loan?: boolean }
type Story = { id: string; title: string; text: string; choices: Choice[] }

export const events: Story[] = [
  { id: 'raid', title: '大户室的砸盘单', text: '几笔外资卖单占满了报价屏。红马甲说，有人正凑钱接电子龙头的抛单。', choices: [
    { label: '出 ¥400 加入接盘团 · 电子股可能反弹', cash: -400, catalyst: ['600601', .08], reputation: 1, result: '接盘团拿到了筹码，申华真空的买盘已经排进次日委托。' },
    { label: '把现金留在手上', result: '你在场边看完了抛单，钱包原封未动。' }] },
  { id: 'envelope', title: '黄河路的牛皮信封', text: '玻璃门外有人挥着信封，保证里面有洋行收购的底稿。', choices: [
    { label: '花 ¥500 拆信 · 可能踩中陷阱', cash: -500, catalyst: ['600605', -.09], result: '信封里是旧合同。真正的买家已经撤走，外滩洋行面临抛压。' },
    { label: '拒绝并提醒邻座', reputation: 1, result: '信封没卖出去，大户室多了一个肯跟你打招呼的人。' }] },
  { id: 'factory', title: '弄堂厂友来借钱', text: '老友揣着外贸单上门，纱厂凑不齐下批料钱，船期就在眼前。', choices: [
    { label: '借出 ¥1,500 · 五天后收 ¥2,800（可跨至第 30 日）', cash: -1500, loan: true, reputation: 2, result: '纱厂收到款。第五天结账，离收官不足五天时于第 30 日结清。' },
    { label: '帮忙介绍买家', reputation: 1, result: '你把熟识的外贸行号码抄给了他。' }] },
  { id: 'queue', title: '营业部排队风波', text: '柜台的电脑死机了，有人拿着七张委托单闹着插队。', choices: [
    { label: '帮红马甲登记号码 · 声望 +2', reputation: 2, result: '大厅恢复秩序，几个散户专程来道谢。' },
    { label: '替大户跑腿 · 赚 ¥250', cash: 250, result: '大户付了跑腿费，登记照常排到了下午。' }] },
  { id: 'pudong', title: '江东开工发布会', text: '一张折过四道的请柬送到柜台，媒体明早会去工地。', choices: [
    { label: '赞助记者 ¥350 · 基建利好', cash: -350, catalyst: ['600603', .09], result: '工程开工照片赶上了明早头版，基建大单也有消息了。' },
    { label: '留在厅里等公告', result: '你把请柬夹进了账本。' }] },
  { id: 'banquet', title: '至真园最后一道菜', text: '席间有人提议众筹买断金店的节庆货，桌上的杯子还没放下。', choices: [
    { label: '随份子 ¥800 · 金店得到订单', cash: -800, reputation: 2, catalyst: ['600602', .10], result: '老字号接到整批节礼订单，昨夜的货柜要补货了。' },
    { label: '敬杯茶就散席', result: '你从包厢出来，刚好赶上末班车。' }] },
  { id: 'rumor', title: 'BP 机里的假消息', text: '电报码传遍了半条街，说申江制药的订单已经泡汤。', choices: [
    { label: '替药厂登 ¥120 辟谣 · 医药利好', cash: -120, reputation: 2, catalyst: ['600606', .08], result: '药厂拿到了新订单，明早的更正同时刊出。' },
    { label: '看看传闻能走多远 · 医药承压', catalyst: ['600606', -.06], result: '营业部出现几笔吓出来的卖单。' }] },
  { id: 'takeover', title: '外滩洋行举牌', text: '两家持股机构同时举牌，收购战的茶会正缺一个证人。', choices: [
    { label: '替买方作证 · 赚 ¥300，洋行利好', cash: 300, catalyst: ['600605', .10], result: '文件完成见证，次日收购方继续扫货。' },
    { label: '把会议记录交给记者 · 声望 +2', reputation: 2, result: '报社拿到了双方的真实持仓，当晚排版付印。' }] },
  { id: 'dock', title: '十六铺抢船期', text: '码头突然少了一个泊位，纱厂的货还淋在雨里。', choices: [
    { label: '付 ¥260 加派货车 · 纺织利好', cash: -260, reputation: 1, catalyst: ['600604', .08], result: '样衣赶上装船，外商追加了一批订单。' },
    { label: '暂停装货 · 纺织承压', catalyst: ['600604', -.05], result: '订单的违约条款开始生效。' }] },
  { id: 'gold', title: '豫园柜台的预订单', text: '庙会人多，金店柜台缺零钱，有人提着一个布袋来找你换。', choices: [
    { label: '帮忙换零钱 · 赚 ¥180', cash: 180, catalyst: ['600602', .05], result: '柜台很快恢复收款，布袋里留了你应得的辛苦钱。' },
    { label: '帮忙联络隔壁钱庄 · 声望 +1', reputation: 1, result: '隔壁送来零钱，伙计记下了你的名字。' }] },
  { id: 'radio', title: '收音机厂停电', text: '一条电缆烧了，真空器件车间三排灯同时熄灭。', choices: [
    { label: '出 ¥380 接临时电源 · 电子利好', cash: -380, catalyst: ['600601', .07], reputation: 1, result: '夜班复产，早晨按时出货。' },
    { label: '等供电局修缆 · 电子承压', catalyst: ['600601', -.08], result: '订单没能赶上验收，买方要追加一轮谈判。' }] },
  { id: 'pager', title: '遗落在茶楼的 BP 机', text: '一只贴着大户室号牌的 BP 机落在桌上，还闪着未读信号。', choices: [
    { label: '送还失主 · 声望 +2', reputation: 2, result: '失主把木头椅子让给了你，以后这里有你的座。' },
    { label: '交茶楼柜台 · 领 ¥160 酬谢', cash: 160, result: '伙计拿出失主寄存的酬谢。' }] },
  { id: 'bridge', title: '渡口边的地块图', text: '测绘员把蓝晒图铺在桌上，两条路的交叉点还留着铅笔灰。', choices: [
    { label: '花 ¥450 加印新图 · 基建利好', cash: -450, catalyst: ['600603', .10], result: '新图公示后，施工队当天就接到进场通知。' },
    { label: '把消息压到下周 · 基建承压', catalyst: ['600603', -.06], result: '旧图下的几项工程延后复核。' }] },
  { id: 'clinic', title: '药厂夜班的欠条', text: '医院在等一批常用药，车间里却少了一套灭菌零件。', choices: [
    { label: '垫 ¥320 运送零件 · 医药利好', cash: -320, reputation: 2, catalyst: ['600606', .09], result: '药厂按时交卷，医院同意续约。' },
    { label: '等厂里自己调货', result: '急件走了另一条线路，你收起了手上的欠条。' }] },
]
export const eventById = Object.fromEntries(events.map(event => [event.id, event]))
