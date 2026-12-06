import { option, quiet, type LifeEvent } from './types'

export const host: LifeEvent[] = [
  { id: 'supper', year: 2, title: '熟客的夜宵', body: '静安寺散场后，熟客在愚园路订了砂锅。空椅子边放着一沓名片，他问你要不要来认认人。', choices: [
    option('赴夜宵局', '砂锅见底时，你收下了一张私人名片。', { charm: 200, introduction: true }),
    quiet('末班车还有一站才到。'),
  ] },
  { id: 'tips', year: 4, title: '小费单变薄', body: '常德路的领班清点信封，同样三间包房，小费比去年薄。她把对讲机和另一家场子的地址推过来。', choices: [
    option('接领班班表', '每月领固定数，散场后才交钥匙。', { fixedPay: true, salary: 1.1, salaryWeeks: 48 }),
    option('换一家场子', '重新记熟了客人的茶水偏好。', { salary: .85, salaryWeeks: 48, charm: 150 }),
    quiet('老客照旧坐靠门那桌。'),
  ] },
  { id: 'shop', year: 7, title: '店面转手', body: '胶州路门面刚撤下酒牌，房东让你数音箱。整盘要六十万，熟人也肯匀出一成干股。', choices: [
    option('盘店六十万', '钥匙串挂到了你腰间。', { cash: -600000, income: 10000, incomeMax: 20000, capacity: -1 }),
    option('入股十万', '账册上添了一份小股。', { cash: -100000, income: 1500 }),
    quiet('音箱数交给房东自己核。'),
  ] },
  { id: 'quit', year: 11, title: '最后一班夜场', body: '铜仁路上第一锅生煎出炉了。你把攒了多年的工牌排在桌上，老板问明晚还留不留你的柜子。', choices: [
    option('交还工牌', '衣柜腾空，晚上可以在家吃饭了。', { reserve: 900000, salary: 0, standing: 5, capacity: 2 }),
    quiet('工装送去了街角洗衣铺。'),
  ] },
]
