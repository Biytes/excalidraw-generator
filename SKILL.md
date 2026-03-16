# Excalidraw Generators

配置驱动的 Excalidraw 图表生成器。用 ~30 行 JSON 配置生成手绘风/正式风图表，token 消耗降低 90%。

## 核心流程

```
JSON config (~30行) → node generators/<type>.js → .excalidraw JSON → Playwright → PNG
```

**AI 使用时**：只需要写/改 config JSON，然后执行生成命令。不要直接编辑 .excalidraw 文件。

## 支持图表

| 类型 | 生成器 | 适用场景 | config 行数 |
|------|--------|---------|-------------|
| `gantt` | 甘特图 | 项目排期、迁移计划、sprint 规划 | ~30 |
| `timeline` | 时间线/阶段条 | 初始化流程、生命周期、版本演进 | ~15 |
| `flowchart` | 流程图 | 业务流程、决策树、审批流 | ~25 |
| `layered` | 分层架构图 | 系统架构、数据流、模块分层 | ~30 |
| `barchart` | 柱状图 | 数据对比、性能指标、统计 | ~15 |
| `mindmap` | 思维导图/树状图 | 模块拆解、知识结构、功能树 | ~20 |

### 不适合 Excalidraw 的图表

| 类型 | 原因 | 替代方案 |
|------|------|---------|
| 词云 | 需要运行时碰撞检测算法 | Vega（已有模版在 `roles/viz/templates/vega-tests/`） |
| 折线图 | Excalidraw 曲线精度差 | Mermaid xychart |
| 散点图 | 点太多，元素爆炸 | ECharts |
| 饼图 | 圆弧计算复杂，且饼图本身不推荐 | 堆叠柱状图 |

## 使用方式

```bash
SKILL_DIR=~/.claude/skills/excalidraw-generators

# 1. 生成 .excalidraw
node $SKILL_DIR/generators/gantt.js wallet-sdk           # 指定配置名
node $SKILL_DIR/generators/barchart.js                    # 某类型全部

# 2. 渲染 PNG
cd ~/.claude/skills/excalidraw-diagram/references
uv run python render_excalidraw.py $SKILL_DIR/output/excalidraw/gantt-wallet-sdk.excalidraw
# PNG 输出在 .excalidraw 同目录，需要手动 mv 到 output/png/

# 3. 一键全部（生成 + 渲染）
bash $SKILL_DIR/render.sh
```

## 目录结构

```
~/.claude/skills/excalidraw-generators/
├── SKILL.md                    ← 你正在读的文件
├── lib/elements.js             ← 共享元素工厂 + 颜色 + 风格模式
├── generators/
│   ├── gantt.js                ← 甘特图
│   ├── timeline.js             ← 时间线
│   ├── flowchart.js            ← 流程图
│   ├── layered.js              ← 分层架构图
│   ├── barchart.js             ← 柱状图
│   └── mindmap.js              ← 思维导图
├── configs/                    ← JSON 配置（AI 编辑这里）
│   ├── gantt/*.json
│   ├── timeline/*.json
│   ├── flowchart/*.json
│   ├── layered/*.json
│   ├── barchart/*.json
│   └── mindmap/*.json
├── output/
│   ├── excalidraw/*.excalidraw ← 中间产物
│   └── png/*.png               ← 最终图片
└── render.sh                   ← 一键渲染全部
```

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

## 各图表配置参考

### gantt（甘特图）

