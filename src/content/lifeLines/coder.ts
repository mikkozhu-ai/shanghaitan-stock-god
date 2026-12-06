import { option, quiet, type LifeEvent } from './types'

export const coder: LifeEvent[] = [
  { id: 'offer', year: 2, title: '晋升还是跳槽', body: '张衡路的班车刚过闸机，手机上来了两封信。一封约你谈晋升，一封问你浦东软件园几点能到。', choices: [
    option('跳去软件园', '新工牌得赶早班车。', { salary: 1.3, salaryWeeks: 48, recovery: -1, recoveryWeeks: 12 }),
    option('留下晋升', '组里的工资单换了一档。', { salary: 1.12, salaryWeeks: 96 }),
    quiet('工位还在饮水机旁。'),
  ] },
  { id: 'team', year: 5, title: '带人还是写代码', body: '祖冲之路的会议室腾出六把椅子。主管把排班表和那台跑不完回归测试的机器都留给你挑。', choices: [
    option('接下团队', '排期表占了半张桌子。', { salary: 1.2, salaryWeeks: 96, capacity: -1 }),
    option('做技术专家', '你把夜里漏掉的请求逐条抓了出来。', { ability: 300 }),
    quiet('椅子让隔壁组搬走了。'),
  ] },
  { id: 'cut', year: 8, title: '优化名单', body: '广兰路站台上，主管发来一张约谈时间表。你的名字后头空了两格，补偿方案和去向都还没填。', choices: [
    option('签补偿协议', '赔偿到账，门禁卡交回前台。', { severance: 12, unpaid: 24, salary: .8, salaryWeeks: 48 }),
    option('投钱创业', '三个人合租了金科路的一间办公室。', { cash: -200000, reserve: 1800000, salary: 0, settlement: [144, .3, 1500000, 4000000] }),
    quiet('你换到维护组，排班照旧。'),
  ] },
  { id: 'work', year: 12, title: '还干不干', body: '龙阳路换乘通道里，老同事问你肯不肯按天来救火。回到家，屏幕上的收盘价还没关。', choices: [
    option('全职看盘', '通勤卡收进了抽屉。', { salary: 0, reserve: 1200000, recovery: 1 }),
    option('转做顾问', '每周有两天不用过江。', { salary: .6, salaryWeeks: 48, capacity: 2 }),
    quiet('闹钟仍拨在七点一刻。'),
  ] },
]
