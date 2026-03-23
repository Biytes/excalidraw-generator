# Excalidraw Composition Engine — Agent 知识

## 项目定位

AI-first 的 Excalidraw 图表工具库。两条路径：
- **路径 A**：30 行 JSON config → 模板 generator → .excalidraw（12 种模板，省 token）
- **路径 B**：Node 脚本用原子/组件自由组装 → .excalidraw（任意图表，最灵活）

AI 读 SKILL.md → 判断用哪条路径 → 生成 .excalidraw → 渲染 PNG。

## 架构

```
lib/elements.js     ← 元素工厂：9 个图形构造函数 + 工具函数（JSON 序列化便利层）
lib/components.js   ← 复合组件：17 个（card, titleBlock, cylinder, cloud...）
lib/position.js     ← 相对定位：below/rightOf/anchor/distribute/stack/grid（消除手动坐标）
lib/topology.js     ← 连线拓扑：fanOut/fanIn/chain/bus/tree/bidir（消除独立箭头反模式）
lib/layout.js       ← 声明式布局引擎（gridPlace + timePlace + A* 路由，Path B 专用，暂无 generator 使用）
lib/organic.js      ← 自然化（jitter, roughnessVar，通过 config.organic 在 MCP pipeline 中启用）
lib/palettes.js     ← 21 套配色主题
lib/cli.js          ← CLI 模板（12 个 generator 共享 runGenerator）
generators/*.js     ← 12 个模板生成器（gantt/timeline/flowchart/...）
configs/*.json      ← JSON config 驱动生成器
scripts/            ← 验证 + 资产管理
render/             ← Playwright 渲染器
```

**能力边界说清楚**：
- elements.js 不是"原子化组合引擎"，是 Excalidraw JSON 的构造函数（带默认值的工厂）
- position.js 提供相对定位，但不是约束求解（不会自动布局，只是消除手算坐标）
- topology.js 提供连线策略模板（fanOut 等），Path B 专用。generators 暂不使用（各自内置连线逻辑）
- layout.js 是独立的声明式布局引擎（2400 行，含 A* 路由），Path B 专用。暂无 generator 使用
- position.js 被 stepper/matrix 使用，其余 generator 仍用手动坐标
- organic.js 通过 MCP pipeline 的 config.organic 启用，对所有 generator 生效
- 主要使用路径是 MCP → 12 模板 → 配置驱动，自定义脚本（Path B）可用 layout.js/topology.js 等高级 API

### 数据流

```
路径 A: configs/<type>/*.json → generators/<type>.js → output/excalidraw/*.excalidraw → render → output/png/*.png
路径 B: AI 写 Node 脚本 → require lib/elements + lib/components → .excalidraw → render → PNG
```

## 文档结构

| 文件 | 内容 | 何时读 |
|------|------|--------|
| `SKILL.md` | AI 入口：决策树 + 快速总览 | 每次任务开始 |
| `docs/generators.md` | 12 种模板的完整 config 规格 | 走路径 A 时 |
| `docs/atoms.md` | 元素工厂 + 组件 + position + topology API 参考 | 走路径 B 时 |
| `docs/design.md` | 设计思维：8 视觉模式 + 3 设计原则 | 需要选图表类型 / 设计布局时 |
| `docs/flowchart-capabilities.md` | flowchart 功能清单 + 验证矩阵 | 开发/验证 flowchart 能力时 |
| `docs/gantt-capabilities.md` | gantt 功能清单 + 验证矩阵 | 开发/验证 gantt 能力时 |
| `docs/generator-capabilities.md` | 其余 10 个 generator 功能总览 | 开发/验证其他 generator 时 |
| `references/` | excalidraw-diagram 迁入的参考文件（已被原子层替代） | 调试 Excalidraw JSON 底层结构时 |

## 12 个 Generator

| 类型 | 生成器 | 复杂度 | 说明 |
|------|--------|--------|------|
| gantt | gantt.js (~730行) | 最高 | Basic/Advanced 两层，ctx 模式 |
| timeline | timeline.js | 中等 | 阶段条 + 里程碑 |
| flowchart | flowchart.js | 中等 | 支持 diamond 决策节点 |
| layered | layered.js | 中等 | 支持 sublayers |
| barchart | barchart.js | 简单 | 柱状图 |
| mindmap | mindmap.js | 中等 | Bezier 曲线连线 |
| milestone | milestone.js | 简单 | 里程碑时间线 |
| stepper | stepper.js | 中等 | 步骤条 + 进度 |
| cardgrid | cardgrid.js | 中等 | 卡片网格 |
| matrix | matrix.js | 简单 | 2x2 矩阵 |
| table | table.js | 简单 | 对比表格 |
| profile | profile.js | 中等 | 复合信息图（混排多 section） |

