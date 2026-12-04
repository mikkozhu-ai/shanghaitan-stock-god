# T023 — 72张行动卡引擎、扎金花新规、牌运保底与平衡修正

请严格阅读 `AGENTS.md` 和 `docs/ITEM_CARD_DESIGN.md`（尤其是第 3、4、5、6、7、8 节），并在 `src/content/`、`src/sim/` 与 `tests/` 中完整落地模拟引擎层升级（UI 表现演出将由紧随其后的 T025 任务负责，但请保持现有 UI 编译 100% 通过）。

## 必做要求

### 1. 扩充卡池（54 → 72 张）与 `art` 字段
- 在 `src/content/cards.ts`（若超过 500 行则按品质拆为 `src/content/cards/tier1.ts` .. `tier6.ts` + `src/content/cards.ts` 汇总导出，保证每个单文件 ≤ 500 行）：
  - 为卡牌类型增加 `art?: string`（默认指向 `./art/items/${id}.png`，同时导出 `src/content/itemArt.ts` 记录当前已生成立绘的 ID 集合 `READY_ITEM_ART: ReadonlySet<ItemId>`，目前先填入 `['coffee', 'letter', 'takeover']`；后续批产再追加，防止未生成图片导致 404）。
  - 保留全部 54 张现有卡，**新增第 6 节指定的全部 18 张卡**（每档 3 张，不加时间回溯读档卡，豹子 3 张是 `godMode`、`bankerSeat`、`goldSeat`）：
    - 散牌（Tier 1）：`gossip`（茶水间传闻 / insight / target）、`stopNote`（止损便签 / rule / target）、`morningPaper`（盘前早报 / insight / global）
    - 对子（Tier 2）：`pairTrade`（配对交易单 / insight / tab）、`nightShift`（夜盘加班券 / rule / global）、`pokerDinner`（牌友饭局 / social / self）
    - 顺子（Tier 3）：`trendRider`（顺势加仓令 / rule / target）、`dayTrade`（做 T 草稿 / rule / target）、`swapDesk`（利率互换单 / market / tab）
    - 金花（Tier 4）：`gridBot`（网格机器人 / rule / target）、`marginWaiver`（保证金豁免函 / rule / global）、`copyTrade`（镜像跟单 / social / self）
    - 顺金（Tier 5）：`northbound`（北向资金专线 / market / tab）、`blackSwan`（黑天鹅期权 / rule / global）、`cardSharp`（牌桌老千 / social / self）
    - 豹子（Tier 6）：`godMode`（股神附体 / rule / global）、`bankerSeat`（大庄家坐庄 / market / target）、`goldSeat`（陆家嘴 001 席位 / rule / self）
  - 确认所有统计/图鉴总数引用动态使用 `cards.length`（现在为 72）。

### 2. 扎金花三条新规 + 牌运保底 (`src/sim/poker.ts` + `src/sim/model.ts` + `src/sim/storage.ts`)
- **花色定家族** (`dominantSuit(hand)` / `suitToFamily(suit)`):
  - `♦` → `'insight'`、`♣` → `'rule'`、`♥` → `'social'`、`♠` → `'market'`。
  - 手牌 3 张中出现次数最多的花色为主花色；若 3 张花色互不相同（散牌或三花对子/顺子），取点数最大那张牌的花色（若并列最高点则取 `♠ > ♥ > ♣ > ♦`）。
  - `reveal(g)` 翻出的 3 张选项中：**2 张**优先来自该主花色对应的家族（同品质，不重复），**1 张**从同品质其余卡中随机抽取（若对应家族不足 2 张，则用同品质剩余卡补齐）。
  - 在 `Table` 上记录 `dominantSuit?: Suit`、`dominantFamily?: Family`、`offerTiers?: number[]`（方便 UI 渲染保底金花卡背与演出）。
- **豹子三选二**:
  - 当最终 `tier === 6`（豹子）时，`table.picksRemaining = 2`（其它牌型为 `1`），`table.pickedIndices: number[] = []`。
  - `collect(g, index)` 忽略已选过的 `index`；领取后 `picksRemaining--`，若 `picksRemaining > 0` 则保留 `g.table` 让玩家再选第 2 张；若背包已满设 `g.pendingCard = card`，玩家 `replaceCard` 完成后若 `g.table && g.table.picksRemaining > 0` 继续停留在选卡状态，否则关闭牌桌。
