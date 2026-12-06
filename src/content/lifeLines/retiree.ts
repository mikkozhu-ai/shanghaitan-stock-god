import { option, quiet, type LifeEvent } from './types'

export const retiree: LifeEvent[] = [
  { id: 'health', year: 2, title: '体检报告', body: '瑞金二路的诊室开着窗，医生圈出报告上两行数值，让你选个清静星期来调理。', choices: [
    option('住院调理三万', '出院单后夹着一张步行计划。', { cash: -30000, recovery: -1, recoveryWeeks: 8, vitality: 300 }),
    option('缓一缓', '复诊的日期压在玻璃台板底下。', { settlement: [96, .25, -150000, -150000] }),
    quiet('按社区医生开的日子回来复查。'),
  ] },
  { id: 'school', year: 4, title: '学区房的首付', body: '打浦桥的中介把南北朝向各画一遍。孩子们算过月供，差的首付写在房型图背面。', choices: [
    option('付首付五十万', '孩子每月替你付一部分菜钱。', { cash: -500000, living: -1000 }),
    option('拿出二十五万', '首付还差的那半由他们自己想办法。', { cash: -250000 }),
    quiet('房型图叠好还了回去。', { standing: -1 }),
  ] },
  { id: 'friend', year: 7, title: '老同事停兑', body: '提篮桥茶馆里，老搭档把一张到期没兑的收据压在碟子下。他连倒两次水才说出缺多少。', choices: [
    option('借十万周转', '借据收好，约定一年后来清账。', { cash: -100000, settlement: [48, .6, 100000, 100000] }),
    option('陪去登记', '接下来几周，信访窗口都认得你了。', { standing: 3, recovery: -1, recoveryWeeks: 12 }),
    quiet('一壶茶凉了才各自回家。'),
  ] },
  { id: 'pension', year: 10, title: '养老金调整', body: '曹杨新村邮局的玻璃窗换了张表。柜员用铅笔在你那行划了道线，请你看看下月的数。', choices: [
    option('知道了', '新数已经登进养老金折子。', { salary: 1.08 }),
  ] },
  { id: 'will', year: 13, title: '公证处的号', body: '石门二路公证处叫到了你的号。桌角摆着印泥，公证员让你自己念一遍受益人栏。', choices: [
    option('留给子女', '抽屉里的公证书留给了家人。', { epitaph: '家人收好了那份公证书' }),
    option('捐出一半', '受赠方把回执送到弄堂口。', { standing: 5, epitaph: '弄堂里还留着那张捐赠回执' }),
    quiet('空白文书折回了信封。'),
  ] },
]