```json
{
  "title": "Project Plan",
  "subtitle": "2026 Q1-Q2  |  描述",
  "style": "sketch",
  "today": "2026-03-16",
  "timeRange": ["2026-03-01", "2026-05-01"],
  "months": [
    { "label": "Mar", "date": "2026-03-01" },
    { "label": "Apr", "date": "2026-04-01" }
  ],
  "layout": { "canvasWidth": 1400 },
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

**Basic 字段说明**：
- `status`：决定颜色（done/active/pending/blue/green/...）
- `done: true`：在任务名后加 ✓
- `today`：画一条红色虚线标记今天
- `timeRange`：手动指定时间轴范围（可选，默认从数据推断）
- `months`：时间轴上的月份标签
- `shortName`：bar 太窄放不下全名时，bar 内显示 shortName，全名缩小标注在 bar 上方
- 文字自动缩小字体适配窄条，最小 9px

#### Advanced — 按需加字段（跨季度多阶段排期）

所有 Advanced 字段都是可选的，不加就不渲染，不影响 Basic 用法。

```json
{
  "title": "Product Launch Plan",
  "theme": "dark",
  "timeRange": ["2025-10-28", "2026-04-10"],
  "phases": [
    { "name": "技术开发", "start": "2025-11-01", "end": "2026-01-31", "color": "blue" },
    { "name": "QA测试", "start": "2026-01-04", "end": "2026-02-28", "color": "orange" }
  ],
  "columns": [
    { "date": "2025-11-01", "label": "Nov", "desc": "产品设计" },
    { "date": "2025-12-01", "label": "Dec", "desc": "功能开发" }
  ],
  "separators": true,
  "groups": [
    {
      "name": "Core Module",
      "label": "开发 (11.29-1.09)\n测试 (1.06-1.31)",
      "tasks": [
        { "name": "技术开发", "start": "2025-11-29", "end": "2026-01-09", "color": "blue" }
      ],
      "subtasks": [
        { "name": "前端: 支付", "start": "2025-11-29", "end": "2026-01-09", "color": "blue", "row": 1 },
        { "name": "后端: 账户", "start": "2025-12-12", "end": "2025-12-31", "color": "orange", "row": 1 },
        { "name": "支付联调", "start": "2026-01-02", "end": "2026-01-30", "color": "orange", "row": 2 }
      ]
    }
  ]
}
```

**Advanced 字段说明**：
- `phases`：顶部阶段条，虚线框半透明背景，可重叠。渲染在 title 和 columns 之间
- `columns`：增强版 months，每列有 `date`/`label`/`desc`，画垂直虚线分隔。向后兼容 `months`
- `separators`：组间分隔线。`true` = 每组之间都画，`[0, 2]` = 指定组后画
- `label`（group 字段）：替代 `name` 作为左侧显示，支持 `\n` 换行多行标签
- `subtasks`（group 字段）：主任务下方的子任务行，bar 更窄字体更小。`row` 指定行号（从 1 开始），同 row 的 subtask 并排显示（注意时间不要重叠）
- `theme`：`"dark"` 暗黑模式，背景和文字颜色自动适配

**Advanced layout 参数**（均有默认值）：
- `subRowHeight`（默认 38）：subtask 行高
- `subBarHeight`（默认 24）：subtask bar 高度
- `subBarFontSize`（默认 10）：subtask 字号
- `phaseH`（默认 40）：阶段条高度
- `phaseGap`（默认 12）：阶段条和下方的间距
- `separatorWidth`（默认 2）：分隔线粗细
- `columnDescFontSize`（默认 10）：columns desc 字号

### timeline（时间线）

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

**字段说明**：
- `side`：标注线方向，`"top"` 或 `"bottom"`（不设则按奇偶交替）
- `annotation`：标注文字，支持 `\n` 换行
- `done: true`：名称后加 ✔️

### flowchart（流程图）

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

**字段说明**：
- `type`：`"rect"`（矩形）或 `"diamond"`（菱形判断）
- `branch: true`：标记为分支节点（从主流程偏移）
- `branchDirection`：`"left"` 或 `"right"`
- `direction`（edge）：`"down"` / `"left"` / `"right"` / `"up"`
- 主流程节点自动垂直排列，分支节点水平偏移

### layered（分层架构图）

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
  "arrows": [
    { "from": "UI", "to": "Backend", "label": "HTTP", "color": "blue" }
  ],
  "note": "底部备注"
}
```

**字段说明**：
- `sublayers`：嵌套子层（容器模式），外层画背景框
- `fullWidth: true`：单个 item 占满整行
- `style: "dashed"`：虚线边框
- `items`：可以是字符串（简写）或对象 `{ "text": "xxx", "color": "blue" }`
- `arrows`：层间箭头，`from`/`to` 匹配层的 `name`

