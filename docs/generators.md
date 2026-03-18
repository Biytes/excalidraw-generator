# 模板生成器配置规格

12 种预置生成器，用 JSON config 驱动。

## AI 使用流程

```
用户需求（文字/截图/表格）→ AI 判断图表类型 → AI 梳理 config JSON → 生成 → 渲染 → 用户反馈 → 改 config
```

### 梳理步骤

1. **判断图表类型**：用户说"排期"→ gantt，"流程"→ flowchart，"架构"→ layered，"对比"→ barchart/table，"里程碑/进度"→ milestone，"步骤"→ stepper，"方案对比"→ cardgrid/table，"矩阵/SWOT"→ matrix，"项目概览"→ profile
2. **提取关键信息**（按图表类型不同）：

| 图表 | 必须提取 | 可选提取 | 常见来源 |
|------|---------|---------|---------|
| gantt | 任务名+日期+分组 | phases/subtasks/today | 项目排期表、会议纪要 |
| timeline | 阶段名+顺序 | 标注说明、done 状态 | 初始化流程、生命周期 |
| flowchart | 节点+判断+连线 | 分支方向、颜色 | 业务流程、审批流 |
| layered | 层名+层内组件 | 层间箭头、sublayers | 架构讨论、模块划分 |
| barchart | 数据项+数值 | 颜色、单位、yMax | 性能数据、统计报表 |
| mindmap | 根节点+层级关系 | 颜色、宽度 | 模块拆解、知识结构 |
| milestone | 事件名+日期 | subtitle、side、卡片宽度 | 项目进度、推进计划 |
| stepper | 步骤名+顺序 | tag、颜色、描述 | 用户旅程、流程阶段 |
| cardgrid | 卡片标题+要点 | 图标、tag、列数 | 方案对比、功能介绍 |
| matrix | 4 象限标题+条目 | 轴标签 | SWOT、优先级矩阵 |
| table | 表头+行数据 | 列宽、标题色 | 技术方案对比 |
| profile | section 类型+内容 | 混排 stepper/card/bullets | 项目简报、人物画像 |

3. **写 config → 生成 → 渲染 → 给用户看**
4. **不确定时**：日期不精确用月初/月末近似并标注假设；分组不明确先用最少分组

### 梳理示例

用户说："11月开始开发，1月测试，3月上线，有前端后端两条线并行"

提取：gantt / 时间范围 11月~3月 / 分组：前端、后端 / phases: 开发→测试→上线 → 需要确认具体任务和精确日期后写 config。

## 全局选项

### 风格模式（style）

所有生成器支持 `"style"` 字段切换视觉风格：

| style | roughness | 字体 | 边角 | 适合场景 |
|-------|-----------|------|------|---------|
| `"sketch"`（默认） | 1（手绘线条） | Cascadia（等宽） | 圆角 | 草图、头脑风暴、内部沟通 |
| `"formal"` | 0（直线） | Helvetica（无衬线） | 直角 | 正式汇报、对外文档 |

用法：在 config 根级加 `"style": "formal"`。标题始终使用 Virgil 手写字体，不受 style 影响。

### 颜色预设

在 `lib/elements.js` 的 `COLORS` 中定义，所有生成器共用：

| 颜色名 | 用途 |
|--------|------|
| `blue` | 默认/主色 |
| `green` | 成功/完成 |
| `orange` | 警告/进行中 |
| `red` | 错误/危险 |
| `purple` | UI/前端相关 |
| `teal` | 辅助色 |
| `yellow` | 提示 |
| `gray` | 次要/禁用 |
| `done` | 甘特图已完成 |
| `active` | 甘特图进行中 |
| `pending` | 甘特图待开始 |

### 布局覆盖（layout）

每个生成器有 `DEFAULT_LAYOUT`，可通过 config 的 `"layout"` 字段覆盖任意参数。例：
```json
{ "layout": { "canvasWidth": 1200, "barWidth": 80 } }
```

---

## gantt（甘特图）

两种布局模板，按需选用：

### 布局 A：Basic（简单排期）

```
                    Title
                   Subtitle
        ● Mar           ● Apr           ● May
        ─────────────────────────────────────────  ← axis
 Group1 │ ████ Task1 ████ │ ███ Task2 ███ │
        │   3/1       3/10  3/10     3/20  │
        ├─────────────────────────────────────────
 Group2 │        ████████ Task3 ████████   │
        │          3/5              3/25   │
        ─────────────────────────────────────────
        ■ Done  ■ Active  ■ Pending         Today
                              │
```

