# Generator 功能清单 & 验证矩阵

> 覆盖：timeline / layered / barchart / mindmap / milestone / stepper / cardgrid / matrix / table / profile
> flowchart 见 `flowchart-capabilities.md`，gantt 见 `gantt-capabilities.md`
> 最后更新：2026-03-20

## 状态标注

- ✅ 已实现 + 已验证
- ⚠️ 已实现 + 未充分验证
- ❌ 未实现

---

## timeline（时间线）

**验证 case**: sdk-init-phases (22 elements, 5 phases)

| 功能 | 状态 | 说明 |
|------|------|------|
| 基础阶段条 | ✅ | phases 数组 |
| 上下交替 | ✅ | side: top/bottom，默认奇偶交替 |
| annotation 标注 | ✅ | 支持 \n 换行 |
| done 状态 | ✅ | done: true 加 check 标记 |
| 自定义颜色 | ✅ | color 字段 |
| note 底部备注 | ✅ | note 字段 |
| style sketch/formal | ✅ | 风格切换 |

**缺口**: 无明显缺口，功能完备。验证 case 仅 1 个，可加更多场景。

---

## layered（分层架构图）

**验证 case**: wallet-sdk-arch (50 elements, 3 layers)

| 功能 | 状态 | 说明 |
|------|------|------|
| 基础分层 | ✅ | layers 数组，自上而下 |
| sublayers 嵌套 | ✅ | 层内子层 |
| fullWidth item | ✅ | 占满整行 |
| item 自定义色 | ✅ | { text, color } |
| dashed 层样式 | ✅ | style: "dashed" |
| 层间箭头 | ✅ | arrows 数组 |
| 箭头 label | ✅ | label 字段 |
| note 底部备注 | ✅ | note 字段 |

**缺口**: 验证 case 仅 1 个。缺少更复杂的多层嵌套 + 多箭头场景。

---

## barchart（柱状图）

**验证 case**: api-response (34 elements, 6 bars), api-response-formal

| 功能 | 状态 | 说明 |
|------|------|------|
| 基础柱状图 | ✅ | data 数组 + value |
| 全局柱色 | ✅ | barColor |
| 单柱自定义色 | ✅ | data[].color 覆盖 |
| 数值标注 | ✅ | showValues: true |
| Y 轴标签 | ✅ | yLabel |
| Y 轴上限 | ✅ | yMax |
| 固定柱宽 | ✅ | layout.barWidth |
| formal 风格 | ✅ | api-response-formal |

**缺口**: 不支持横向柱状图、堆叠柱状图、分组柱状图。

---

## mindmap（思维导图）

**验证 case**: frontend-tech-stack (126), wallet-sdk-modules (51), meeting-mindmap (39)

| 功能 | 状态 | 说明 |
|------|------|------|
| 树形水平展开 | ✅ | 根节点左，向右展开 |
| S 曲线连线 | ✅ | sCurvePoints 贝塞尔 |
| 多级嵌套 | ✅ | children 递归 |
| 自适应节点宽度 | ✅ | 文字长度决定宽度 |
| 自定义颜色 | ✅ | 按层级/按节点 |
| 自定义宽度 | ✅ | width 字段 |
| levelGap/siblingGap | ✅ | 布局参数 |

**缺口**: 不支持垂直展开、双向展开、折叠/展开。

---

## milestone（里程碑时间线）

**验证 case**: xfund-progress (28 elements, 5 items)

| 功能 | 状态 | 说明 |
|------|------|------|
| 菱形里程碑 | ✅ | 时间轴上菱形标记 |
| 上下交替卡片 | ✅ | side: top/bottom |
| 日期标签 | ✅ | date 字段 |
| subtitle | ✅ | 卡片副标题 |
| 自定义颜色 | ✅ | color 字段 |
| 自定义卡片宽度 | ✅ | width 字段 |