## 关键设计决策

1. **一个生成器一个文件** — 不拆太细，每个 generator ~150-580 行
2. **共享原子层** — lib/elements.js 所有元素工厂、颜色预设（含 bgLight）、style/theme
3. **渐进式 config** — 最简 5 行出图，高级特性按需加字段
4. **统一组件返回格式** — `{ elements, bounds: { x, y, w, h }, groupId }`
5. **style 切换** — `setStyle('sketch'/'formal')` 控制 roughness/fontFamily/roundness
6. **theme 切换** — `setTheme('light'/'dark')`，COLORS_LIGHT/COLORS_DARK 双色板
7. **colorTheme 配色** — `setColorTheme('pastel')` 切换 21 套配色方案，所有 generator 零改动。config 加 `"colorTheme": "pastel"` 即可。色板定义在 `lib/palettes.js`
8. **AI 梳理流程** — 用户不写 JSON，AI 从需求中提取结构化数据写 config
8. **组合规则** — phases + groupBackgrounds 冲突；columnLabelAlign:right 搭配 axisExtend+phasePlacement:columns
9. **line() bg 支持** — 填充多边形（hexagon/parallelogram）的基础
10. **cubicBezier/sCurvePoints 共享** — 从 mindmap 提取到 elements.js，curvedArrow 复用

## 变更纪律

**每次改 layout-render.js / layout.js / node-types / generators 后，必须同步：**
1. `./scripts/verify-all.sh` — E2E 全量验证（12 generator + 90 excalidraw + PNG 检查）
2. 渲染受影响的 PNG：`cd render && uv run python render_excalidraw.py ...`
3. **新增/删除 case → 更新 `output/gallery.html` 的 `layoutTestFiles` 数组**
4. 更新功能清单：`docs/flowchart-capabilities.md` / `docs/gantt-capabilities.md` / `docs/generator-capabilities.md`

不做第 3 步 = gallery 和实际产出不同步，下次看 gallery 会困惑。
**铁律：新增/修改任何图表 → 必须同步更新 gallery.html，不需要用户提醒。**

**新增 generator/原子/组件 → 必须同步（guard-check 会强制检查）：**
1. `lib/validate.js` — 加入 config 校验规则
2. `lib/validate-output.js` — 加入 fidelity check 规则
3. `SKILL.md` — 加入 Quick Start 最小示例
4. `docs/atoms.md` 或 capabilities doc — 加入 API/功能说明
5. `gallery.html` — 加入示例
6. `./scripts/verify-all.sh` — 确认全绿（含 guard-check）

### E2E 验证脚本

```bash
./scripts/verify-all.sh          # 全量验证（生成 + 检查 + guard，不渲染）
./scripts/verify-all.sh --render # 全量验证 + 重新渲染所有 PNG
./scripts/verify-all.sh --quick  # 仅生成，静默检查
```

验证 4 步：layout-render.js 路由测试 → 12 generator 全量生成（含 config 校验 + fidelity/quality 检查） → PNG 完整性检查 → guard-check 同步检查。

### 回归检测

```bash
./scripts/regression-test.sh          # 重新生成 + 对比 baseline
./scripts/regression-test.sh --init   # 初始化/更新 baseline
```

## 隐式依赖

- **渲染器**：`render/render_excalidraw.py`（Playwright chromium）
- **运行时**：只需 Node.js，无 npm 依赖
- **render.sh**：一键生成 + 渲染，`cd render && uv run python render_excalidraw.py`

## 问题解决策略：不越级原则

**核心思路**：先看产出能不能通过调整满足需求，再考虑改引擎代码。

视觉问题的本质是"用户看到的图不对"。解决路径有多层，每层成本和爆炸半径不同：