适合：sprint 排期、迁移计划，3-5 组、每组 1-3 个 task。

```json
{
  "title": "Project Plan",
  "subtitle": "2026 Q1-Q2",
  "style": "sketch",
  "today": "2026-03-16",
  "timeRange": ["2026-03-01", "2026-05-01"],
  "months": [
    { "label": "Mar", "date": "2026-03-01" },
    { "label": "Apr", "date": "2026-04-01" }
  ],
  "groups": [
    {
      "name": "行标签",
      "tasks": [
        { "name": "任务名", "start": "2026-03-01", "end": "2026-03-10", "status": "done", "done": true },
        { "name": "任务名", "start": "2026-03-10", "end": "2026-03-20", "status": "active" }
      ]
    }
  ],
  "legend": [
    { "label": "Done", "color": "done" },
    { "label": "Active", "color": "active" }
  ]
}
```

### 布局 B：Advanced（跨季度多阶段）

```
                         Title
    ┌╌╌╌╌ 技术开发 ╌╌╌╌┐┌╌╌╌╌╌ QA测试 ╌╌╌╌╌┐┌╌ 上线 ╌┐   ← phases
    ● 202511        ● 202512       ● 202601       ● 202602  ← columns
      产品设计        功能开发        全场景测试      测试覆盖
    ═══════════════════════════════════════════════════════   ← axis
 label    █ Task1(row1) █  █ Task2(row1)█                    ← tasks
             11.29    1.09   1.04   1.31                     ← labels
 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈   ← separator
 label2     ▒ sub1(row1) ▒  ▒ sub2(row1) ▒                  ← subtasks
    ■ 开发  ■ 测试  ■ 设计  ■ UAT                            ← legend
```

适合：跨季度产品排期，多模块并行，需要阶段划分和详细子任务。
所有 Advanced 字段都是可选的，不加就不渲染，不影响 Basic 用法。

### 完整字段参考

**根级字段：**

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `title` | string | - | 标题 |
| `subtitle` | string | - | 副标题 |
| `style` | `"sketch"`/`"formal"` | `"sketch"` | 风格 |
| `theme` | `"light"`/`"dark"` | `"light"` | 主题 |
| `today` | date string | - | Today 红色虚线标记 |
| `timeRange` | `[start, end]` | 自动推断 | 时间轴范围 |
| `phases` | Phase[] | - | 顶部阶段条 |
| `columns` | Column[] | - | 增强版月份标签 |
| `months` | Month[] | - | 基础月份标签（被 columns 取代） |
| `separators` | `true` / `number[]` | - | 组间分隔线 |
| `groupBackgrounds` | `true` / `number[]` | - | 组行交替背景色。**有 phases 时不要用** |
| `groups` | Group[] | **必填** | 任务分组 |
| `legend` | Legend[] | 默认3色 | 图例 |

**Phase**: `name`, `start`/`end`, `color`, `startCol`/`endCol`

**Column**: `date`, `label`, `desc`

**Group**: `name`, `label`(支持\n), `label2`, `tasks`, `subtasks`

**Task**: `name`, `shortName`, `start`/`end`, `status`/`color`, `done`, `row`, `startLabel`, `endLabel`

**Layout（全部可选）**: `canvasWidth`(1400), `labelWidth`(120), `rowHeight`(82), `barHeight`(38), `barPad`(0), `subRowHeight`(42), `subBarHeight`(26), `phaseH`(44), `weeklyGrid`(false), `columnLabelAlign`("center"), `axisExtend`(false), `phasePlacement`("dates")

### 组合规则

| 组合 | 说明 |
|------|------|
| `phases` + `groupBackgrounds` | **冲突** — phase 背景 + group 背景会颜色变脏 |
| `columnLabelAlign:"right"` | 搭配 `axisExtend:true` + `phasePlacement:"columns"` + `barPad:6` |
| `columns` 和 `months` | 二选一 |

### 布局选择指南

```
需要 phases/columns/subtasks/时间标注？
  ├─ YES → 布局 B（canvasWidth:1800, barPad:6, weeklyGrid:true）
  └─ NO  → 布局 A（canvasWidth:1400, 用 months）
```

---

## timeline（时间线）

```json
{
  "title": "Init Phases",
  "phases": [
    { "name": "Step 1", "color": "blue", "annotation": "详细说明\n可以换行", "side": "top" },
    { "name": "Step 2", "color": "orange", "annotation": "说明", "side": "bottom", "done": true }
  ],
  "note": "底部备注文字"
}
```

