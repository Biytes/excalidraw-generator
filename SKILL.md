---
name: excalidraw-generators
description: |
  Excalidraw 图表生成引擎 — 12 种模板，说一句话出一张图。
  USE when: 用户说"画个图"/"架构图"/"甘特图"/"流程图"/"脑图"/"对比图"/"矩阵"
  DO NOT use when: 数据折线图/饼图/散点图（用 chart-visualization）、飞书内嵌图（用 pretty-mermaid）
---

# Excalidraw 图表生成引擎

## 决策树

```
用户想画图
  ├── 排期/甘特/sprint/进度    → gantt
  ├── 流程/审批/决策树         → flowchart
  ├── 架构/分层/模块关系       → layered
  ├── 脑图/知识结构/模块拆解   → mindmap
  ├── 步骤/流水线/进度条       → stepper
  ├── 方案对比/卡片展示        → cardgrid
  ├── SWOT/优先级/2x2 矩阵    → matrix
  ├── 时间线/阶段             → timeline
  ├── 里程碑/关键节点          → milestone
  ├── 数据对比/柱状图          → barchart
  ├── 表格对比                → table
  ├── 综合信息图（混排）       → profile
  ├── 以上都不匹配            → 用原子组装（路径 B，见 docs/atoms.md）
  └── 不确定画什么图           → 问用户，不猜
```

## 铁律

1. **用户不写 JSON** — 用户用自然语言描述需求，AI 自动选模板 + 写 config + 渲染 PNG。用户不需要知道 config 格式。
2. **默认 sketch 不写 style** — 手绘风格最好看。只有"对外汇报/正式 PPT"才加 `"style": "formal"`。
3. **必须渲染 PNG** — 只生成 .excalidraw 不算完成，必须渲染成 PNG 并给用户绝对路径。

## 所需上下文

启动前必须知道：
- **要画什么**（图表类型或用自然语言描述的场景）
- **数据/内容**（要展示的项目、人员、步骤、对比项等）

可选但有助于更好的输出：
- 风格偏好（sketch 默认 / formal）
- 颜色偏好（可用色：blue green orange red purple teal yellow gray）
- 主题（light 默认 / dark）

缺失时：根据上下文推断图表类型，数据不足则追问。

## 执行流程

### Phase 1: 选模板

**输入**：用户自然语言需求
**步骤**：
1. 根据决策树匹配模板类型
2. 如果不确定 → 问用户（不猜）
**输出**：确定的模板类型（12 种之一 或 路径 B 自定义）
**门控**：
- 匹配到模板 → Phase 2
- 用户要折线图/饼图/散点图 → 告知不适合 Excalidraw，建议用 chart-visualization
- 用户要飞书/GitHub 内嵌 → 建议用 pretty-mermaid

### Phase 2: 写 config + 生成

**输入**：模板类型 + 用户数据
**步骤**：
1. 按模板规格写 JSON config（参考下方最小示例）
2. 存到 `configs/<type>/xxx.json`
3. 运行：`node /Users/tanjinhai/.claude/skills/excalidraw-generators/generators/<type>.js xxx`
4. 自动双层校验（入口 + 出口）
**输出**：`.excalidraw` 文件
**门控**：
- 校验通过 → Phase 3
- 校验报错 → 修 config 再跑（不改 generator 代码）
- 3 次失败 → 升级（见升级路径）

### Phase 3: 渲染 PNG

**输入**：`.excalidraw` 文件
**步骤**：
1. 运行：`cd /Users/tanjinhai/.claude/skills/excalidraw-generators/render && uv run python render_excalidraw.py <file.excalidraw> --output <output.png>`
2. 或一键：`bash /Users/tanjinhai/.claude/skills/excalidraw-generators/render.sh`
**输出**：PNG 文件（绝对路径）
**门控**：
- PNG 生成成功 → 交付用户
- 渲染失败 → 检查 Playwright/Chromium 是否可用 → 降级为输出 .excalidraw 让用户在 excalidraw.com 打开

### Phase 4: 交付