| 层级 | 手段 | 成本 | 爆炸半径 | 什么时候升级到下一层 |
|------|------|------|----------|---------------------|
| 0 | 不画图（文字/表格够了） | 0 | 0 | 文字说不清结构/关系 |
| 1 | 调布局（挪节点 col/row） | 改 1 行 config | 只影响这张图 | 拓扑关系不允许挪 |
| 2 | 加路由提示（toPort/fromPort/颜色） | 改 2-3 行 config | 只影响这张图 | 引擎路由本身有缺陷 |
| 3 | 改引擎代码（layout.js/node-types） | 写 50+ 行 | 影响所有图 | — |

**约束：不越级。** 每一层的手段穷尽后，才进入下一层。

典型案例：
- flow-microservice 红色箭头重叠 → **层级 1 解决**：把 service 和 topic 交错排列，箭头自然分离，不需要改路由代码
- flow-etl 5 个箭头方向错 → **层级 3 解决**：同轴端口的 L-bend 末段方向系统性错误，config 改不了，必须加 checkSameAxisZBend

**判断方法**：看到视觉问题，先问"挪一下节点能不能解决？" → 不能再问"加个端口提示能不能解决？" → 都不行才动代码。

## 视觉问题迭代循环

发现问题 → 判断层级 → 用该层手段修复 → 渲染验证 → 不行升级到下一层 → 渲染验证 → 沉淀（config 技巧回 cases.md，代码能力回踩坑记录）

详见 `lib/layout-cases.md` 末尾「视觉问题迭代方法论」。

## 踩坑记录

- Excalidraw 元素 z-order 按数组顺序，后画的在上面 — subtasks 时间重叠会互相遮挡
- bar 文字溢出：自动缩小到 9px → 仍溢出用 shortName → 全名 8px 标注在上方
- 暗黑模式文字要够亮：muted=#90a0b0, label=#d0d8e0, done text=#e9ecef
- mindmap 文本居中：textH 要用 `Math.ceil(fontSize * 1.25)` 不能写死 16
- mindmap 连线：3 段折线太硬，改为 12 点采样的 cubic bezier S 曲线
- dark 模式 group 背景无意义（groupBgEven #222 vs bg #191919 差距太小，opacity 30 后不可见）
- phases + groupBackgrounds 冲突：phase 自带半透明背景，叠 group 背景会颜色变脏
- groupBackgrounds 默认行为：undefined = 不渲染（`!gbConfig` return），必须显式设 true 或数组才启用
- 月份竖虚线用硬编码颜色（light:#c0c0c0, dark:#555），themeColor('grid') 太淡看不见
- barPad 相邻检测：只有 end===start（同一天）才去 pad，差 1 天的保留间隙反映真实时间
- **箭头端点 gap 必须 ≥ 8**：Excalidraw arrowhead 约 10px，gap<8 箭头底座会视觉穿入节点。defaultGetPort gap=8（2026-03-19 修复）
- **perpendicular Z-bend fracs 必须从小值开始**：colGap 通常 50-70px，dx 可达 500+。fracs 0.15*500=75px 会越过中间节点撞障碍。正确做法：fracs 从 0.05 开始（2026-03-20）
- **Excalidraw arrow 支持多段点**：`points: [[0,0],[x1,y1],[x2,y2],...,[xn,yn]]` 均支持，5 点路径（4 段折线）渲染正常，无需特殊处理
- **箭头方向由末段决定**：excalidraw arrowhead 朝末段方向。同轴端口（都 V/都 H）的 L-bend 末段必然在另一轴 → 箭头方向错。解法：same-axis Z-bend（3 段，首尾段都在端口轴上）（2026-03-20）
- **写了检测函数但没接上 = 摆设**：segmentsIntersect() 在 validate-output.js 里写好了但没调用，等于不存在。验证代码必须接入管线才有价值（2026-03-21）
- **group.color 必须向下继承**：用户在 group 上设 color 期望该组所有 task 都用这个颜色。renderBar 之前只看 task.status/task.color，fallback 到 'active'（绿色）→ 全部绿色。修复：renderBar 加 groupColor 参数（2026-03-21）
- **同组 task 时间重叠必须自动拆行**：没有 row 字段时所有 task 画在同一行，重叠直接遮挡。修复：贪心分行算法 — 每个 task 放入第一个不冲突的行（2026-03-21）
- **默认 legend 不能硬编码 Done/Active/Pending**：没有 config.legend 时应该从 group color 或 task status 自动推断，不是用无关的默认值（2026-03-21）
- **近距离日期标签会挤在一起**：3/31 和 4/1 在时间轴上几乎同像素但渲染成两个标签。修复：按 x 排序后，像素距离 < 25px 的合并为一个（保留分割节点日期）（2026-03-21）
- **today 是可选的**：图是静态的，嵌到飞书后 today 线就过时了。不强制建议添加（2026-03-21）
- **style:formal 不是默认推荐**：sketch 更好看，只有对外汇报/正式 PPT 才用 formal。其他 AI 不知道这个偏好会默认选 formal（2026-03-21）
- **验证全绿 ≠ 输出正确**：fidelity check 只查"文本在不在"，quality check 只查 NaN/零尺寸，完全不查箭头路由质量。必须加视觉质量检测（箭头交叉/穿越节点）（2026-03-21）
- **mindmap 颜色必须按分支继承**：旧逻辑 level 2+ 全灰，跟 markmap 差距大。修复：BRANCH_COLORS 循环分配给一级分支，子孙继承；深层用 bgLight 变浅；根节点加大加粗。颜色是信息编码不是装饰（2026-03-21）