- `side`：`"top"` 或 `"bottom"`（不设则奇偶交替）
- `annotation`：标注文字，支持 `\n`
- `done: true`：名称后加 check

---

## flowchart（流程图）

```json
{
  "title": "Flow",
  "nodes": [
    { "id": "start", "type": "diamond", "text": "判断?", "color": "orange" },
    { "id": "step1", "type": "rect", "text": "步骤 1", "color": "blue" },
    { "id": "err", "type": "rect", "text": "Error", "color": "red", "branch": true, "branchDirection": "right" }
  ],
  "edges": [
    { "from": "start", "to": "step1", "label": "Yes", "color": "green" },
    { "from": "start", "to": "err", "label": "No", "color": "red", "direction": "right" }
  ],
  "legend": [
    { "label": "Decision", "color": "orange", "shape": "diamond" },
    { "label": "Process", "color": "blue" }
  ]
}
```

- `type`：`"rect"` 或 `"diamond"`
- `branch: true` + `branchDirection`：分支节点水平偏移
- `direction`（edge）：`"down"` / `"left"` / `"right"` / `"up"`

---

## layered（分层架构图）

```json
{
  "title": "System Architecture",
  "subtitle": "副标题",
  "layers": [
    { "name": "UI", "style": "dashed", "items": ["Web", "Mobile"] },
    {
      "name": "Backend", "color": "blue",
      "sublayers": [
        { "label": "API", "color": "teal", "fullWidth": true, "items": [{ "text": "REST API", "color": "teal" }] },
        { "label": "Services", "color": "green", "items": [{ "text": "Auth" }, { "text": "Payment" }] }
      ]
    }
  ],
  "arrows": [{ "from": "UI", "to": "Backend", "label": "HTTP", "color": "blue" }],
  "note": "底部备注"
}
```

- `sublayers`：嵌套子层
- `fullWidth: true`：item 占满整行
- `items`：字符串或 `{ "text", "color" }` 对象

---

## barchart（柱状图）

```json
{
  "title": "API Response Time",
  "subtitle": "Average latency (ms)",
  "style": "formal",
  "yLabel": "ms",
  "yMax": 500,
  "barColor": "blue",
  "showValues": true,
  "data": [
    { "label": "KYC", "value": 120 },
    { "label": "Deposit", "value": 340, "color": "red" }
  ]
}
```

- `barColor`：全局柱子颜色，单个 data 的 `color` 可覆盖
- `showValues`：柱子上方显示数值（默认 true）
- `layout.barWidth`：固定柱子宽度

---

## mindmap（思维导图）

```json
{
  "title": "Module Map",
  "root": {
    "text": "Root Node", "color": "blue",
    "children": [
      { "text": "Category A", "color": "teal", "children": [{ "text": "Leaf 1" }] },
      { "text": "Category B", "color": "orange" }
    ]
  }
}
```

- 根节点在左，向右水平展开，S 形贝塞尔曲线连线
- `layout.levelGap`(160)、`layout.siblingGap`(10)

---

## milestone（里程碑时间线）

```
   ┌──────────┐              ┌──────────┐
   │  Card 1  │              │  Card 3  │
   └────┬─────┘              └────┬─────┘
   ─────●──────────●─────────────●──────────●────
              ┌────┴─────┐              ┌────┴─────┐
              │  Card 2  │              │  Card 4  │
              └──────────┘              └──────────┘
```

```json
{
  "title": "里程碑推进进度",
  "items": [
    { "name": "跨模块沟通+内审", "date": "2.1-2.28", "color": "purple" },
    { "name": "kickoff 会议", "date": "3.17", "color": "green" },
    { "name": "X-Fund 一期", "subtitle": "需求设计、内审、评审", "date": "3.2-3.31", "color": "purple" }
  ]
}
```

- `side`：`"top"` 或 `"bottom"`（不设则奇偶交替）
- `width`：卡片宽度（默认 180）

---

## stepper（步骤条）

```
                     Title
                    Subtitle

    ●━━━━━━━━━●━━━━━━━━━●─ ─ ─ ─ ─●─ ─ ─ ─ ─○
   (1)       (2)       (3)       (4)         (5)
  Title 1   Title 2   Title 3   Title 4    Title 5
  [Tag]     [Tag]     [Tag]     [Tag]      [Tag]
  desc      desc      desc      desc       desc
```

