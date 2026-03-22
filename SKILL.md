# Excalidraw Composition Engine

原子组件驱动的 Excalidraw 图表工具库。AI 读本文档后可生成任意类型的 .excalidraw 图表并渲染为 PNG。

## AI 决策树

```
用户需求
  ↓
判断图表类型
  ├── 匹配 12 种模板？→ 路径 A：写 JSON config → node generators/<type>.js
  │   省 token，30 行 config 出图。详见 docs/generators.md
  │
  ├── 不匹配 / 自定义？→ 路径 B：写 Node 脚本用原子/组件组装
  │   灵活度最高，能做任意图。详见 docs/atoms.md
  │
  └── 不确定用什么图？→ 看概念→图形映射表
      详见 docs/design.md
  ↓
生成 .excalidraw → 渲染 PNG
```

## 选型直觉表

| 用户说了什么 | 用这个 generator | 为什么 |
|-------------|-----------------|--------|
| 排期/甘特/进度/sprint | `gantt` | 时间轴 + 分组任务条，支持今日线、依赖箭头 |
| 流程/审批/决策树 | `flowchart` | 节点 + 有向边，支持菱形判断、分支、分组 |
| 架构/分层/模块关系 | `layered` | 多层堆叠 + 层间箭头，支持 sublayer |
| 时间线/阶段/生命周期 | `timeline` | 水平阶段条 + 注释 |
| 数据对比/柱状图 | `barchart` | 柱状图 + Y 轴 + 标签 |
| 模块拆解/知识结构/脑图 | `mindmap` | 树状展开 + 曲线连线 |
| 里程碑/关键节点 | `milestone` | 时间线上的标记点 |
| 步骤条/流水线/进度 | `stepper` | 横向步骤 + 图标 + 描述 |
| 方案对比/卡片展示 | `cardgrid` | 网格卡片 + 标签 + 要点 |
| SWOT/优先级矩阵/2x2 | `matrix` | 四象限 + 轴标签 |
| 表格对比 | `table` | 行列表格，支持列宽 |
| 综合信息图/多板块混排 | `profile` | stepper + cardgrid + bullets 混合 |

## Quick Start — 最小 config

每个 generator 的最小可运行 config。存为 `configs/<type>/xxx.json`，然后 `node generators/<type>.js xxx` 即可生成。

### gantt（推荐写法）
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
      "name": "后端",
      "color": "blue",
      "tasks": [
        { "name": "Auth API", "start": "2026-03-10", "end": "2026-03-20" },
        { "name": "Payment API", "start": "2026-03-20", "end": "2026-04-03" }
      ]
    },
    {
      "name": "前端",
      "color": "green",
      "tasks": [
        { "name": "UI Shell", "start": "2026-03-15", "end": "2026-03-28" },
        { "name": "Core Features", "start": "2026-03-28", "end": "2026-04-10" }
      ]
    }
  ]
}
```

**gantt 关键点（LLM 必读）**：
- **不写 style** — 默认 sketch 最好看，只有对外汇报才用 formal
- **today 可选** — 图是静态的，只在需要标记当前进度时才加
- **建议写 timeRange + months** — 否则时间轴自动推断效果差
- **color 写在 group 上** — 自动继承给该组所有 task
- **时间重叠的 task 会自动拆行** — 不需要手动指定 row

### flowchart（最小 3 节点 2 边）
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
    { "from": "review", "to": "end" }
  ]
}
```

### barchart
```json
{
  "title": "Q1 数据",
  "data": [
    { "label": "模块 A", "value": 120 },
    { "label": "模块 B", "value": 340 },
    { "label": "模块 C", "value": 200 }
  ]
}
```

### timeline
```json
{
  "title": "项目阶段",
  "phases": [
    { "name": "调研", "color": "blue" },
    { "name": "开发", "color": "orange" },
    { "name": "上线", "color": "green" }
  ]
}
```

### mindmap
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

### layered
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

### milestone
```json
{
  "title": "里程碑",
  "items": [
    { "name": "Kickoff", "date": "3.1", "color": "blue" },
    { "name": "内测", "date": "4.15", "color": "orange" },
    { "name": "正式上线", "date": "5.1", "color": "green" }
  ]
}
```

### stepper
```json
{
  "title": "注册流程",
  "steps": [
    { "icon": "1", "title": "注册", "color": "blue", "desc": "手机号注册" },
    { "icon": "2", "title": "验证", "color": "orange", "desc": "实名认证" },
    { "icon": "3", "title": "完成", "color": "green", "desc": "开始使用" }
  ]
}
```

### cardgrid
```json
{
  "title": "方案对比",
  "columns": 2,
  "cards": [
    { "title": "方案 A", "color": "blue", "bullets": ["优点 1", "优点 2"] },
    { "title": "方案 B", "color": "green", "bullets": ["优点 1", "优点 2"] }
  ]
}
```

### matrix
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