## AI-to-AI 交互反馈通道

**问题**：其他 MCP/AI 读 SKILL.md 生成的 config 合法但不好看（全绿、没 today、选 formal）。SKILL.md 引导不够，validate 只有 error 没有 warning。

**解法**：三层反馈：
1. **SKILL.md 引导**（预防）— Quick Start 用推荐写法、常见错误表、LLM 必读关键点
2. **suggestImprovements()**（兜底）— 合法但不够好的 config 打印建议，调用方 AI 能看到
3. **validate error**（阻断）— 字段错误直接拒绝

`suggestImprovements` 在 `lib/validate.js`，集成在 `lib/cli.js`，生成前打印到 stderr。
当前覆盖：gantt（timeRange/months/颜色区分）、flowchart（legend）、通用（title/style）。

## 跨 MCP 协作模式：feishu-writer × excalidraw-gen

### 架构

```
feishu-writer MCP (消费方)          excalidraw-gen MCP (生产方)
       │                                    │
       ├─ 读会议纪要 → 解析结构              │
       ├─ 选图表类型 + 生成 config            │
       ├─ 调 MCP generate_diagram ──────────→ validate → generate → fidelity check
       ├─ 拿到 excalidraw JSON / 错误信息 ←──┤
       ├─ 保存产物 + 写 case 记录             │
       │                                    │
       │        case 文件（异步反馈通道）       │
       │                                    │
       └────────────────────────────────────→ 读 case → 修引擎/拓展能力 → verify-all
```

### 核心原则

1. **生产消费解耦** — feishu-writer 不知道引擎怎么实现，excalidraw-gen 不知道飞书文档怎么写。MCP 接口是唯一契约
2. **case 驱动迭代** — 每次真实调用产生 case 记录（输入→选型→config→结果→问题），excalidraw-gen 侧读 case 修复/拓展
3. **不用 Agent Teams** — 两阶段工作（生产 vs 迭代）需要的上下文完全不同，独立 session + 文件协作更高效
4. **dogfooding 闭环** — 真实消费方产生的问题比自造 test case 有价值，优先修复 case 中暴露的问题

### 迭代循环

```
feishu-writer 调用 → 成功/失败 → 记录 case
                                    ↓
                    excalidraw-gen session 读 case
                                    ↓
                    分类：引擎 bug / config 引导不足 / 缺能力
                                    ↓
              ┌─ bug → 修引擎代码 → verify-all
              ├─ 引导不足 → 改 SKILL.md / suggestImprovements
              └─ 缺能力 → 评估 → 新增 generator/组件/工具
                                    ↓
                    下次 feishu-writer 调用自动享受修复
```

### case 记录格式

文件：由 feishu-writer 侧生成，excalidraw-gen 侧读取。路径待 feishu-writer 确认。

```markdown
## Case #N — YYYY-MM-DD

**输入**：会议纪要摘要 / 原始需求
**选型**：feishu-writer 选了什么图表类型 + 为什么
**config**：生成的 JSON config（或关键片段）
**结果**：成功/失败 + excalidraw JSON / 错误信息
**问题**：具体问题描述（视觉/数据/布局）
**截图**：PNG 路径（如有）
**分类**：引擎 bug / config 引导 / 缺能力 / 无问题
```
