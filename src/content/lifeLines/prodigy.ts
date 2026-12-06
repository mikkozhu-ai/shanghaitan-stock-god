import { option, quiet, type LifeEvent } from './types'

export const prodigy: LifeEvent[] = [
  { id: 'exam', age: 18, title: '高考志愿', body: '四平路的教室闷得很，志愿表最后一栏还空着。班主任把往年的录取线夹进你的练习册。', choices: [
    option('冲刺名校', '晚自习的灯又多亮了一节。', { salary: 1.3, salaryWeeks: 12, recovery: -1, recoveryWeeks: 24 }),
    quiet('照平时的分数交了志愿表。'),
  ] },
  { id: 'campus', age: 20, title: '大学的暑假', body: '邯郸路校门外的咖啡馆缺个整理净值的人。社团那边也把暑期教室的钥匙塞给你。', choices: [
    option('做私募实习', '净值表的第一栏是你核的。', { cash: 3000, ability: 30 }),
    option('办校内社团', '活动室的折椅周五总要借一遍。', { charm: 300 }),
    quiet('暑假借书证盖了续期章。'),
  ] },
  { id: 'graduate', age: 22, title: '毕业去向', body: '张江的录用函和学校的复试通知挨着放。宿舍楼下的行李车只能等到午饭前。', choices: [
    option('继续读研', '课题组把你的名字排进了值班表。', { unpaid: 144, salary: 1.5, reserve: 450000 }),
    option('全职看盘', '书桌移到了能接网线的窗边。', { salary: 0, recovery: 1, reserve: 1500000 }),
    quiet('进了大厂，第一份工资从这个月算起。'),
  ] },
  { id: 'cut', age: 27, title: '工位调整', body: '晨会上扫过一张人员调整表，午后你便收到面谈邀请。窗外，金科路的班车正往回开。', choices: [
    option('领补偿离开', '门卡交回，工资折成了补偿金。', { severance: 2, unpaid: 8 }),
    option('合伙创业', '第一天上班得自己开卷帘门。', { cash: -200000, reserve: 1800000, salary: 0, settlement: [144, .3, 1500000, 4000000] }),
    quiet('隔天照常坐上园区班车。'),
  ] },
]
