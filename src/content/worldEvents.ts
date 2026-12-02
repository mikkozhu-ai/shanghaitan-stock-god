import { sectors, type Category, type Sector } from './assets'

export interface MacroTemplate { title: string; drift: Record<Category, number> }
function macro(title: string, cn: number, global: number, fi: number, comm: number, alt: number): MacroTemplate {
  return { title, drift: { cn, global, fi, comm, alt } }
}
// 传导系数以百分比为单位，力度与落地阶段由模拟器抽取。
export const macroTemplates = [
  macro('央行降息', 2, 1, 1, -.4, 2), macro('央行加息', -2, -1, -1, .4, -2),
  macro('央行降准', 2, .6, .8, .4, 1.4), macro('提高准备金率', -1.6, -.6, -.8, -.4, -1.4),
  macro('财政扩张', 2, 1, -.4, 1.4, 1), macro('削减财政赤字', -1, -.5, .6, -1, -.6),
  macro('量化宽松购债', 2, 2, 1.5, 1, 2), macro('央行缩表', -2, -2, -1, -1, -2),
  macro('贸易关税升级', -2, -2, .4, -1, -.7), macro('贸易争端缓和', 2, 2, -.3, 1, .7),
  macro('隔夜拆借紧张', -2, -1, -1, -1, -2), macro('跨境流动性互换', 1, 2, 1, .6, 1),
  macro('通胀超预期', -1, -1, -2, 2, 1), macro('核心通胀回落', 1, 1, 2, -1, .4),
  macro('主权评级下调', -1, -2, -2, 1, -1), macro('主权债务展期达成', 1, 2, 1, -.6, .5),
  macro('地缘冲突升级', -2, -2, 1, 2, -1), macro('停火协议生效', 2, 2, -.4, -2, 1),
  macro('本币升值', 1, -1, .5, -1, 1), macro('外汇储备骤降', -2, .5, -1, 1, -1),
  macro('经济增速上修', 2, 1, -1, 1, 1), macro('制造业衰退', -2, -2, 1, -2, -1),
  macro('基建专项融资扩容', 2, .5, -.3, 2, 1), macro('财政补贴退坡', -1, -.5, .4, -1, -.8),
  macro('全球资本回流', 1, 2, -.4, 1, 2), macro('跨境资本外流', -2, -1, -1, .5, -2),
  macro('存款保险扩围', 1, .6, .8, -.3, 1), macro('系统性银行挤兑', -3, -2, -1, -2, -2),
  macro('战略储备补库', 1, 1, -.3, 2, .4), macro('能源储备释放', 1, 1, .3, -2, -.4),
  macro('消费税下调', 2, 1, -.3, .6, 1), macro('长债集中发行', -.4, -.3, -1, .3, -.5),
]
export interface IndustryTemplate { title: string; sectors: Sector[]; impact: number }
function industry(title: string, impact: number, ...indices: number[]): IndustryTemplate {
  return { title, impact, sectors: indices.map(i => sectors[i]) }
}
export const industryTemplates = [
  industry('渠道库存出清', 2, 0, 1, 2), industry('消费补贴扩围', 3, 0, 1), industry('进口关税上调', -3, 0, 1, 2),
  industry('出口退税下调', -2, 1, 2, 5), industry('产能补贴落地', 3, 1, 2), industry('落后产线退出', 2, 1, 2),
  industry('关键零部件断供', -4, 1, 2), industry('算力订单扩容', 4, 2), industry('国产替代认证', 3, 2, 4),
  industry('资本充足率上调', -2, 3), industry('中介业务松绑', 2, 3), industry('反垄断专项调查', -3, 0, 2, 3),
  industry('药品集采降价', -4, 4), industry('创新药医保扩容', 3, 4), industry('航线运力收缩', 3, 5),
  industry('港口费率下调', 2, 5), industry('货运订单下滑', -3, 5), industry('信用违约潮', -5, 6),
  industry('资产池增信', 2, 6), industry('信用利差走阔', -3, 6), industry('避险资金增配', 2, 7, 8),
  industry('久期配置缩短', -2, 7), industry('储备机构增持', 2, 7, 8), industry('金矿供给增加', -2, 8),
  industry('实物交割紧张', 3, 8, 9), industry('工业原料减产', 3, 9), industry('产能配额上调', -3, 9),
  industry('现货基金获批', 4, 10), industry('交易平台去杠杆', -4, 10), industry('跨链结算扩容', 2, 10),
  industry('房贷政策松绑', 3, 11), industry('限购重新收紧', -3, 11), industry('土地供应收缩', 2, 11),
  industry('全球春拍升温', 3, 12, 13), industry('秋拍流拍率攀升', -3, 12, 13), industry('鉴定标准升级', 2, 12, 13),
  industry('评级机构撤证', -2, 12), industry('馆藏借展增加', 2, 13), industry('品鉴需求回暖', 2, 0, 12, 13),
]
export interface CompanyTemplate { title: string; categories: Category[]; sectors?: Sector[]; impact: number; defaultLoss?: number }
function stock(title: string, impact: number): CompanyTemplate { return { title, impact, categories: ['cn', 'global'] } }
function unit(title: string, impact: number, sector: Sector, defaultLoss?: number): CompanyTemplate {
  return { title, impact, sectors: [sector], categories: [], defaultLoss }
}
export const companyTemplates: CompanyTemplate[] = [
  stock('更换首席执行官', 2), stock('签下长单', 5), stock('监管罚单落地', -5), stock('季报盈利超预期', 5),
  stock('季报业绩爆雷', -7), stock('新品发布获超额预订', 4), stock('大股东增持', 3), stock('高管集中减持', -4),
  stock('重组方案获批', 5), stock('财务报表重述', -4), stock('提高分红率', 2), stock('取消回购计划', -2),
  unit('债项评级下调', -3, sectors[6]), unit('未按期兑付本息', -2, sectors[6], .18),
  unit('提前偿付获批', 2, sectors[6]), unit('国债续发获超额认购', 1, sectors[7]),
  unit('实物赎回需求激增', 3, sectors[8]), unit('交割仓库存量下降', 3, sectors[9]),
  unit('链上巨额抛单', -6, sectors[10]), unit('地铁接驳规划落地', 4, sectors[11]),
  unit('片区学位供给增加', 3, sectors[11]), unit('同版孤品拍出天价', 6, sectors[12]),
  unit('评级复核下调', -4, sectors[12]), unit('博物馆确认递藏记录', 4, sectors[13]), unit('拍卖撤拍争议', -4, sectors[13]),
]
