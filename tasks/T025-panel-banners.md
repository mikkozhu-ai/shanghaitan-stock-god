# T025 — 生成 3 张行动栏面板像素场景横幅（960×72 真像素）

请严格阅读 `AGENTS.md` 与 `tasks/T022-dock-panels.md` 第 3 节（场景横幅）。

> **铁律**：
> 1. 所有位图必须且只能使用 Codex 内置 `image_gen` 工具生成（遵循 `$CODEX_HOME/skills/.system/imagegen/SKILL.md`）。
> 2. 暗夜陆家嘴像素终端调色板：深墨绿、曜石炭黑、暗鎏金、暖米白、琥珀灯光、牛皮纸棕；**严禁紫色和粉色**；**严禁在画面里画任何文字**。
> 3. 只写 `public/art/banners/` 与 `scripts/pixelize.mjs`（若需加 `--banner` 模式）及 `tmp/banners-raw/`，**严禁触碰 `src/` 或 `tests/`**（避免与并行引擎任务冲突）。

## 必做交付物

1. 在 `scripts/pixelize.mjs` 中扩展 `--banner <input.png> <output.png>`（不破坏现有的单图与 `--sheet` 模式）：
   - 将宽屏原图居中裁切到精确 `40:3`（`960:72`）比例；
   - 以真像素无抗锯齿方式缩放到精确 **`960×72`**（例如按 480×36 像素网格 2× 整数放大为 960×72，或精确 960×72 锐利像素采样，保证细节清晰且充满 16-bit 像素感）；
   - 量化到项目暗夜陆家嘴金融像素调色板（≤ 24~28 色，保留暖金灯光与深墨绿暗部层次，绝对无紫粉）；
   - 输出不透明或 32-bit PNG 至 `public/art/banners/<name>.png`（精确 `960×72`）。

2. 用内置 `image_gen` 生成以下 **3 张**宽横幅像素场景，保存原图至 `tmp/banners-raw/`，后处理输出至 `public/art/banners/`：
   - **`public/art/banners/poker.png`**（牌局）：弄堂牌桌 —— 昏黄老式绿色玻璃/黄铜吊灯下的木方桌、扑克筹码、茶杯与上海老弄堂木窗暗影，横幅右侧为视觉重心（左侧留暗部方便叠标题）。
   - **`public/art/banners/mail.png`**（邮箱）：陆家嘴写字楼深夜窗景，前景木桌右侧有 2008 年翻盖手机、钢笔与鎏金火漆信封，窗外是暗金灯光点点的黄浦江与陆家嘴天际线（无紫粉霓虹！）。
   - **`public/art/banners/profile.png`**（人物）：金融证券档案室 —— 墨绿铁皮档案柜、微开的抽屉、牛皮纸档案袋与黄铜台灯暖光，厚重克制。

3. 自检：
   - 用脚本生成一张纵向三连验收图 `tmp/banners-raw/_banners_review.png` 并调用 `view_image` 实际查看，确认三张图均为精确 `960×72`、构图不畸变、无文字、无紫粉、像素质感与现有像素风完全统一。
   - 不要修改 `src/`，不要执行 `git commit`。
