import type { CommissionKind, CommissionTemplate } from './commissions'
import type { DistrictId } from './places'
import { npcById } from './roster'
import { socialRules } from './social'

function job(npcId:string,title:string,desc:string,kind:CommissionKind,target:string):CommissionTemplate {
  const district = kind === 'strollDistrict'
  const cash = socialRules.commission[npcById[npcId].tier]
  return { id:'cm_'+npcId,npcId,title,desc,kind,assetId:district ? undefined : target,districtId:district ? target as DistrictId : undefined,
    targetAmount:kind === 'holdAssetValue' ? 30000 : undefined,durationWeeks:district ? 0 : 2,reward:{cash,label:'现金 ¥'+cash.toLocaleString('zh-CN')} }
}
export const personalJobs = [
  job('r01', '两本租账', '顾秉诚要盘家底。张江地铁一居得有三万元以上的实仓，他才肯拿静安老洋房的租账来对比。', 'holdAssetValue', 'al1'),
  job('r02', '午盘的缺口', '陆沉舟从银城路传来智堡金控的一段盘口。到陆家嘴当面找交班员，看午饭前那次撤单是谁经手的。', 'strollDistrict', 'lujiazui'),
  job('g01', '借券前的试仓', '沈明仪在外滩锁定一批MZ券源。她想拿三万元Banana Tech做多头那条腿，先试试盘口深浅。', 'holdAssetValue', 'gl1'),
  job('g02', '金铺回购条', '周怀远的黄金模型缺回购价。去前滩走一趟，看看金柜上写的价格扣不扣熔金费。', 'strollDistrict', 'qiantan'),
  job('g03', '撤拍前一笔', '静安预展要重印图录。叶青岚请你打开海派水墨立轴的行情，前次保险单上的数字留了太久。', 'inspectAsset', 'al9'),
  job('g04', '夹层认购书', '程志远在滨江会客厅重算偿付顺序。请持有三万元30年超长债，他要用这笔底仓给科技私募信贷算利差。', 'holdAssetValue', 'fi3'),
  job('p01', '路演认购底数', '银城中路的认购册删掉了重复订单，林致远要一笔三万元的Banana Tech持仓，好向发行方说明真实需求。', 'holdAssetValue', 'gl1'),
  job('p02', '雨天看门厅', '许嘉宁手里的陆家嘴大平层要交付了。去静安寺见验房师，把雨天漏水的位置问清楚。', 'strollDistrict', 'jingan'),
  job('p03', '换一份押品', '唐骁拿外高桥那船油做了质押，今夜想换一部分黄金作押品。替他看一眼金价，好算两边差多少。', 'inspectAsset', 'cm1'),
  job('p04', '私行的底仓', '苏婉清在九江路做客户回访，请你配三万元她盯的银行股，比较股息跟存款续期的差距。', 'holdAssetValue', 'cn3'),
  job('p05', '末道工序', '通天智造报了新订单。陈景行让你去张江看交班的工人还剩几排，再替这份产能表作证。', 'strollDistrict', 'zhangjiang'),
  job('p06', '同号卡估值', '陕西南路展柜要给黑莲花初版加保。江临川托你查初代喷火龙PSA10的盘价，同柜旧保单就按它开的。', 'inspectAsset', 'al5'),
  job('b02', '美元到期日', '赵明朗把陆家嘴柜台的外币预约簿翻到周末。去陆家嘴听听，美元存单到期的人还排不排队续。', 'strollDistrict', 'lujiazui'),
  job('b04', '洋山返程单', '吴启航握着洋山返程舱报价，请你配三万元Minsky。运价传到船公司盘上，总要晚半拍。', 'holdAssetValue', 'gl12'),
  job('b06', '器械验收章', '张江医院的验收章晚盖了半月。韩素心想知道这批货款有没有算进市场预期，请你翻一下医疗股的走势。', 'inspectAsset', 'cn4'),
  job('b07', '云合同换月', '谢维安要在前滩讲续约率。持有三万元Macrohard作跟踪仓，他会把企业月付名单带来同看。', 'holdAssetValue', 'gl3'),
  job('b08', '跑团后的地址簿', '郑浩然约了几个做链上托管的人。到前滩跑道转一圈，听听这批比特币是转托管还是在卖。', 'strollDistrict', 'qiantan'),
  job('b09', '一居室的窗价', '温如玉刚从衡山路验完采光。看看徐汇学区小户的盘价，她要算那扇朝北窗得让几成。', 'inspectAsset', 'al2'),
  job('b10', '展厅留价', '裴砚书在西岸谈借展保险，三万元的民国油画风景持仓足够作估价样本。她要看真金白银的数。', 'holdAssetValue', 'al10'),
  job('b11', '签章的楼面', '陆嘉禾托你去外滩看并购公告的签章。万世地产换了项目主体，那幢楼的担保可没跟着搬。', 'strollDistrict', 'bund'),
  job('b12', '票房稿截稿', '静安夜班要发Dreamland的片单，徐清越就差收盘价作旁证。把这只外股点开核一眼。', 'inspectAsset', 'gl10'),
  job('n05', '末班车的后备箱', '到外滩替孙哥看看散场客的购物袋。香缨零售开了新柜，夜班车跑得忙不忙，看后备箱就晓得。', 'strollDistrict', 'bund'),
  job('n06', '本金去哪了', '王会计把浦东项目的摊还表夹在发票里。点开30年期MBS，他要用今价复核剩下那份本金。', 'inspectAsset', 'fi5'),
  job('n07', '老西门收货价', '阿杰要给一张初代喷火龙开收货单。试着持有三万元的同款卡，让他看看这口价够不够成交。', 'holdAssetValue', 'al5'),
  job('n09', '短债作尺', '前滩有位客人要提前还贷。小梁缺个参照，请你查一眼2年期国债，再来谈资金放在哪里划算。', 'inspectAsset', 'fi1'),
  job('n10', '压港的铜', '老吴在外高桥等一批铜卸货。拿三万元铜仓试秤，看看这几天的价差够不够付堆场费。', 'holdAssetValue', 'cm3'),
]