```json
{
  "title": "User Onboarding Flow",
  "subtitle": "新用户注册到使用的完整路径",
  "steps": [
    { "icon": "1", "title": "注册账号", "tag": "入口", "tagColor": "blue", "color": "blue", "desc": "手机号/邮箱注册\n第三方 OAuth 登录" },
    { "icon": "2", "title": "身份验证", "tag": "KYC", "tagColor": "orange", "color": "orange", "desc": "实名认证\n人脸识别校验" },
    { "icon": "3", "title": "完善资料", "tag": "个性化", "color": "teal", "desc": "基本信息填写" },
    { "icon": "4", "title": "开始使用", "tag": "完成", "color": "green", "desc": "引导教程" }
  ]
}
```

- `color` 为 `gray`/`pending`/`done` 时圆圈变空心（pending 状态）
- 连接线颜色跟随前一步的 color

---

## cardgrid（卡片网格）

```json
{
  "title": "前端框架选型",
  "subtitle": "2026 Q1 技术评估",
  "columns": 2,
  "cards": [
    { "icon": "⚛️", "title": "React", "tag": "主流", "tagColor": "blue", "color": "blue",
      "bullets": ["生态最丰富", "JSX 有学习成本", "Server Components 是未来方向"] },
    { "icon": "💚", "title": "Vue", "tag": "推荐", "color": "green",
      "bullets": ["渐进式框架", "中文文档最好", "Composition API 表达力强"] }
  ]
}
```

- `columns`：列数（默认 2）
- 每张 card：`icon`(emoji), `title`, `tag`, `tagColor`, `color`, `bullets`[]

---

## matrix（2x2 矩阵）

```json
{
  "title": "SWOT 分析",
  "xAxis": { "left": "有利因素", "right": "不利因素" },
  "yAxis": { "top": "内部", "bottom": "外部" },
  "quadrants": [
    { "title": "优势 Strengths", "color": "green", "items": ["技术团队经验丰富", "产品迭代速度快"] },
    { "title": "劣势 Weaknesses", "color": "red", "items": ["品牌知名度较低", "资金储备有限"] },
    { "title": "机会 Opportunities", "color": "blue", "items": ["目标市场高速增长"] },
    { "title": "威胁 Threats", "color": "orange", "items": ["头部企业可能入场"] }
  ]
}
```

- 4 个象限按 左上→右上→左下→右下 顺序
- `xAxis`/`yAxis` 定义轴标签

---

## table（对比表格）

```json
{
  "title": "技术方案对比",
  "headerColor": "blue",
  "headers": ["维度", "方案 A: 自研", "方案 B: 开源", "方案 C: SaaS"],
  "columnWidths": [120, 160, 160, 160],
  "rows": [
    ["开发成本", "高 (3人月)", "中 (1人月)", "低 (即买即用)"],
    ["维护难度", "高", "中", "低"],
    ["扩展性", "很好", "好", "受限"]
  ]
}
```

- `headerColor`：表头行颜色
- `columnWidths`：各列宽度
- `rows`：二维数组，每行对应一行数据

---

## profile（复合信息图）

纵向堆叠多个 section，每个 section 可以是 stepper / cardgrid / bullets。

```json
{
  "title": "Wallet SDK 迁移项目",
  "subtitle": "2026 Q1 项目概览",
  "sections": [
    {
      "title": "推进阶段", "type": "stepper",
      "steps": [
        { "icon": "1", "title": "调研", "tag": "已完成", "color": "green" },
        { "icon": "2", "title": "方案设计", "tag": "已完成", "color": "green" },
        { "icon": "3", "title": "核心开发", "tag": "进行中", "color": "orange" }
      ]
    },
    {
      "title": "核心模块", "type": "cardgrid", "columns": 3,
      "cards": [
        { "title": "钱包核心", "color": "purple", "tag": "高优", "bullets": ["密钥管理", "签名服务"] },
        { "title": "链适配层", "color": "blue", "bullets": ["EVM 适配", "Solana 适配"] }
      ]
    },
    {
      "title": "关键风险", "type": "bullets",
      "items": ["旧系统切换期间需要双写兼容", "链上 Gas 费用波动影响测试"]
    }
  ]
}
```

- `type`: `"stepper"` / `"cardgrid"` / `"bullets"`
- 每个 section 的 config 格式和对应独立 generator 一致

---

## Token 消耗对比

| 场景 | 直接编辑 .excalidraw JSON | 配置化脚本 | 节省 |
|------|--------------------------|-----------|------|
| 修改已有图 | ~6500 tokens | ~560 tokens | **~91%** |
| 新建一张图 | ~4500 tokens | ~350 tokens | **~92%** |