- **牌运保底（怜悯计数）**:
  - 在 `Game` 增加 `pityHighCards: number`（连续散牌局数）与 `pityNoFlush: number`（连续未出金花及以上局数），并在 `storage.ts` 兼容旧存档（默认 0）。
  - **连续 4 局散牌**（`g.pityHighCards >= 4`）：下一局开桌自动享受保底对子（发牌及换牌均不低于对子，类似 `lucky`，可在 `table` 标记 `pityPair: boolean`）。
  - **连续 12 局没出金花**（`g.pityNoFlush >= 12`）：下一局 `reveal` 时若当前牌型 `< 4`，将 3 张选项中的至少 1 张升级为 **金花（tier 4）**（并在 `table.pityFlushUpgraded = true` 标记），且优先沿用主花色家族！
  - `reveal` 结算后更新计数：若牌型 `>= 2` 则 `pityHighCards = 0` 否则 `pityHighCards++`；若牌型 `>= 4` 或触发了金花保底升级则 `pityNoFlush = 0` 否则 `pityNoFlush++`。
- **牌桌老千 (`cardSharp`) 支持**:
  - `Game` 增加 `cardSharpHands: number`（使用 `cardSharp` 卡后 `+3`）。
  - 开桌时若 `g.cardSharpHands > 0`，`g.cardSharpHands--` 并设 `table.sharpSwaps = 1`。
  - 新增 `swapSpecific(g, index: number, targetCard: Card)`（通过 `state.ts` action `{ type: 'SWAP_SPECIFIC', index, card }` 调用）：当 `table.sharpSwaps > 0` 且 `targetCard` 在 `table.remaining` 中、且符合保底对子约束时，将 `hand[index]` 换为指定牌（消耗 1 次 `sharpSwaps` 与 1 次 `swaps`，免费不收换牌费）。

### 3. 完整实现 18 张新卡效果 (`src/sim/cardEffects.ts`, `src/sim/market.ts`, `src/sim/trading.ts`, `src/sim/billing.ts`, `src/sim/state.ts`)
每张卡都必须有清晰、可测、无副作用的引擎实现：
1. `gossip`（茶水间传闻）：读取标的 2 周真实预测方向，以 **60% 概率如实显示、40% 概率故意反向显示**（使用可注入 `g.rng`，不在文案里暴露真假！），写入 `quote.insight` 与 `g.insights`。
2. `stopNote`（止损便签）：要求当前标的有持仓；为该持仓挂上 4 周（`4 * TICKS`）的 `-8%` 自动止损标记，在每次行情 tick 刷新后检查若相对开仓价/激活基准浮亏达到 `-8%`（多空均按盈亏比 `profit(p, price) / (p.entry * p.qty) <= -0.08`），立即自动平仓并 `report` 提示。
3. `morningPaper`（盘前早报）：扫描未来 1 个交易日（若本周末则含下周初）即将触发的下一条宏观或行业 `WorldEvent`，提前把标题（仅标题、不剧透涨跌数值）发送到信箱与公告。若近期无事件则如实告知“明日暂无重大宏观/行业日程”。
4. `pairTrade`（配对交易单）：支持传入第二个同页签标的 ID（`extraTargetId?: string`；若未传则自动取同页签除当前外的下一只标的），比较两只标的未来 2 周真实预测收益，在双方 `insight` 与公告中揭示谁强谁弱（不暴露精确百分比）。
5. `nightShift`（夜盘加班券）：立即精力 `+2`（上限 `maxEnergy(g)`），并挂上效果使当前日/今晚夜盘的外股（`global`）和大宗（`comm`）交易免手续费（直至下一次日盘开盘）。
6. `pokerDinner`（牌友饭局）：`g.nextFreeSwaps += 2`。
7. `trendRider`（顺势加仓令）：要求当前标的有持仓；挂上本周有效标记，本周结束结算（周末）时若该持仓本周收涨（按持仓方向盈利），若可用现金足够则自动按当前账户现金的 25% 同向加仓一次（1x 杠杆）。
8. `dayTrade`（做 T 草稿）：指定标的当日（至本日盘/夜盘结束）最多 **3 次**平仓再开仓全部免交易费（记录当日剩余免费回转次数）。
9. `swapDesk`（利率互换单）：固收页（`fi`）全部标的 4 周票息 `+50%`（通过效果在 `billing.ts` / 票息计算中生效）。
10. `gridBot`（网格机器人）：指定标的 4 周内记录锚点价；每次 tick 价格相对锚点跌 ≥ 3% 时自动按可用现金 10% 做多买入 1 笔并重置锚点；涨 ≥ 3% 且有多头持仓时自动卖出 10% 仓位并重置锚点（避免同一 tick 反复触发）。
11. `marginWaiver`（保证金豁免函）：8 周内免除下一次强制平仓（在 `checkMargins` 触发强平时，若有此效果则消耗 1 次，不强平并把保证金线临时保护到下个交易日/或补足避免连续强平，同时 `report` 通知）。
12. `copyTrade`（镜像跟单）：要求至少已解锁 1 位金卡或红卡人物；选定（或自动匹配亲密度最高的）已解锁金/红卡人物，为玩家绑定其专精赛道的 1 只代表标的，披露并跟踪其未来 2 周持仓方向（多/空）并给出同步线索与轻度收益共振。
13. `northbound`（北向资金专线）：内股页（`cn`）全部 12 只标的 2 周注入 `+5%~+8%` 买盘。
14. `blackSwan`（黑天鹅期权，双刃）：立即扣除当前现金 10% 作为期权费（现金不足 `1000` 时不可用），挂上 4 周（4 周滚动）监控：若未来 4 周内任意一个大类（`cn`/`global`/`fi`/`comm`/`alt`）单周涨跌幅 `< -8%`，立即赔付 **10 倍期权费**并结算完成；4 周到期未触发则期权作废（已付现金不退）。
15. `cardSharp`（牌桌老千）：`g.cardSharpHands += 3`，之后 3 局每局可指定换入 1 张牌。
16. `godMode`（股神附体）：标记未来 5 个交易日（`5 * BARS_PER_DAY` ticks）内新开的仓位带有 `godMode: true`；这些仓位平仓时若盈利则盈利 `×2`，若亏损则按正常 1× 计算！
17. `bankerSeat`（大庄家坐庄，双刃）：指定 1 只股票（`cn` 或 `global`），启动 8 周坐庄计划 `g.bankerPlan`：每周初（含激活当周）产生 `g.pendingBanker` 让玩家选择 `'up'`（本周注入 `+6%~+10%`）或 `'down'`（本周注入 `-6%~-10%`），通过 action `{ type: 'BANKER_CHOICE', direction: 'up' | 'down' }` 提交；8 周全部结束后，若期间累计人为推涨幅度为正（或价格高于坐庄起始价），在随后 2 周自动注入负向效果回吐一半涨幅！
18. `goldSeat`（陆家嘴 001 席位）：使用后转为**永久被动**（加入 `g.permanentPassives` 或复用 `hasPassive(g, 'goldSeat')` 机制！）：本局之后所有交易手续费 `-50%`，且每月 1 日（月结新月重置时）额外获得 `+1` 次免费牌局。

