# T026a — 取消杠杆换卡（ITEM_CARD_DESIGN.md §7.1 & T022 §12.2）

请严格阅读 `AGENTS.md`、`docs/ITEM_CARD_DESIGN.md`（§7 & §7.1）与 `tasks/T022-dock-panels.md`（§12.2 Warning），完成取消杠杆连带的引擎与存档迁移修改。

## 必做要求

1. **卡池替换（保持总计 72 张，各档 9/10/16/16/12/9 不变）**：
   - 从顺子（Tier 3）移除 `double`（2x 免息杠杆），新增：
     - `blockEntry`（**九五折建仓单**，tier `3`，family `'rule'`，scope `'target'`，iconGlyph `'折'`）：`下一笔股票或大宗建仓按现价95折成交，并且免手续费`。
   - 从顺金（Tier 5）移除 `triple`（3x 免息超级杠杆），新增：
     - `sedanChair`（**主力抬轿**，tier `5`，family `'market'`，scope `'target'`，iconGlyph `'轿'`）：`下一笔建仓后，该标的3周内注入12%至18%同向资金（做多加买盘，做空加卖压）`。
   - 同步更新 `src/ui/Visuals.tsx` 的 `shortNames`、`src/ui/Totem.tsx`（如有 `double`/`triple` 映射，替换为 `blockEntry`/`sedanChair`）。

2. **新卡效果实现 (`src/sim/cardEffects.ts` & `src/sim/trading.ts`)**：
   - `blockEntry`：仅适用于股票（`cn`/`global`）或大宗（`comm`）标的，绑定至 `g.perks.blockEntry = id`；下一次在该标的建仓（`trade()`）时自动按 **95 折（factor = 0.95）** 成交且 **免手续费（free = true）**，兑现后清除该 perk。
   - `sedanChair`：仅适用于非 `alt`（或允许 `cn`/`global`/`comm`/`fi` 可交易标的）标的，绑定至 `g.perks.sedanChair = id`；下一次在该标的建仓（`trade()`）时按开仓方向（`side === 'long' ? +1 : -1`）立即为该标的挂载 3 周 `range(g, 0.12, 0.18)` 的同向资金流效果（`addEffect(g, 'sedanChair', id, 3, flow * sign)`），兑现后清除该 perk 并 `report` 公告提示。
   - 删除 `cardEffects.ts` 与相关文件中「`triple` 与 `shield` 互斥」的逻辑（游戏已无杠杆卡，保留 `shield` 的 60% 补偿 + 20% 净资产上限，保留 `floor` 的 -2% 锁底，保留按品质分级燃料回收）。
   - `reverse`（强制反手令）：内部不再按原仓位杠杆倍反手，统一按 **`leverage = 1`**（1 倍杠杆）免手续费反手，符合无杠杆规则。
   - `trade()` 函数签名保持向后兼容，不破坏已有底层测试；老存档里已存在的 2x/3x 杠杆持仓保留至平仓为止。

3. **老存档迁移 (`src/sim/storage.ts`)**：
   - 在读档迁移逻辑中，自动将老存档里的 `'double'` 替换为 `'blockEntry'`，`'triple'` 替换为 `'sedanChair'`，覆盖范围包括：
     - `inventory`
     - `collection`（去重）
     - `pendingCard`
     - `perks`（键名映射）
     - `table.offers`
   - 已有杠杆持仓（`positions[*]`）原样保留至平仓，不强平、不篡改保证金。

4. **测试更新与新增 (`tests/` & `src/sim/__tests__/`)**：
   - 更新受 `double` / `triple` 移除影响的旧测试，新增测试覆盖：
     - `blockEntry` 95 折免手续费建仓兑现；
     - `sedanChair` 做多加正资金流、做空加负资金流（3 周 12%~18%）；
     - `reverse` 固定 1x 反手；
     - **老存档读入迁移测试**：含 `double` / `triple` 物品栏/图鉴/pendingCard/perks 以及已有 2x/3x 杠杆持仓的旧存档读入后，卡牌准确替换为 `blockEntry` / `sedanChair` 且旧杠杆持仓完好保留。
   - 运行 `npm.cmd run test` 与 `npm.cmd run build` 必须 100% 通过；所有文件 ≤ 500 行；不要执行 `git commit`。