### barchart（柱状图）

```json
{
  "title": "API Response Time",
  "subtitle": "Average latency (ms)",
  "style": "formal",
  "yLabel": "ms",
  "yMax": 500,
  "barColor": "blue",
  "showValues": true,
  "layout": { "barWidth": 80, "canvasWidth": 800, "chartHeight": 300 },
  "data": [
    { "label": "KYC", "value": 120 },
    { "label": "Deposit", "value": 340, "color": "red" },
    { "label": "Home", "value": 95, "color": "green" }
  ]
}
```

**字段说明**：
- `barColor`：全局柱子颜色，单个 data 的 `color` 可覆盖
- `showValues`：是否在柱子上方显示数值（默认 true）
- `yMax` / `yMin`：Y 轴范围（默认从数据推断）
- `layout.barWidth`：固定柱子宽度（不设则自动均分）
- `layout.barGap`：柱子间距（默认 15）
- 支持 `"style": "formal"` 切换为直角棱角分明风格

### mindmap（思维导图）

```json
{
  "title": "Module Map",
  "root": {
    "text": "Root Node",
    "color": "blue",
    "children": [
      {
        "text": "Category A",
        "color": "teal",
        "children": [
          { "text": "Leaf 1" },
          { "text": "Leaf 2" }
        ]
      },
      {
        "text": "Category B",
        "color": "orange",
        "children": [
          { "text": "Leaf 3" }
        ]
      }
    ]
  }
}
```

**字段说明**：
- 树状结构，根节点在左，向右水平展开
- 颜色：根节点默认 blue，第一层默认 teal，其余默认 gray
- 每个节点可设 `color` 和 `width`
- 连线自动折线（水平 → 垂直 → 水平）
- `layout.levelGap`：层级间水平距离（默认 180）
- `layout.siblingGap`：同级节点间垂直距离（默认 12）

## 设计理念

**模版 + 抽象 = 低成本创建图表**

生成器封装了 Excalidraw JSON 的冗余复杂度（坐标计算、元素属性、布局逻辑），config 只保留有意义的信息。

### Token 消耗对比

| 场景 | 直接编辑 .excalidraw JSON | 配置化脚本 | 节省 |
|------|--------------------------|-----------|------|
| 修改已有图 | ~6500 tokens | ~560 tokens | **~91%** |
| 新建一张图 | ~4500 tokens | ~350 tokens | **~92%** |

### 扩展方式

- **新增图表类型**：写一个 generator（参考现有的 ~150 行 JS），即可支持新类型
- **新建同类图表**：在 `configs/<type>/` 下新增 JSON
- **修改现有图表**：改 config → 重新 `node generators/<type>.js`

## 共享层 lib/elements.js

所有生成器的基础，提供：

| 函数 | 用途 |
|------|------|
| `text(id, x, y, w, h, str, opts)` | 文本元素 |
| `rect(id, x, y, w, h, opts)` | 矩形 |
| `diamond(id, x, y, w, h, opts)` | 菱形 |
| `line(id, x, y, points, opts)` | 线段/折线 |
| `arrow(id, x, y, points, opts)` | 箭头 |
| `ellipse(id, x, y, w, h, opts)` | 椭圆/圆 |
| `setStyle('formal'/'sketch')` | 切换风格模式 |
| `getColor(name)` | 获取颜色预设 `{ stroke, bg, text }` |
| `wrapExcalidraw(elements)` | 包装为 .excalidraw 文件格式 |
| `resetSeed()` | 重置随机种子（每个生成器开头调用） |

## 渲染依赖

- **Node.js**：生成 .excalidraw JSON
- **Playwright chromium**：渲染 PNG
  - 渲染器位置：`~/.claude/skills/excalidraw-diagram/references/render_excalidraw.py`
  - 用法：`cd` 到渲染器目录 → `uv run python render_excalidraw.py <file.excalidraw>`
  - PNG 输出在 .excalidraw 同目录，render.sh 会自动移到 `output/png/`
