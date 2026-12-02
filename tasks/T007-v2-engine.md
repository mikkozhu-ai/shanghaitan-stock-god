# 任务单 T007：《上海滩股神》v2.0 核心模拟引擎与全量内容层（Astra 6.2 High）

> **模型锁定**：Astra 6.2 High。**范围锁定**：本任务专注构建 v2.0 全部纯数据表（`src/content/`）与纯 TypeScript 模拟引擎（`src/sim/`）+ 完整 Vitest 单元测试（`src/sim/__tests__/sim.test.ts`）。为确保 `npm.cmd run build` 全程绿色，若因类型升级需要最小化适配 `src/ui/` 或 `src/App.tsx`，只做最小兼容编译即可（完整视觉与新页面重制将由紧随其后的 T008 负责）。严禁修改 `public/art/`，严禁启动 preview 服务或 git commit。

请仔细阅读 `AGENTS.md`、`SPEC.md`、`docs/ROSTER_36.md` 和 `docs/ACTION_CARDS.md`，按以下模块逐一落实（单个文件 ≤ 500 行，TypeScript strict，零 React/DOM 依赖，随机数全走可注入 seed）：

## 1. 内容数据层（`src/content/`）
1. `src/content/assets.ts`：保留 5 大类共 52 个全开放标的（内股12 / 外股12 / 固收12[国债·公司债·ABS·CLO] / 大宗币4 / 藏品房产12[4房·4卡牌·4画作]），为每个标的补充清晰的 **赛道标签 `sector`**（供产业事件精准联动）与 **公司联络人映射**。
2. `src/content/roster.ts`：完整实装 **`docs/ROSTER_36.md` 中的全部 36 位分级人物**（`red: 2, gold: 4, purple: 6, blue: 12, normal: 12`），每人含：`id / name / tier / role / district / portrait('./art/npcs/npc_xxx.png') / encounterPlace / companyAssetId?(20+位兼任具体标的联络人!) / focusStats(侧重培养的1-2项五维) / unlockReq(五维/身价门槛) / passiveDesc / passiveEffect / mailTopic / unlockedCardId?(红/金/紫及核心蓝卡共关联18张专属行动卡)`。
3. `src/content/cards.ts`：完整实装 **54 张行动卡物品图鉴** = **36 张基础核心神卡**（完整落实 `docs/ACTION_CARDS.md` 的 6 档牌型 × 4 大家族：信息透视 / 规则改写 / 盘面干预 / 邮箱与牌局联动）+ **18 张人物解锁专属联名卡**（解锁对应人物后注入扎金花奖池！），每张卡包含 `id / name / tier(1..6) / family('insight'|'rule'|'market'|'social') / scope('target'|'tab'|'global'|'self') / iconGlyph / shortDesc / unlockNpcId?`。
4. `src/content/places.ts`：实装 **6 大上海可交互公共场所**（高级商场 / 沪上名校 / 精致饭店与老茶楼 / 陆家嘴咖啡厅 / 西岸美术馆与古玩市集 / 前滩滨江健身会所，各绑定对应 `./art/scene_*.png`）+ **12 件商场可购买装备**（穿戴/持有永久提升背景/能力/财力/魅力/体力）+ 进修课程与消费服务。
5. `src/content/worldEvents.ts`：实装 **三层程序化金融事件生成器模板库（可组合出 500+ 种不重样真实事件）**：
   - 宏观模板 ≥ 24 个（降息/加息/财政宽松/QE/缩表/贸易战/流动性紧缩/通胀/地缘等，驱动五大类资产系数）
   - 产业模板 ≥ 30 个（覆盖全 12 赛道：政策扶持/关税/集采/减产/信用违约潮/拍卖热潮/楼市政策等）
   - 公司/单品模板 ≥ 18 个（换CEO/大订单/监管罚单/业绩超预期与爆雷/债项下调与违约/卡牌天价/地铁规划等，可动态套用到对应 52 个标的）
6. `src/content/origins.ts`：升级 4 大出身（本地二代 / 张江码农 / 券商牛马 / KTV男模），配置初始 **五维分布（背景/能力/财力/魅力/体力）**、初始自带 2 位普卡熟人、初始现金/房产与月收支。

## 2. 纯模拟引擎层（`src/sim/`）
1. **五维成长系统（`src/sim/stats.ts`）**：
   - `FiveStats = { background, ability, wealth, charm, vitality }`（0–100，含经验积累与穿戴装备加成，自动钳制 0–100）。
   - 计算五维衍生效果（精力上限、佣金/换牌费折扣、融资利率减免、偶遇/套话成功率、人物解锁条件判定）。
