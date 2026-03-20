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
| `"sketch"`（默认） | 手绘线条、等宽字体、圆角 | 草图、内部沟通 |
| `"formal"` | 直线、无衬线字体、直角 | 正式汇报 |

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