**缺口**: 验证 case 仅 1 个。不支持里程碑间连线/依赖。

---

## stepper（步骤条）

**验证 case**: onboarding (29 elements, 4 steps), i18n-demo-flow (29 elements, 4 steps)

| 功能 | 状态 | 说明 |
|------|------|------|
| 步骤圆圈 + 连线 | ✅ | 自动编号 |
| icon 自定义 | ✅ | 数字/emoji |
| tag 标签 | ✅ | tagColor 自定义 |
| desc 描述 | ✅ | 支持 \n |
| 进度状态 | ✅ | gray/pending → 空心圆 |
| 连线颜色跟随 | ✅ | 前一步 color |

**缺口**: 不支持垂直步骤条、分支步骤。

---

## cardgrid（卡片网格）

**验证 case**: framework-compare (30 elements, 4 cards)

| 功能 | 状态 | 说明 |
|------|------|------|
| 网格布局 | ✅ | columns 控制列数 |
| 卡片内容 | ✅ | icon + title + tag + bullets |
| 自定义颜色 | ✅ | color + tagColor |
| bullets 要点 | ✅ | 列表渲染 |

**缺口**: 验证 case 仅 1 个。不支持卡片内图片、卡片间连线。

---

## matrix（2x2 矩阵）

**验证 case**: swot (23 elements), i18n-vs-ally (23 elements)

| 功能 | 状态 | 说明 |
|------|------|------|
| 4 象限 | ✅ | 左上→右上→左下→右下 |
| 轴标签 | ✅ | xAxis + yAxis |
| 象限标题 | ✅ | quadrant.title |
| 条目列表 | ✅ | quadrant.items |
| 自定义颜色 | ✅ | quadrant.color |

**缺口**: 不支持 3x3 矩阵、气泡图叠加。

---

## table（对比表格）

**验证 case**: tech-comparison (38 elements, 4 cols x 6 rows)

| 功能 | 状态 | 说明 |
|------|------|------|
| 表头行 | ✅ | headers + headerColor |
| 数据行 | ✅ | rows 二维数组 |
| 列宽 | ✅ | columnWidths |
| 交替行底色 | ✅ | 自动奇偶 |

**缺口**: 不支持合并单元格、单元格内对齐控制、排序标记。

---

## profile（复合信息图）

**验证 case**: project-overview (53 elements, 3 sections)

| 功能 | 状态 | 说明 |
|------|------|------|
| stepper section | ✅ | type: "stepper" |
| cardgrid section | ✅ | type: "cardgrid" |
| bullets section | ✅ | type: "bullets" |
| 多 section 纵向堆叠 | ✅ | sections 数组 |
| section 标题 | ✅ | section.title |

**缺口**: 不支持 table section、timeline section、自定义 section 间距。

---

## 总览

| Generator | 验证 case 数 | 功能完备度 | 主要缺口 |
|-----------|-------------|-----------|---------|
| gantt | 10 + 13(group/layout) | ⭐⭐⭐⭐⭐ | 依赖箭头、进度% |
| flowchart | 18 | ⭐⭐⭐⭐⭐ | 泳道、hexagon |
| mindmap | 3 | ⭐⭐⭐⭐ | 垂直/双向展开 |
| barchart | 2 | ⭐⭐⭐ | 横向/堆叠/分组 |
| stepper | 2 | ⭐⭐⭐⭐ | 垂直/分支 |
| matrix | 2 | ⭐⭐⭐ | 3x3、气泡 |
| layered | 1 | ⭐⭐⭐ | 更多嵌套场景 |
| timeline | 1 | ⭐⭐⭐⭐ | 充分 |
| milestone | 1 | ⭐⭐⭐ | 依赖连线 |
| cardgrid | 1 | ⭐⭐⭐ | 图片、连线 |
| table | 1 | ⭐⭐⭐ | 合并单元格 |
| profile | 1 | ⭐⭐⭐ | 更多 section 类型 |
