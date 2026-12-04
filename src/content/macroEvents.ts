import { scenario, shock, template, type EventPrototype } from './eventPrototype'

// 18 个宏观跨资产事件模板（MAC-01..MAC-18）。
// 严格拆分 fi4（10年期美债）与 fi1/fi2/fi3（中国国债），严禁混用 'govt' 捆绑中美债。
const rawMacroTemplates: EventPrototype[] = [
  template('MAC-01', '美联储预防性降息与软着陆定价',
    { cooldownWeeks: 18, mutexGroup: 'fed_policy', regimeWeights: { repair: 2, liquidity: 2, tech: 1.6 } },
    scenario('美联储将按常规步长小幅降息二十五个基点', '美联储主动预防性降息五十个基点并强调经济韧性', '无风险贴现率下移，科技成长、美债、黄金与数字资产齐涨，沪上房产与卡牌滞后回暖',
      {
        cn: 3, cn5: 5, cn4: 4.5, cn1: 3.5,
        global: 5, gl2: 7, gl3: 5.5, gl1: 5, gl8: 5, gl5: 7.5,
        fi1: 1.2, fi2: 0.4, fi3: -0.6, fi4: 2.8, fi5: 3.5, fi6: 2.5, fi9: 4, fi12: 0.3,
        cm1: 4.5, cm4: 8, cm3: 3.5,
        homes: shock(2.5, 5, 'bell_lagged'), 绝版卡牌: shock(3, 3, 'bell_lagged'),
      })),

  template('MAC-02', '美联储鹰派降息与点阵图意外上移',
    { cooldownWeeks: 18, mutexGroup: 'fed_policy', regimeWeights: { energy: 1.8, liquidity: 1.6 } },
    scenario('降息落地后还将延续连续宽松路径', '当次如期降息但明年点阵图利率预期意外上移五十个基点', '远期紧缩路径重算，长端美债、成长股、黄金与数字资产同步承压，美元短端存单逆势抗跌',
      {
        cn: -2.5, cn5: -4.5, cn9: -4, cn3: -1,
        global: -5, gl2: -7.5, gl5: -8, gl6: -5.5,
        fi4: -3.2, fi3: -1.5, fi5: -2.5, fi12: 0.5, fi11: 0.1,
        cm1: -3.5, cm4: -7, cm3: -2.5,
        al3: shock(-1.5, 4, 'bell_lagged'), al4: shock(-1.5, 4, 'bell_lagged'), 绝版卡牌: shock(-2, 2),
      })),

  template('MAC-03', '美联储激进加息与全球缩表',
    { cooldownWeeks: 20, mutexGroup: 'fed_policy', regimeWeights: { energy: 2, credit: 1.8 } },
    scenario('美联储仅加息五十个基点并维持温和缩表', '美联储单次激进加息七十五个基点并全速推进缩表', '全球流动性收紧重挫成长股、美债与数字资产，唯有高息美元存单与出口代工受益',
      {
        cn: -3.5, cn5: -5, cn4: -5, cn9: -5, cn7: 1.5,
        global: -6.5, gl2: -9, gl5: -11, gl3: -6, gl6: -7, gl7: -4,
        fi4: -4, fi5: -4.5, fi7: -5, fi10: -4.5, fi12: 0.8,
        cm4: -12, cm1: -4, cm3: -4.5,
        homes: shock(-3, 5, 'bell_lagged'), collectibles: shock(-3.5, 4, 'bell_lagged'),
      })),

  template('MAC-04', '危机中紧急降息与无限量购债救市',
    { cooldownWeeks: 22, regimeWeights: { crash: 3, credit: 1.5 } },
    scenario('常规降息与温和流动性能迅速安抚赎回恐慌', '央行紧急大幅降息后赎回踩踏加剧，随即启动无限量购债并纳入抵押债与企业债', '风险资产与黄金先遭追保变现，随后在无限流动性下暴力修复，国债与抵押债领涨',
      {
        cn: shock(-2, 0, 'overshoot_revert'), cn10: shock(2, 0, 'overshoot_revert'),
        global: shock(-2, 0, 'overshoot_revert'), gl2: shock(1.5, 0, 'overshoot_revert'),
        fi1: 3.5, fi2: 3.5, fi4: 3.5, fi5: 5.5, fi6: 3.5, fi7: shock(-6, 0, 'overshoot_revert'),
        cm1: shock(4, 0, 'overshoot_revert'), cm4: shock(2, 0, 'overshoot_revert'), cm2: -8,
        al3: shock(2, 6, 'bell_lagged'), al4: shock(2, 6, 'bell_lagged'), al6: shock(2.5, 5, 'bell_lagged'), al12: shock(2.5, 6, 'bell_lagged'),
      },
      { curve: 'overshoot_revert' })),

  template('MAC-05', '中国央行全面降准降息与平准互换工具',
    { cooldownWeeks: 18, regimeWeights: { repair: 2, credit: 1.8, liquidity: 1.8 } },
    scenario('货币政策仅小幅定向降准', '中国央行全面降准降息并创设互换便利与回购再贷款组合拳', '内股全线大涨、非银与地产弹性领先，铜与沪上房产画作跟涨，超长债受股债跷跷板压制',
      {
        cn: 6.5, cn10: 12, cn11: 8, cn5: 7.5, cn1: 7, cn3: 6,
        global: 2, gl11: 4, gl7: 3.5, gl1: 2.5,
        fi1: 1, fi7: 5, fi9: 3.5, fi3: -1.2,
        cm3: 5.5, cm2: 2.5,
        homes: shock(4, 4, 'bell_lagged'), 高端画作: shock(3.5, 6, 'bell_lagged'),
      })),

  template('MAC-06', '中国万亿特别国债与财政刺激组合',
    { cooldownWeeks: 18, mutexGroup: 'cn_fiscal', regimeWeights: { build: 2.2, repair: 1.8 } },
    scenario('年度赤字与基建补贴延续原规模', '财政增发万亿级特别国债投向大宗基建与消费设备以旧换新', '周期建材、机械、铜与工业园区齐涨，超长国债因供给冲击明显回落',
      {
        cn: 5, cn12: 8.5, cn8: 8, cn7: 6, cn6: 5.5, cn1: 4.5,
        gl4: 4, gl12: 4.5, gl9: 3,
        fi3: -3.2, fi2: -1.5, fi9: 4, fi7: 3.5,
        cm3: 7, cm2: 3.5,
        al1: shock(3.5, 5, 'bell_lagged'), al2: shock(3, 5, 'bell_lagged'),
      })),

  template('MAC-07', '地方政府化债与隐性债务大规模置换',
    { cooldownWeeks: 18, mutexGroup: 'cn_fiscal', regimeWeights: { credit: 2, repair: 1.6 } },
    scenario('万亿额度将直接投入新增实物基建工程', '大规模债务额度专项用于置换存量隐性债务且未新增基建开工', '银行、非银与高息信用债资产质量重估，基建建材与期铜因预期落空回吐',
      {
        cn3: 5.5, cn10: 3.5, cn12: -4, cn8: -3,
        gl7: 2,
        fi7: 4.5, fi9: 3.5, fi11: 0.3, fi2: -0.6,
        cm3: -3.5,
        al1: shock(1, 6, 'bell_lagged'), al2: shock(1, 6, 'bell_lagged'),
      })),

  template('MAC-08', '美国核心物价指数意外反弹与再通胀交易',
    { cooldownWeeks: 16, mutexGroup: 'us_cpi', regimeWeights: { energy: 2, liquidity: 1.5 } },
    scenario('美国核心消费物价环比将继续回落', '美国核心物价指数意外大幅反弹引发紧缩担忧', '实际利率跳升制造股债金三杀，唯有高短息美元存单与上游能源逆势抗跌',
      {
        cn: -2.5, cn5: -4, cn4: -3.5, cn2: 1.5,
        global: -5.5, gl2: -7.5, gl3: -5.5, gl1: -5, gl6: -5.5,
        fi4: -3.5, fi5: -4, fi6: -2.5, fi2: -1, fi12: 0.4,
        cm1: -3.5, cm4: -6.5, cm2: 1,
        al3: shock(-1.5, 4, 'bell_lagged'), al4: shock(-1.5, 4, 'bell_lagged'), 绝版卡牌: shock(-2, 2),
      })),

  template('MAC-09', '美国通胀意外降温与金发姑娘行情',
    { cooldownWeeks: 16, mutexGroup: 'us_cpi', regimeWeights: { repair: 1.8, tech: 2 } },
    scenario('美国核心物价将保持顽固黏性', '美国消费物价数据全面低于预期且就业保持稳健', '贴现率与通胀担忧同步缓解，外股科技、美债、黄金与数字资产全面爆发',
      {
        cn: 3.5, cn5: 5.5, cn4: 5, cn9: 5,
        global: 6.5, gl2: 9.5, gl3: 6.5, gl5: 9, gl8: 5.5,
        fi4: 3.2, fi5: 3.8, fi3: 2, fi6: 2.5,
        cm1: 4, cm4: 7.5, cm3: 3,
        绝版卡牌: shock(3.5, 3, 'bell_lagged'), al3: shock(2, 5, 'bell_lagged'), al4: shock(2, 5, 'bell_lagged'),
      })),

  template('MAC-10', '国内总需求偏弱与结构性通缩压力',
    { cooldownWeeks: 18, regimeWeights: { credit: 1.8, repair: 1.6 } },
    scenario('消费物价与工业品出厂价温和转正', '居民物价与工业出厂价双双落入负区间，有效需求偏弱', '债券牛市强化推动中国国债与存单大涨，强周期建材、铜、地产与高息债全面承压',
      {
        cn: -3.5, cn12: -6, cn6: -5.5, cn11: -6, cn2: -4, cn3: -1, cn1: -2,
        gl1: -3, gl11: -4, gl3: 0.5,
        fi3: 4.2, fi2: 2.4, fi1: 1, fi11: 0.3, fi7: -5.5, fi9: -3, fi8: -1.5,
        cm3: -5, cm2: -3.5,
        al1: shock(-3, 4, 'bell_lagged'), al2: shock(-3, 4, 'bell_lagged'), al9: shock(-2, 5, 'bell_lagged'), al10: shock(-2, 5, 'bell_lagged'),
      })),

  template('MAC-11', '大宗能源供给冲击与全球滞胀抬头',
    { cooldownWeeks: 18, regimeWeights: { energy: 2.5 } },
    scenario('海外能源与大宗供给将迅速恢复畅通', '地缘断供引发全球能源价格飙升叠加终端需求放缓', '原油、黄金与上游油企大涨，名义国债与航运化工消费全线受损',
      {
        cn2: 7, cn7: -4, cn6: -4.5, cn1: -3,
        gl9: 8, gl12: -6, gl4: -5, gl6: -4.5, gl2: -4,
        fi3: -2.8, fi4: -3.2, fi2: -1.8, fi7: -4,
        cm2: 12, cm1: 4.5, cm3: -2,
        al3: shock(1, 6, 'bell_lagged'), al1: shock(-1.5, 5, 'bell_lagged'),
      })),

  template('MAC-12', '中美全面关税升级与供应链重组',
    { cooldownWeeks: 18, mutexGroup: 'trade_tariff', regimeWeights: { energy: 1.8, crash: 1.8 } },
    scenario('跨境经贸维持现有豁免清单', '全面加征对等关税壁垒落地，全球供应链面临重组', '出口代工、远洋航运与外股重挫，国产芯片替代与国债黄金逆势走强',
      {
        cn: -5, cn7: -9, cn8: -7.5, cn12: -6, cn5: 5,
        global: -6.5, gl1: -9, gl6: -8, gl12: -10, gl2: -6.5,
        fi2: 2.5, fi3: 3, fi4: 1.2, fi9: -4.5, fi10: -3.5,
        cm3: -6.5, cm2: -5, cm1: 4.5,
        al1: shock(-2, 5, 'bell_lagged'), al12: shock(1.5, 6, 'bell_lagged'),
      })),

  template('MAC-13', '跨境关税意外暂缓与经贸磋商破冰',
    { cooldownWeeks: 18, mutexGroup: 'trade_tariff', regimeWeights: { repair: 2, liquidity: 1.8 } },
    scenario('惩罚性跨境关税将如期全面生效', '双方宣布关税暂缓九十天并重启高级别经贸磋商', '航运、出口代工、外股科技与铜油暴力反弹，避险国债与黄金回吐溢价',
      {
        cn: 5.5, cn7: 9, cn8: 7.5, cn12: 5.5,
        global: 8.5, gl12: 11, gl1: 9.5, gl6: 9, gl2: 8.5,
        fi2: -1.5, fi3: -2.2, fi4: -1.8, fi9: 4, fi6: 2,
        cm3: 5.5, cm2: 4, cm4: 6, cm1: -2.5,
        绝版卡牌: shock(3, 2), al1: shock(1.5, 5, 'bell_lagged'),
      })),

  template('MAC-14', '海外央行政策分化与套息交易集中平仓',
    { cooldownWeeks: 18, regimeWeights: { crash: 2.2, tech: 1.6 } },
    scenario('低息融资货币套息头寸维持平稳杠杆', '低息海外央行意外加息引爆全球套息交易集中平仓踩踏', '高杠杆外股科技、比特币与黄金同遭强平变现，仅核心美债获短期避险',
      {
        cn: -4, cn5: -5.5, cn9: -5.5, cn10: -5.5,
        global: -8.5, gl2: -11, gl5: -12, gl7: -7.5, gl3: -6,
        fi1: -0.3, fi12: -0.3, fi4: 1.2, fi10: -5.5,
        cm4: -14, cm1: -2.5, cm3: -4.5,
        绝版卡牌: shock(-3.5, 2),
      })),

  template('MAC-15', '银行间流动性危机与监管紧急接管',
    { cooldownWeeks: 20, regimeWeights: { credit: 2.2, crash: 2.2 } },
    scenario('同业市场备付金缺口可通过公开市场消化', '银行间流动性枯竭引发挤兑，监管紧急接管问题机构并兜底存款', '金融股与高息信用债暴跌，无风险国债、黄金与比特币获避险配置',
      {
        cn: -5, cn3: -9, cn10: -7, cn11: -7.5,
        global: -4.5, gl7: -9, gl4: -4, gl1: -1.5, gl3: -1.5,
        fi7: -9, fi10: -8, fi5: -2.5, fi11: -0.5, fi12: -0.5, fi2: 3.2, fi4: 3,
        cm1: 5, cm4: 4,
        homes: shock(-3.5, 4, 'bell_lagged'),
      })),

  template('MAC-16', '上海本地楼市组合拳限购松绑与首付下调',
    { cooldownWeeks: 20, mutexGroup: 'sh_housing', regimeWeights: { build: 2, repair: 2, liquidity: 1.8 } },
    scenario('上海核心区与外环外限购及首付比例保持不变', '上海发布楼市新政全面放宽非沪籍限购并大幅下调首付比例', '沪上四类住宅全梯队爆发，地产股债、银行与建材共振走强，超长债遭存款搬家分流',
      {
        cn11: 11, cn3: 6, cn12: 6.5, cn10: 4, cn6: shock(3, 2),
        gl11: 2, gl4: 2,
        fi7: 9, fi9: 4, fi3: -1.5,
        cm3: 4.5,
        al1: shock(6.5, 2, 'bell_lagged'), al2: shock(5.5, 3, 'bell_lagged'), al3: shock(4, 5, 'bell_lagged'), al4: shock(5, 4, 'bell_lagged'),
      })),

  template('MAC-17', '房产税试点传闻与上海楼市调控收紧',
    { cooldownWeeks: 20, mutexGroup: 'sh_housing', regimeWeights: { credit: 1.8, energy: 1.6 } },
    scenario('上海楼市信贷与持有环节税制维持宽松现状', '房产税试点扩容传闻发酵叠加二套认贷收紧调控落地', '上海豪宅与地产股债重挫，资金回流中国国债、黄金与免持有税的高端书画',
      {
        cn11: -11, cn12: -6.5, cn3: -5,
        gl7: -1,
        fi7: -8.5, fi9: -4, fi2: 2.2, fi3: 3, fi11: 0.4,
        cm3: -4, cm1: 2,
        al4: shock(-7.5, 2, 'bell_lagged'), al3: shock(-6, 3, 'bell_lagged'), al2: shock(-5, 3, 'bell_lagged'), al1: shock(-4, 3, 'bell_lagged'),
        al9: shock(2, 6, 'bell_lagged'), al12: shock(2.5, 6, 'bell_lagged'),
      })),

  template('MAC-18', '沪上牛市高净值财富效应与另类溢价潮',
    { cooldownWeeks: 20, regimeWeights: { art: 2.5, liquidity: 2 } },
    scenario('高净值套现资金继续停留在货币与固收账户', '资本市场连续走牛催生沪上新贵财富效应，套现资金涌向稀缺豪宅与顶级藏品', '顶级豪宅、孤品卡牌、传世书画与奢侈酒饮全面爆发，低息长债小幅失血',
      {
        cn1: 4.5, cn10: 5,
        gl11: 6, gl10: 4,
        fi1: -0.3, fi3: -1.2, fi10: 2.5,
        cm4: 6, cm1: 1.5,
        al3: shock(6.5, 3, 'bell_lagged'), al4: shock(7.5, 3, 'bell_lagged'),
        al6: shock(8, 2, 'bell_lagged'), al8: shock(9, 2, 'bell_lagged'),
        al12: shock(9, 4, 'bell_lagged'), al11: shock(8, 4, 'bell_lagged'),
      })),
]

export const macroTemplates: EventPrototype[] = rawMacroTemplates.map((t, i) => ({ ...t, number: i + 1 }))