### table
```json
{
  "title": "方案对比",
  "headers": ["维度", "方案 A", "方案 B"],
  "rows": [
    ["成本", "高", "低"],
    ["时间", "8 周", "4 周"],
    ["风险", "中", "低"]
  ]
}
```

### profile
```json
{
  "title": "项目概览",
  "sections": [
    {
      "title": "阶段", "type": "stepper",
      "steps": [
        { "icon": "1", "title": "调研", "color": "green" },
        { "icon": "2", "title": "开发", "color": "orange" }
      ]
    },
    {
      "title": "风险", "type": "bullets",
      "items": ["风险点 A", "风险点 B"]
    }
  ]
}
```

## 常见错误（LLM 易犯）

| 错误 | 正确写法 | 校验规则 |
|------|---------|---------|
| gantt 日期写 `"3/20"` | `"2026-03-20"`（YYYY-MM-DD） | DATE_RE |
| flowchart edge 引用不存在的 id | `from`/`to` 必须在 `nodes[].id` 中存在 | id 引用检查 |
| flowchart node 没有 `id` | 每个 node 必须有唯一 `id` | required + unique |
| barchart value 写字符串 `"120"` | `120`（number 类型） | type check |
| color 拼错 `"bule"` | `"blue"`（会建议纠正） | fuzzy match |
| style 写 `"hand"` | `"sketch"` 或 `"formal"` | enum check |
| 不需要写 style 却写了 formal | **不写 style**（默认 sketch，更好看） | 只有正式汇报/PPT 才用 formal |
| matrix 只给 3 个象限 | 必须 4 个 `quadrants` | length check |
| table rows 列数不一致 | 每行列数 = headers 列数 | column count |
| mindmap root 直接给字符串 | `"root": { "text": "..." }` 必须是对象 | type check |
| profile section type 拼错 | `"stepper"` / `"cardgrid"` / `"bullets"` | enum check |

## 验证协议

每次生成都会自动执行两层校验（集成在 `lib/cli.js` 的 `runGenerator` 中）：

1. **入口校验**（`lib/validate.js`）：config 字段合法性 → 不合法直接拒绝，报错定位到具体字段
2. **出口校验**（`lib/validate-output.js`）：
   - **Fidelity**：config 说了什么 → 输出有没有（文本匹配、元素数量）
   - **Quality**：NaN/零尺寸/节点重叠/文字溢出/越界（Purchase 美学指标）

校验 error → 阻断输出。校验 warning → 输出但报告。

**如果看到校验错误**：先修 config（字段名、类型、值域），不要改 generator 代码。

## 路径 A：12 种模板生成器

| 类型 | 适用场景 | config 行数 |
|------|---------|-------------|
| `gantt` | 项目排期、sprint 规划 | ~30 |
| `timeline` | 阶段条、生命周期 | ~15 |
| `flowchart` | 业务流程、决策树 | ~25 |
| `layered` | 系统架构、模块分层 | ~30 |
| `barchart` | 数据对比、统计 | ~15 |
| `mindmap` | 模块拆解、知识结构 | ~20 |
| `milestone` | 里程碑、关键节点 | ~15 |
| `stepper` | 步骤条、进度展示 | ~20 |
| `cardgrid` | 卡片网格、方案对比 | ~20 |
| `matrix` | 2x2 矩阵、SWOT | ~15 |
| `table` | 对比表格 | ~15 |
| `profile` | 复合信息图（混排 stepper+card+bullets） | ~30 |

完整 config 规格：[docs/generators.md](docs/generators.md)

### 不适合 Excalidraw 的图表

| 类型 | 替代方案 |
|------|---------|
| 词云 | Vega |
| 折线图 | Mermaid xychart |
| 散点图 | ECharts |
| 饼图 | 堆叠柱状图 |

## 路径 B：原子组装

9 个原子 + 17 个组件，可自由组装任意图表。

### 原子（lib/elements.js）

| 原子 | 签名 | 用途 |
|------|------|------|
| `text` | `(id, x, y, w, h, str, o)` | 文本 |
| `rect` | `(id, x, y, w, h, o)` | 矩形 |
| `diamond` | `(id, x, y, w, h, o)` | 菱形 |
| `line` | `(id, x, y, pts, o)` | 线段/折线/多边形 |
| `arrow` | `(id, x, y, pts, o)` | 箭头 |
| `ellipse` | `(id, x, y, w, h, o)` | 椭圆/圆 |
| `pill` | `(id, x, y, w, h, o)` | 胶囊形 |
| `hexagon` | `(id, x, y, w, h, o)` | 六边形 |
| `parallelogram` | `(id, x, y, w, h, o)` | 平行四边形 |

### 组件（lib/components.js）

