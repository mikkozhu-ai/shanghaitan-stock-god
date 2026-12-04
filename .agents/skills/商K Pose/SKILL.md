---
name: 商K Pose
description: >-
  《上海滩股神》商K 陪侍立绘标准 Pose 参考图库与批量生成工作流。当用户要求为商K陪侍角色（female_01 ~ female_50）
  按标准商K姿势生成限定像素立绘时激活本 Skill。
---

# 商K Pose — 商K陪侍姿势参考库与 Codex Astra 6.2 High 批量生成规范

本 Skill 收录了《上海滩股神》商K陪侍的 **10 套标准动态 Pose 参考图**（存放于 `./resources/`），并配套了可直接调用本机 **Codex CLI (`gpt-6.2-astra` + `model_reasoning_effort="high"`) 内置 `image_gen`** 的批量生成脚本。

## 1. 标准 Pose 目录（`./resources/`）

| 编号 | 参考图路径 | 姿势说明 |
| :--- | :--- | :--- |
| `pose_01` | [pose_01.jpg](./resources/pose_01.jpg) | 侧身单手举头翘脚（经典 S 曲线侧姿） |
| `pose_02` | [pose_02.jpg](./resources/pose_02.jpg) | 正面双手上举交叉腿（高挑伸展站姿） |
| `pose_03` | [pose_03.jpg](./resources/pose_03.jpg) | 跪坐微提胸前（柔和正视坐姿） |
| `pose_04` | [pose_04.jpg](./resources/pose_04.jpg) | 站姿前倾扶腿（前倾视角焦点） |
| `pose_05` | [pose_05.jpg](./resources/pose_05.jpg) | 四肢撑地猫伸展抬头（曲线抬头视角） |
| `pose_06` | [pose_06.jpg](./resources/pose_06.jpg) | 仰卧双腿高举交叉（俏皮高举长腿） |
| `pose_07` | [pose_07.jpg](./resources/pose_07.jpg) | 侧身抬手撩发扶胯（侧三分之四腰胯线） |
| `pose_08` | [pose_08.jpg](./resources/pose_08.jpg) | 俯卧托腮翘腿（慵懒托腮横卧姿） |
| `pose_09` | [pose_09.jpg](./resources/pose_09.jpg) | 站姿双手轻托侧腰（经典正面重心站姿） |
| `pose_10` | [pose_10.jpg](./resources/pose_10.jpg) | 抱膝微歪头坐姿（附赠参考） |

## 2. 生成铁律（不可违背）

1. **模型与工具锁定**：必须调用本机 `codex.cmd exec -m gpt-6.2-astra -c model_reasoning_effort="high" -s workspace-write --ephemeral`，遵循 `C:\Users\mikko\.codex\skills\.system\imagegen\SKILL.md` 使用内置 `image_gen`。
2. **双图输入规则**：
   - **Image 1（角色与穿搭锁）**：使用角色的限定穿搭立绘 `public/art/hostess_alt/<id>.png`（或指定的穿搭基准图），严格锁定其脸型、发色发型、配饰、纹身、完整着装与 `1px` 深色描边 + `2~3` 阶干净平涂高精像素风。
   - **Image 2（纯姿势锁）**：使用 `./resources/pose_XX.jpg`，**仅参考身体姿态与镜头角度**；严禁复制参考图中的背景、床具、水印或任何裸露/内衣内容，角色必须保持 Image 1 的完整着装。
3. **规格校验**：输出统一保存至 `public/art/hostess_poses/<id>_pose_XX.png`，精确 `998×1331`、`Format32bppArgb`、四角 `alpha=0` 纯透明底（无背景/无文字/无水印）。

## 3. 一键批量生成命令

生成指定角色（默认跑 `pose_01` ~ `pose_09`，已存在的合规 PNG 自动跳过支持断点续跑）：

```powershell
# 为 female_02 ~ female_10 生成全部 9 个标准 Pose（5 路并发）
node ".agents/skills/商K Pose/scripts/generate_poses.mjs" --concurrency=5 female_02 female_03 female_04 female_05 female_06 female_07 female_08 female_09 female_10

# 若需包含 pose_10（抱膝坐姿），追加 --include10
node ".agents/skills/商K Pose/scripts/generate_poses.mjs" --include10 female_01
```

## 4. 验收检查

生成完成后执行透明通道与尺寸校验，确保全部输出为 `998×1331` `Format32bppArgb` 且四角 `alpha=0`。