**输出给用户**：
1. PNG 绝对路径（可 cmd+click 打开）
2. .excalidraw 绝对路径（可编辑源文件）
3. 一句话说明画了什么

## 最小 config 示例（Top 5 最常用）

### gantt — 排期/甘特图
```json
{
  "title": "Sprint 1",
  "today": "2026-03-21",
  "timeRange": ["2026-03-01", "2026-04-15"],
  "months": [
    { "label": "Mar", "date": "2026-03-01" },
    { "label": "Apr", "date": "2026-04-01" }
  ],
  "groups": [
    {
      "name": "后端", "color": "blue",
      "tasks": [
        { "name": "Auth API", "start": "2026-03-10", "end": "2026-03-20" },
        { "name": "Payment", "start": "2026-03-20", "end": "2026-04-03" }
      ]
    },
    {
      "name": "前端", "color": "green",
      "tasks": [
        { "name": "UI Shell", "start": "2026-03-15", "end": "2026-03-28" }
      ]
    }
  ]
}
```
要点：日期 YYYY-MM-DD | color 写在 group | 不写 style | 重叠任务自动拆行

### flowchart — 流程/决策树
```json
{
  "title": "审批流程",
  "nodes": [
    { "id": "start", "type": "diamond", "text": "开始" },
    { "id": "review", "type": "rect", "text": "审核" },
    { "id": "end", "type": "diamond", "text": "完成" }
  ],
  "edges": [
    { "from": "start", "to": "review" },
    { "from": "review", "to": "end", "label": "通过" }
  ]
}
```
要点：每个 node 必须有唯一 id | edge 的 from/to 引用 node id | diamond=判断 rect=操作

### layered — 架构/分层图
```json
{
  "title": "系统架构",
  "layers": [
    { "name": "UI", "color": "blue", "items": [{ "text": "H5" }, { "text": "Web" }] },
    { "name": "SDK", "color": "green", "items": [{ "text": "核心" }, { "text": "适配" }] },
    { "name": "API", "color": "orange", "items": [{ "text": "REST" }, { "text": "gRPC" }] }
  ]
}
```

### mindmap — 脑图/知识结构
```json
{
  "title": "技术栈",
  "root": {
    "text": "前端",
    "children": [
      { "text": "框架", "children": [{ "text": "Vue" }, { "text": "React" }] },
      { "text": "工具", "children": [{ "text": "Vite" }, { "text": "ESLint" }] }
    ]
  }
}
```
要点：root 必须是对象不是字符串 | 支持无限层嵌套

### matrix — SWOT/优先级矩阵
```json
{
  "title": "优先级矩阵",
  "xAxis": { "left": "低影响", "right": "高影响" },
  "yAxis": { "top": "高紧急", "bottom": "低紧急" },
  "quadrants": [
    { "title": "立即做", "color": "red", "items": ["任务 A"] },
    { "title": "排期做", "color": "orange", "items": ["任务 B"] },
    { "title": "委托做", "color": "blue", "items": ["任务 C"] },
    { "title": "不做", "color": "gray", "items": ["任务 D"] }
  ]
}
```
要点：必须 4 个 quadrants

其余 7 种模板的 config：见 [docs/generators.md](/Users/tanjinhai/.claude/skills/excalidraw-generators/docs/generators.md)

## 反例库（AI 易犯错误）

| 错误 | 正确做法 | 校验规则 |
|------|---------|---------|
| 日期写 `"3/20"` | `"2026-03-20"` YYYY-MM-DD | DATE_RE |
| flowchart edge 引用不存在的 id | from/to 必须在 nodes[].id 中 | id 引用检查 |
| barchart value 写字符串 `"120"` | `120`（number） | type check |
| color 拼错 `"bule"` | `"blue"` | fuzzy match 会建议纠正 |
| 不需要写 style 却写了 formal | **不写 style**（默认 sketch 最好看） | 铁律 2 |
| mindmap root 给字符串 | `"root": { "text": "..." }` 必须对象 | type check |
| matrix 只给 3 个象限 | 必须 4 个 quadrants | length check |
| 只生成 .excalidraw 不渲染 PNG | 必须渲染 PNG + 给绝对路径 | 铁律 3 |
| 用户要折线图却用 barchart | 告知不适合，推荐 chart-visualization | 决策树 |