### 4. 第 7 节平衡修正（必须全部落实）
1. **全仓熔断护盾 (`shield`)**：补偿比例从 100% 改为 **60%**；且整次护盾期间累计补偿总额上限 = **激活时净资产的 20%**（在 `Game` 或效果里记录剩余额度）。
2. **主力护盘锁底 (`floor`)**：周跌幅锁底从 `0%` 改为 **-2%**（允许最多跌 2%，不再“只涨不跌”）。
3. **3x 免息超级杠杆 (`triple`) 与 全仓熔断护盾 (`shield`) 互斥**：
   - 使用 `shield` 时自动取消已生效的 `triple` 权益/放宽强平线效果并公告提示；
   - 使用 `triple` 时自动终止正在生效的 `shield` 效果并清除其护盾保护并公告提示。
4. **回收道具燃料按品质分级 (`recycle` in `src/sim/actions.ts`)**：
   - 散牌（tier 1）：`+1` 换牌燃料
   - 对子~金花（tier 2~4）：`+2` 换牌燃料
   - 顺金~豹子（tier 5~6）：`+3` 换牌燃料
   - 保留顺子及以上 `+2` 精力。同时更新 `CardDialogs.tsx` 中弃牌/替换按钮上的燃料文案显示准确数值。

### 5. 单元测试与 10 万局蒙特卡洛验证 (`tests/`)
- 新增 `tests/itemCardsV2.test.ts`：
  - 验证卡池总数为 72 张，所有 ID 唯一，6 档各为 `9 / 10 / 16 / 16 / 12 / 9` 张；
  - 固定 seed 验证：花色定家族（2/3 来自主花色家族）、豹子三选二（含背包满替换恢复第二选）、牌运保底（连 4 散牌出对子、连 12 无金花保底金花）、牌桌老千指定换牌；
  - 逐一覆盖 18 张新卡核心效果（含 `gossip` 60% 概率统计、`blackSwan` 双刃赔付/归零、`godMode` 盈×2亏×1、`bankerSeat` 8 周选方向与回吐一半涨幅、`goldSeat` 永久半佣与月免费牌局、`stopNote` -8% 止损、`gridBot` ±3% 自动交易等）；
  - 验证第 7 节 4 项平衡修正（shield 60%+20%上限、floor -2%、triple/shield 互斥、recycle 分级燃料）。
- 新增 `tests/pokerMonteCarlo.test.ts`：
  - 跑 **100,000 局**蒙特卡洛模拟，统计 **0 次换牌、1 次换牌、3 次换牌** 三个场景下「对子及以上 / 金花及以上 / 豹子或顺金」的实际出货率，断言落在 `ITEM_CARD_DESIGN.md` 第 3.2 节目标区间内（±30% 内），并在测试日志中打印清晰统计表。

## 纪律与验收
- 所有修改文件单文件 ≤ 500 行；TypeScript strict；不碰 `public/art/` 和 `scripts/`。
- 运行 `npm.cmd run test` 与 `npm.cmd run build` 必须 100% 通过。
- 不要启动常驻 preview 服务，不要执行 `git commit`。
