# Gantt Generator — 功能清单 & 验证矩阵

> 闭环：功能 → test case → 渲染验证 → 回标状态
> 最后更新：2026-03-20

## 状态标注

- ✅ 已实现 + 已验证
- ⚠️ 已实现 + 未充分验证
- ❌ 未实现

---

## 一、布局模式

| 模式 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| Basic（简单排期） | ✅ | xfund-schedule, wallet-sdk | months + groups + tasks |
| Advanced（跨季度多阶段） | ✅ | complex-example, xfund-complex | phases + columns + subtasks |
| Group 模式 | ✅ | layout-render.js 内 gantt-group-* | timeGroupPlace 布局 |
| Dark 主题 | ✅ | wallet-sdk-dark, complex-example(dark) | theme: "dark" |
| Formal 风格 | ✅ | complex-example-light | style: "formal" |

## 二、时间轴

| 功能 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| months 月份标签 | ✅ | wallet-sdk, xfund-schedule | 基础月份圆点 |
| columns 增强标签 | ✅ | complex-example | date + label + desc |
| Today 红色虚线 | ✅ | wallet-sdk, complex-example | today 字段 |
| timeRange 自动推断 | ✅ | 无显式 timeRange 的 config | 从 tasks 日期推导 |
| timeRange 手动指定 | ✅ | wallet-sdk | [start, end] |
| weeklyGrid 周网格 | ✅ | complex-example | 竖虚线每周 |
| axisExtend 轴延伸 | ✅ | complex-example | 轴超出 task 范围 |

## 三、任务条

| 功能 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| 基础 bar（name+日期） | ✅ | 所有 gantt config | 默认渲染 |
| status 颜色（done/active/pending） | ✅ | wallet-sdk | 3 色状态 |
| 自定义 color | ✅ | complex-example | color: "purple" |
| done 标记 | ✅ | wallet-sdk | done: true 变暗色 |
| shortName 缩写 | ✅ | complex-example | 文字溢出时用缩写 |
| row 指定行 | ✅ | complex-example | 同组多行并行 |
| 日期碰撞自动拆子行 | ✅ | gantt-dense, gantt-overlap | 重叠 task 自动分行 |
| startLabel/endLabel | ✅ | complex-example | 自定义日期标签 |
| barPad 间距 | ✅ | complex-example | 相邻 bar 间填充 |

## 四、子任务（subtasks）

| 功能 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| 基础 subtask | ✅ | complex-example | 窄条，group 下方 |
| subtask row 指定 | ✅ | complex-example | 同组多行子任务 |
| subtask 碰撞拆行 | ✅ | gantt-dense | 自动分行 |

## 五、阶段条（phases）

| 功能 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| 基础 phase | ✅ | complex-example | 顶部半透明色条 |
| phasePlacement: dates | ✅ | complex-example | 用日期定位 |
| phasePlacement: columns | ✅ | complex-example-light | 用列序号定位 |
| phase color | ✅ | complex-example | 各阶段不同色 |

## 六、分组

| 功能 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| 基础 group（name+tasks） | ✅ | 所有 gantt | 行标签 |
| label 换行(\n) | ✅ | complex-example | 多行标签 |
| label2 副标签 | ✅ | complex-example | 第二行标签 |
| separators 分隔线 | ✅ | complex-example | 组间虚线 |
| groupBackgrounds 交替背景 | ✅ | xfund-schedule | 奇偶行底色 |
| phases+groupBackgrounds 冲突 | ✅(文档) | — | 已标注冲突规则 |

## 七、里程碑

| 功能 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| 基础 milestone（菱形） | ✅ | complex-example | task 内 milestone |
| milestone _atTop | ✅ | gantt-group-* | group 模式顶部菱形 |

## 八、图例

| 功能 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| 默认 3 色图例 | ✅ | wallet-sdk | done/active/pending |
| 自定义图例 | ✅ | complex-example | legend 数组 |

## 九、布局参数

| 参数 | 状态 | 默认值 | 说明 |
|------|------|--------|------|
| canvasWidth | ✅ | 1400 | 画布宽度 |
| labelWidth | ✅ | 120 | 左侧标签宽度 |
| rowHeight | ✅ | 82 | 行高 |
| barHeight | ✅ | 38 | 任务条高度 |
| subRowHeight | ✅ | 42 | 子任务行高 |
| subBarHeight | ✅ | 26 | 子任务条高度 |
| phaseH | ✅ | 44 | 阶段条高度 |
| columnLabelAlign | ✅ | center | 列标签对齐 |

---

## 验证 case 清单

| Config 文件 | 覆盖能力 | 元素数 |
|-------------|---------|--------|
| wallet-sdk | Basic + today + status + done | 59 |
| wallet-sdk-dark | Dark 主题 | 59 |
| xfund-schedule | Basic + 10组 + groupBackgrounds | 201 |
| xfund-complex | Advanced + phases + subtasks + 10组 | 200 |
| complex-example | Advanced 全功能（dark） | 152 |
| complex-example-light | Formal + phasePlacement:columns | 152 |
| app-launch | Basic + 4组 | 57 |
| data-pipeline | Basic + 5组 | 59 |
| frontend-redesign | Basic + 3组 | 42 |
| meeting-gantt | Basic + 3组 | 52 |
| gantt-group-* (10个) | Group 模式 timeGroupPlace | 44-134 |
| gantt-dense | 碰撞拆行压力测试 | 103 |
| gantt-overlap | 重叠 task 测试 | 53 |

## 能力缺口

| 优先级 | 缺口 | 说明 |
|--------|------|------|
| P3 | 依赖箭头（task→task） | 前置任务连线 |
| P3 | 进度百分比 | bar 内部分填充 |
| P3 | 资源分配标注 | 人员/团队标签 |
