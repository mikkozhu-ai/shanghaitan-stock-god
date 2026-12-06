import { option, quiet, type LifeEvent } from './types'

export const broker: LifeEvent[] = [
  { id: 'desk', year: 2, title: '研究所调令', body: '四川中路营业部门边挂着两件湿雨衣。研究所来借人写晨报，柜台上的客户回访本也该续页了。', choices: [
    option('去研究所', '你的署名头一次印在晨报上。', { salary: 1.2, salaryWeeks: 48, ability: 200 }),
    option('继续跑客户', '年底多发的一份奖金夹在回访单里。', { charm: 200, december: 1 }),
    quiet('先把柜台交接单签完。'),
  ] },
  { id: 'pay', year: 4, title: '行业降薪', body: '福州路小饭铺里，同行递来一张工资条。大所要收紧奖金池，小所肯保底，席位却要从头排。', choices: [
    option('换小券商', '客户通讯录换了抬头。', { standing: -3 }),
    option('接受降薪', '这一年的浮薪栏少了一截。', { salary: .8, salaryWeeks: 48 }),
    quiet('旧合同还有一个保底岗。'),
  ] },
  { id: 'buyer', year: 7, title: '买方来挖人', body: '陆家嘴环路的访客证只开到六点。对方翻到你战绩里回撤最大的一页，请你明早过来讲清楚。', choices: [
    option('接买方席位', '从今往后，亏损要亲自向出资人解释。', { reputation: 40, salary: 1.8, salaryWeeks: 48, recovery: -1 }),
    option('留在卖方', '几位老搭档收到了你亲笔批过的报告。', { crewFavor: 1 }),
    quiet('访客证留在一楼闸口。'),
  ] },
  { id: 'fund', year: 11, title: '自己的产品', body: '东昌路打印店快打烊了。装订机旁摞着产品说明书，托管费率那页还差你的签字。', choices: [
    option('发行产品', '托管户开好了，管理费随月结到账。', { circle: 2, management: 400 }),
    quiet('样本装进牛皮纸袋。'),
  ] },
]
