import { option, quiet, type LifeEvent } from './types'

export const heir: LifeEvent[] = [
  { id: 'family', year: 2, title: '接班的钥匙', body: '西藏南路仓库换了锁。父亲从钥匙圈卸下一把，说下月那船货总该有人去签收。', choices: [
    option('回仓库接班', '仓库晨点名多了你的名字。', { salary: 1.5, salaryWeeks: 48, recovery: -1 }),
    option('推迟接班', '家里停掉了一笔每月贴补。', { living: 2000, livingWeeks: 48 }),
    quiet('钥匙暂放在门卫室。'),
  ] },
  { id: 'house', year: 5, title: '老房动迁', body: '虹口老房门口贴了红章通知。桌上一张补偿明细，一张安置房草图，灶披间的面积也算进去了。', choices: [
    option('签现金补偿', '补偿款打进了旧折子。', { cash: 600000 }),
    option('拿安置房', '新租客每月把房租汇来。', { income: 3500 }),
    quiet('原址回迁的回执收好了。'),
  ] },
  { id: 'business', year: 9, title: '家里缺周转', body: '十六铺的货款压了两季，厂里等着发工钱。账房把缺口分成两笔，问你能先接哪一笔。', choices: [
    option('垫一百万', '厂里续上了订单，两年后开始分红。', { cash: -1000000, standing: 5, income: 8000, incomeDelay: 96 }),
    option('先垫五十万', '工钱先发了，余款另筹。', { cash: -500000, standing: 2 }),
    quiet('亲戚们散席时少说了几句话。', { standing: -3 }),
  ] },
  { id: 'split', year: 13, title: '分家清账', body: '复兴中路的圆桌收了碗，账房才摊开算盘。现金和股份各装一只信封，请各房自己开口。', choices: [
    option('领现金', '分家的钱当天汇清。', { cash: 350000 }),
    option('领股份', '月账添了一栏老厂分红。', { income: 4000 }),
    quiet('长辈收起算盘，记了这份情。', { standing: 4 }),
  ] },
]