2. **三层事件与【邮箱系统】（`src/sim/mail.ts` & `src/sim/worldEvents.ts`）**：
   - 每周/每两周按 seed 生成宏观/产业/公司三层事件（真实注入价格漂移/违约冲击！），并以结构化邮件 `MailItem` 写入 `state.inbox`（分类：`market` / `npc` / `bill`，带 `read: boolean`、可选关联 `assetId`、可选邮件内交互回复选项 `choices`！）。
   - 解锁新人物或收到人物私密情报时自动发送 NPC 邮件，支持 `REPLY_MAIL` 动作产生真实收益/声望/五维/线索！
3. **【随便逛逛】与【行动】引擎（`src/sim/social.ts`）**：
   - `STROLL_PLACE(placeId, activityId)`：消耗精力与金钱在 6 大场所买装备/进修/吃饭回体/锻炼，按场所与五维概率 **偶遇尚未解锁的人物或公司联络人** 并正式加入已结识名单 + 发欢迎邮件！
   - `INTERACT_NPC(npcId, topicIndex)` & `VISIT_COMPANY(assetId)`：与已结识人物或已解锁联络人的公司进行对话调研，按人物侧重提升五维经验 + 亲密度 + 在对话中返回 **高亮关键金融线索**（真实催化/透视该标的或赛道，并同步留档邮箱）！
4. **扎金花 54 卡池 + 3 槽上限 + 弃牌变燃料（`src/sim/poker.ts` & `src/sim/actions.ts`）**：
   - 手牌行动卡物品栏上限严格为 **`3` 张**（`MAX_CARDS = 3`）。
   - 扎金花奖池动态由 `36 张基础卡 + 已解锁人物注入的专属卡` 组成；抽中待选卡时：若未满 3 张直接入槽，若已满 3 张进入 **3 换 1 替换态**（选 1 张旧卡替换，或放弃新卡）。
   - **弃牌燃料机制（`DISCARD_CARD` / 替换弃牌）**：每弃 1 张行动卡自动获得 **`+1` 扎金花免费换牌燃料（`swapFuel`）**，顺子及以上稀有卡弃置额外恢复 `+2` 精力！
   - 完整实现所有 4 大类行动卡真实生效逻辑（信息透视/CLO排雷/宏观天眼、免息杠杆/亏损护盾/房产藏品折价/强制反手/半价捡漏/时间倒流悔单、试盘/小作文点火/做空研报炮/主力护盘锁底/游资连板/联合举牌、邮箱引荐/牌运加成/精力五维成长）！
5. **每月专属结算单（`src/sim/billing.ts`）**：
   - 每月底（第 4 周末）生成完整的 `MonthlyStatement`（明细收入流：薪资/固收月息/房产租金/交易盈亏/偶发收入；明细支出流：生活费/房租/房贷月供/融资融券息/场所与装备消费；净现金流、净资产变动、本月五维增长明细），挂在 `state.pendingStatement` 上等待玩家在月度结算弹窗点击【确认进入下月】并归档至邮箱！
6. **存档升级（`src/sim/storage.ts`）**：升级存档键为 `shanghaitan-v2-core`，支持完整读写与旧档清理。

## 3. 全面单元测试（`src/sim/__tests__/sim.test.ts`）
- 编写 **>= 45 个高质量单元测试**，全面断言：
  - 36 位人物品阶精确分布（红2/金4/紫6/蓝12/普12）与全路径 `./art/npcs/npc_*.png`、54 张行动卡（36 基础 + 18 人物专属）无重复 ID。
  - 五维初始化、经验成长封顶 100、商场购买装备永久加五维。
  - 6 大场所【随便逛逛】偶遇未解锁人物与公司联络人后，才能通过【行动】进行对话与公司调研并获得对应五维成长与真实线索。
  - 三层事件（宏观/产业/公司）可稳定组合产生大量不同事件并真实影响对应标的/赛道价格且写入邮箱。
  - 3 槽行动卡上限、满 3 张 3 换 1 替换、主动弃牌转化 `swapFuel` 与精力返还、以及四大类行动卡实际生效（含做空、护盾、主力锁底、悔单、CLO 排雷等）。
  - 每月底生成完整 `MonthlyStatement`（收支流明细精确对账）并归档至邮箱，完整跑通 824 周零 NaN/Infinity。
- 运行 `npm.cmd run test` 和 `npm.cmd run build`，确保 100% 全部通过且退出码 0！