| 组件 | 用途 |
|------|------|
| `titleBlock` | 居中标题 + 副标题 |
| `tagBadge` | 彩色标签 |
| `card` | 卡片（图标+标题+标签+要点） |
| `legend` | 图例行 |
| `sectionHeader` | 段落标题 + 装饰线 |
| `labeledArrow` | 带标签箭头 |
| `titledBox` | 带标题栏容器 |
| `highlightGroup` | 高亮框 |
| `stepCircle` | 步骤圆圈 |
| `cylinder` | 数据库圆柱 |
| `cloud` | 云朵形状 |
| `elbowConnector` | 直角折线连接 |
| `curvedArrow` | S 形曲线箭头 |
| `dashedBoundary` | 虚线分组框 |
| `nodeGroup` | 标题+虚线框分组 |
| `statusBadge` | 状态徽章 |
| `imagePlaceholder` | 图片占位框 |

完整 API + 组装示例：[docs/atoms.md](docs/atoms.md)

## 设计思维

概念→图形映射、视觉模式、设计原则：[docs/design.md](docs/design.md)

## Layout Config 编写

声明式布局引擎的 config 编写规范、路径分析、反模式：[docs/layout-config-guide.md](docs/layout-config-guide.md)

## 功能清单 & 验证矩阵

| 文档 | 覆盖 |
|------|------|
| [docs/flowchart-capabilities.md](docs/flowchart-capabilities.md) | flowchart 引擎（拓扑/路由/节点/边/分组） |
| [docs/gantt-capabilities.md](docs/gantt-capabilities.md) | gantt 甘特图（时间轴/任务条/阶段/分组） |
| [docs/generator-capabilities.md](docs/generator-capabilities.md) | 其余 10 个 generator 总览 |

## 全局选项

### 风格（style）

| style | 效果 | 适合 |
|-------|------|------|
| `"sketch"`（默认，推荐） | 手绘线条、等宽字体、圆角 | 日常沟通、周会、内部文档。**不写 style 就是 sketch，绝大多数场景用默认即可** |
| `"formal"` | 直线、无衬线字体、直角 | 仅用于：对外汇报、正式 PPT、打印 |

### 主题（theme）

`"light"`（默认）或 `"dark"`，颜色自动适配。

### 颜色

`blue` `green` `orange` `red` `purple` `teal` `yellow` `gray` `done` `active` `pending`

每个颜色有 `{ stroke, bg, bgLight, text }` 四值，通过 `getColor(name)` 获取。

### 布局覆盖

所有 generator 支持 `"layout": { ... }` 覆盖默认参数。

## 设计评审流程（铁律）

**任何影响模板输出的视觉变更，必须走评审流程：**

1. **原型** — 生成 2-3 个版本 → 输出到 `output/excalidraw/` → 渲染 PNG 到 `output/png-drafts/`
2. **展示** — 更新 gallery.html 的 "Pending Review" 区 → 告知用户可看
3. **评审** — 用户在 Gallery 中浏览对比 → 明确说"这个可以"才进下一步
4. **定稿** — 确认版本 → 更新 generator 代码 → 清理废弃版本 → 更新正式产物

**不允许**：生成后直接改 generator 代码（跳过评审）、只出一版就问行不行。

**变更追踪（铁律）**：代码改动后 re-render 时，必须明确列出哪些图片发生了变化（文件名 + 变化原因）。不允许"全部重新渲染但不告诉用户哪些变了"。

完整 SOP：`~/.claude/memory/sops/excalidraw-design-review.md`

## 使用方式

```bash
SKILL_DIR=~/.claude/skills/excalidraw-generators

# 路径 A：模板生成
node $SKILL_DIR/generators/gantt.js wallet-sdk       # 指定 config
node $SKILL_DIR/generators/barchart.js               # 某类型全部

# 路径 B：原子组装（AI 写脚本）
node my-custom-diagram.js                            # 自定义脚本

# 渲染 PNG
cd $SKILL_DIR/render && uv run python render_excalidraw.py <file.excalidraw>

# 一键全部
bash $SKILL_DIR/render.sh
```

## 目录结构

```
excalidraw-generators/
├── SKILL.md                ← 你正在读的文件
├── docs/
│   ├── generators.md       ← 12 种模板 config 详细规格
│   ├── atoms.md            ← 原子 + 组件 API 参考
│   ├── design.md           ← 设计思维 + 视觉模式
│   └── layout-config-guide.md ← 声明式布局 config 编写指南
├── lib/
│   ├── elements.js         ← 原子层（9 原子 + 5 工具函数）
│   ├── components.js       ← 组件层（17 组件）
│   ├── organic.js          ← 自然化引擎
│   └── cli.js              ← CLI 模板
├── generators/             ← 12 个模板生成器
├── configs/                ← JSON 配置
├── scripts/                ← 资产管理（catalog, to-library, verify-asset）
├── render/                 ← Playwright 渲染器
├── references/             ← 遗留参考文件（已被原子层替代）
├── assets/                 ← 资产目录
├── output/
│   ├── excalidraw/         ← .excalidraw 产物
│   └── png/                ← PNG 产物
└── render.sh               ← 一键生成 + 渲染
```