## 不适合 Excalidraw 的图表

| 需求 | 推荐工具 |
|------|---------|
| 折线图/趋势图 | chart-visualization 或 Mermaid xychart |
| 散点图 | chart-visualization / ECharts |
| 饼图 | chart-visualization |
| 词云 | Vega |
| 飞书/GitHub 内嵌 | pretty-mermaid（Mermaid 原生支持） |

## 示例：从自然语言到图

**用户说**："画个 wallet SDK 迁移的甘特图，4 个人并行，时间 2 周"

**AI 执行**：
1. 决策树 → gantt
2. 写 config：4 个 group（每人一组），时间范围 2 周，今日线标注
3. `node generators/gantt.js wallet-migration`
4. 渲染 PNG
5. 交付：
   - PNG：`/Users/tanjinhai/.claude/skills/excalidraw-generators/output/png/gantt-wallet-migration.png`
   - 源文件：`/Users/tanjinhai/.claude/skills/excalidraw-generators/output/excalidraw/gantt-wallet-migration.excalidraw`

## 高级功能参考

详细文档按需查阅，不用全读：

| 文档 | 内容 | 什么时候看 |
|------|------|-----------|
| [docs/generators.md](/Users/tanjinhai/.claude/skills/excalidraw-generators/docs/generators.md) | 12 种模板完整 config 规格 | 写 config 时查字段 |
| [docs/atoms.md](/Users/tanjinhai/.claude/skills/excalidraw-generators/docs/atoms.md) | 9 原子 + 17 组件 API | 自定义图表（路径 B）|
| [docs/design.md](/Users/tanjinhai/.claude/skills/excalidraw-generators/docs/design.md) | 概念→图形映射、视觉模式 | 不确定该用什么图时 |
| [docs/layout-config-guide.md](/Users/tanjinhai/.claude/skills/excalidraw-generators/docs/layout-config-guide.md) | 声明式布局引擎 | 微调间距/大小 |

## 全局选项

| 选项 | 值 | 说明 |
|------|------|------|
| style | `"sketch"`（默认）/ `"formal"` | **不写 = sketch，绝大多数场景用默认** |
| theme | `"light"`（默认）/ `"dark"` | 颜色自动适配 |
| color | blue/green/orange/red/purple/teal/yellow/gray | 通用色板 |
| layout | `{ ... }` | 覆盖默认布局参数（高级） |

## 设计评审铁律

影响模板视觉的变更必须走评审：
1. 生成 2-3 个版本 → 渲染 PNG
2. 让用户看并说"这个可以"
3. 确认后才改 generator 代码

**不允许**：只出一版就问行不行 | 跳过评审直接改代码

## 质量检查清单

产出 excalidraw 图后逐项自验：
- [ ] 图表类型匹配用户意图
- [ ] 标题和标签文字无截断、无重叠
- [ ] 颜色主题一致（不混用多套色）
- [ ] PNG 已渲染成功（不只有 .excalidraw JSON）
- [ ] 给用户的路径是绝对路径（cmd+click 可打开）
- [ ] 飞书场景：PNG 可直接上传

## 升级路径

| 卡住场景 | 处理 |
|---------|------|
| config 校验报错 | 修 config（字段名/类型/值域），不改 generator 代码 |
| 3 次校验失败 | 读完整 config 规格 docs/generators.md，对照字段逐个修 |
| render 失败 | 检查 `uv` 和 Playwright 是否可用：`cd render && uv run python render_excalidraw.py --help` |
| 模板不匹配需求 | 切到路径 B 原子组装（docs/atoms.md），或降级用 pretty-mermaid |
| Chromium 不可用 | 输出 .excalidraw 文件，让用户在 excalidraw.com 手动打开 |

## 可组合性

- 输入格式：自然语言 或 JSON config
- 输出格式：.excalidraw 文件 + PNG 文件 + 绝对路径
- 可被调用方：team-build / quality-inspector / 人工
- 依赖：Node.js, Python (uv), Playwright
