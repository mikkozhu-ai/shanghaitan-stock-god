# 任务单 T014：《上海滩股神》接入 5 首原声 BGM 播放列表与 -14 dB 行规响度衰减（Astra 6.2 High）

> **模型锁定**：Astra 6.2 High。**视觉铁律**：严格保持当前 v2.0 方案四暗金热力矩阵 UI 不变，只做顶栏 BGM 控件的极简衔接；严禁添加任何跳价音效（严格零跳价音效）；不要修改 `public/art/` 或 `public/bgm/*.mp3` 音频源文件，不要启动 preview 服务，不要 git commit。

## 1. 已有 5 首原声 MP3（均已下载至 `public/bgm/`）
1. `./bgm/01-dashanghai.mp3` — **大上海**
2. `./bgm/02-jufuchang.mp3` — **巨富长**
3. `./bgm/03-rooftop.mp3` — **Rooftop**
4. `./bgm/04-recovery.mp3` — **走出危机**
5. `./bgm/05-bund-elegy.mp3` — **外滩之殇**

## 2. 音频引擎升级（`src/audio/bgm.ts` + `vite.config.ts`）
1. **`vite.config.ts`**：将 `__HAS_BGM__` 改为检测 `public/bgm/` 下是否存在至少 1 个 `.mp3` 文件（确保 5 首均被自动识别）。
2. **`src/audio/bgm.ts`**：
   - 导出完整的 5 首曲目表 `BGM_TRACKS`（含 `id`、`title`、`src`）。
   - **严格按游戏音频行规做 `-14 dB` 衰减**：
     - `export const BGM_ATTENUATION_DB = -14`
     - `export const BGM_TARGET_VOLUME = Number(Math.pow(10, BGM_ATTENUATION_DB / 20).toFixed(4))`（约 **`0.1995` ≈ 20% 线性增益**，比满刻度足足降低 `14 dB`，沉稳耐听绝不吵闹！）。
   - **柔和淡入**：每次开始播放或切歌时从 `0` 在约 `700ms` 内平滑渐增至 `BGM_TARGET_VOLUME`（使用安全计时器，切换或静音时立即清理计时器防泄漏）。
   - **5 首自动无缝循环**：监听 `ended` 事件自动切到下一首并循环；提供 `playBgm()`、`muteBgm()`、`nextBgmTrack()`、`currentBgmTrack()` 与订阅/状态回调，方便 UI 同步显示当前曲名。
   - 播放失败（例如浏览器未手势激活）静默捕获返回 `false`，绝不抛未处理异常或控制台报错。
   - **零跳价音效铁律**：绝不引入任何 tick/价格跳动/警报音效。

## 3. UI 与交互衔接（`src/App.tsx` + `src/ui/Terminal.tsx` + `src/styles/`）
- **首击自动启播（遵循浏览器策略）**：玩家在开屏点击「入场开盘 / 继续存档」进入盘面时，若未手动静音（记于 `localStorage`，默认开启），自动开启 BGM 播放（温和 `-14 dB` 淡入）。
- **顶栏紧凑音乐控制**：保持 v2.0 顶栏干净克制，原有 `BGM` 开关旁增加一枚极简紧凑的切歌按钮（如 `♪ 大上海` 或 `BGM` + `⏭` 切歌，悬停 `title` 显示完整曲名与 `-14 dB` 提示），确保在 `844×390` 手机横屏和 `1280×720` 桌面宽屏下均 **零换行、零挤压、零溢出**！

## 4. 验收要求
- 新增/更新单元测试覆盖 `BGM_TRACKS`（5 首）、`BGM_ATTENUATION_DB === -14`、`BGM_TARGET_VOLUME` 严格位于 `0.15 ~ 0.25`（即 `-16 dB ~ -12 dB` 区间）、`nextBgmTrack` 循环逻辑与顶栏渲染。
- 运行 `npm.cmd run test` 与 `npm.cmd run build`，确保 **100% 全部测试通过且构建退出码 0**，单个源文件 ≤ 500 行。
