# 任务单 T004：接入 5 张上海实景高精像素背景（Astra 6.2 High）

T003 已在 `public/art/` 中新生成 4 张精确 16:9 的上海地标高精像素夜景，现在 `public/art/` 共有 **5 张上海地标像素场景**：
- `./art/scene_bund_road.png`（外滩 · 中山东一路马路视角，默认主视觉！）
- `./art/scene_wutong_street.png`（浦西梧桐区雨夜街景）
- `./art/scene_jingan_temple.png`（静安寺 · 南京西路商圈）
- `./art/scene_qiantan_night.png`（浦东前滩国际商务区）
- `./art/scene_lujiazui_night.png`（陆家嘴江堤夜景）

请完成以下小范围高质感接入（遵循 `AGENTS.md`，纯游戏名仍只写 `上海滩股神`，不要添加副标题，单个文件 ≤ 500 行）：
1. **开屏页 `src/ui/Entry.tsx` 与样式**：
   - 将开屏默认主背景切换为 `./art/scene_bund_road.png`（更符合真实浦西中山东一路马路地理结构）。
   - 在左侧夜景画幅角落增加一排克制的像素地标切换胶囊（`外滩` / `梧桐区` / `静安寺` / `前滩` / `陆家嘴`），玩家可一键切换欣赏 5 张上海实景夜景，同时左下/左上地标文字同步更新为对应真实上海地标名。
2. **意外事件实景插画 `src/content/events.ts` 与事件弹窗**：
   - 为 `CityEvent` 增加 `scene` 字段（从上述 5 张 `./art/scene_*.png` 中按事件地点合理匹配：如衡山路/里弄/弄堂/淮海路配 `scene_wutong_street.png`，朵云轩/老西门/图书馆/虹桥配 `scene_jingan_temple.png`，外滩/夜渡浦江配 `scene_bund_road.png`，国金/张江/洋山港/西岸/陆家嘴配 `scene_qiantan_night.png` 或 `scene_lujiazui_night.png`）。
   - 在弹出意外事件弹窗时，在标题下方展示对应的 16:9 像素实景横幅（高度克制适配横屏 844×390 与 1280×720，不撑爆弹窗）。
3. **选型页 `public/studio.html`**：
   - 在“② 像素美术检视”页签中完整展示全部 5 张上海地标像素背景（默认大图显示 `scene_bund_road.png`，支持点击 5 张缩略图切换检视），确保无 `.jpg` 遗留引用。
4. **自检**：运行 `npm.cmd run test` 和 `npm.cmd run build`，确保所有测试通过且构建退出码 0（不要启动 preview 服务、不要打包 APK、不要 git commit）。
