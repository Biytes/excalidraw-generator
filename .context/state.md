# 工作状态

## Composition Engine 完成 (2026-03-17)

### 四层架构已实现
```
lib/elements.js     — 原子层（text, rect, diamond, line, arrow, ellipse, pill, hexagon, parallelogram）
                       + estimateTextWidth, genGroupId, themeColor, cubicBezier, sCurvePoints
lib/components.js   — 能力层（17 个 compound components）
lib/organic.js      — 自然化引擎（jitter, sizeJitter, roughnessVar, angleJitter）
lib/cli.js          — CLI 模板（12 个 generator 共享）
generators/*.js     — 生成器层（12 个，全部迁移到 components + cli）
scripts/            — 资产管理（catalog, to-library, verify-asset）
```

### Step 1: elements.js v2 ✓
- 所有 6 个工厂函数支持 `o.groupIds`
- falsy bug 修复（diamond/arrow/ellipse 的 strokeWidth/opacity）
- 新增 `estimateTextWidth()`、`genGroupId()`、`pill()`
- `resetSeed()` 同时重置 `_groupSeq`

### Step 2: components.js ✓（11 个组件）
- 从 generator 提取：titleBlock, tagBadge, card, legend, sectionHeader
- 新建：labeledArrow, titledBox, highlightGroup, stepCircle
- 形状组件：cylinder, cloud
- 统一返回格式：`{ elements, bounds: { x, y, w, h }, groupId }`

### Step 3: stepper.js 试点迁移 ✓
- 迁移到 titleBlock + stepCircle + tagBadge
- 29 元素，视觉一致

### Step 5: cylinder + cloud ✓
- 放在 components.js（不是 elements.js），因为是复合组件

### Step 6: organic.js ✓
- seeded PRNG（可复现）
- 4 种变换：jitter, sizeJitter, roughnessVar, angleJitter
- exclude 列表（如排除 text）
- 12/12 测试通过

### Step 7: 资产管理 ✓
- scripts/catalog.js — CRUD（init/add/list/search/remove）
- scripts/to-library.js — .excalidraw → .excalidrawlib 转换（单文件/目录/catalog 模式）
- scripts/verify-asset.js — 格式验证（JSON/元素/ID 唯一性/groupIds/containerId）
- assets/catalog.json 已初始化

### Step 8: lib/cli.js ✓
- `runGenerator(type, generateFn, summaryFn)` — 240+ 行重复代码 → 3 行

### Step 9: 全量迁移 ✓
- 12/12 generator 迁移到 `runGenerator()`
- 11/12 generator 迁移到 `titleBlock`（gantt 除外，用 ctx 对象）
- 5 个本地 `estimateTextWidth` 删除 → 用 elements.js 共享版本
- profile.js 迁移到 `sectionHeader` 组件
- 回归测试：24/24 文件元素数完全一致，25/25 验证通过

## 能力层扩充 (2026-03-17)

### elements.js v3 ✓
- `line()` 支持 `o.bg`（背景填充，多边形前置）
- 新增 `cubicBezier()` + `sCurvePoints()`（从 mindmap.js 提取）
- 新增 `hexagon()` + `parallelogram()` 多边形原子

### components.js v2 ✓（+6 个新组件）
- 连接线家族：`elbowConnector`（直角折线）、`curvedArrow`（S 形曲线）
- 分组/边界：`dashedBoundary`（虚线分组框）、`nodeGroup`（标题+虚线框）
- 更多组件：`statusBadge`（状态徽章）、`imagePlaceholder`（图片占位）

### mindmap.js 迁移 ✓
- cubicBezier/sCurvePoints 从本地删除 → import from elements.js
- 回归通过（51 元素不变）

## 当前 generator 清单 (12 个)
gantt, timeline, flowchart, layered, barchart, mindmap, milestone, stepper, cardgrid, matrix, table, profile

## 原子清单 (9 个)
text, rect, diamond, line, arrow, ellipse, pill, hexagon, parallelogram

## 工具函数 (5 个)
estimateTextWidth, genGroupId, themeColor, cubicBezier, sCurvePoints

## 组件清单 (17 个)
titleBlock, tagBadge, card, legend, sectionHeader, labeledArrow, titledBox, highlightGroup, stepCircle, cylinder, cloud, elbowConnector, curvedArrow, dashedBoundary, nodeGroup, statusBadge, imagePlaceholder

## 统一 Skill 重构 (2026-03-17)

### 文档重组 ✓
- SKILL.md 重写为 AI 入口（~120 行，决策树 + 快速总览）
- docs/generators.md — 12 种模板 config 完整规格
- docs/atoms.md — 9 原子 + 17 组件 API 参考
- docs/design.md — 8 视觉模式 + 3 设计原则（整理自 excalidraw-diagram）

### 参考文件迁入 ✓
- references/color-palette.md（标注已替代）
- references/element-templates.md（标注已替代）
- references/json-schema.md（标注已替代）

### AGENTS.md 更新 ✓
- 渲染器引用修复：excalidraw-diagram → 本地 render/
- 补完四层架构描述
- 补全 12 个 generator 清单

### render.sh 更新 ✓
- 加入 stepper, cardgrid, matrix, table, profile（7 → 12）

### excalidraw-diagram 已删除 ✓
用户手动执行 `rm -rf`（沙盒限制 AI 无法删）

### Gallery 展示厅 ✓
- `output/gallery.html` — 暗色主题，分类展示 + lightbox 放大 + 缩放平移 + 下载
- 按类型分组（Time/Flow/Structure/Data/Comparison/Composite）
- 每张图带标签：complexity/style/theme/language/element count
- Pending Review 区：待评审草稿，用户确认后才进正式模板
- 缩放：滚轮步进 + pinch 连续 + 双击切换 + 键盘 +/-/0/1

### 设计评审 SOP ✓
- SOP: `~/.claude/memory/sops/excalidraw-design-review.md`
- 已写入 SKILL.md 作为铁律
- 目录约定：png/ 正式 | png-verify/ 验证 | png-drafts/ 待评审

### 待评审草稿 (Pending Review)

**Stepper 重设计**（v1 已 pass，剩 v2-v6）：
- v2 Minimal — 进度线 + 点大小层级 + 日期
- v3 Card Path — 圆点 + 下挂卡片 + 日期
- v4 Timeline — 日期突出 + 竖刻度 + 进度覆盖
- v5 Segmented Bar — pill 分段 + 日期
- v6 Roadmap — 大圆节点 + 上下交错信息块

**Flowchart 示例**（原子组装 demo）：
- f1 Payment — 多分支 + 异常处理 + dashedBoundary
- f2 CI/CD — 横向流 + 并行 fan-out/converge
- f3 Decision Tree — 嵌套 diamond 深层路由

等用户在 Gallery 中评审确认。

## 声明式布局引擎 (2026-03-17)

### lib/layout.js ✓（v1）
- 三步算法：measure → place → route
- measure：根据 label + type 自动算节点 w, h
- place：网格布局 + colSpan 跨列居中
- route：自动端口选择 + 端口分散 + 碰撞检测 + 回环绕行
- 验证：f1（Payment Flow）声明式配置可用，f5（Microservice）基本可用

### lib/layout-cases.md — 路由 case 记录（7 个）
- Case 1: 回环边从右侧绕行
- Case 2: 多条回环线错开偏移
- Case 3: 同列直线不触发碰撞
- Case 4: 水平边碰撞从下方 U 形绕
- Case 5: 垂直边碰撞从侧面 S 形绕
- Case 6: colSpan 跨列节点居中
- Case 7: 短标签放源端，长标签放中段

### 工作模式
case-by-case 积累 → 足够多时提取共性规则。不提前设计通用引擎。

### 全量验证完成（f1-f6）
- f1/f3/f4 质量好，f2/f5/f6 中等可用
- 6 张 PNG 在 output/png-drafts/layout-test-f{1-6}.png
- 声明式配置在 output/layout-test.js
- Gallery 已新增 "Layout Engine Test" 绿色模块（output/gallery.html）
- **用户正在评审，即将给出反馈**

### 关键文件索引（compact 恢复用）
- `lib/layout.js` — 布局引擎（measure → place → route）
- `lib/layout-cases.md` — 11 个 case 记录 + 全量审查结果表
- `output/layout-test.js` — 6 张图的声明式配置 + 渲染器
- `output/gallery.html` — Gallery 展示（含 Layout Engine Test 模块）

### SOP：自循环改进
1. 生成（node output/layout-test.js）
2. 渲染（cd render && for f in f1-f6 渲染 PNG）
3. 审图（Read PNG，找问题）
4. 记 case（追加到 lib/layout-cases.md）
5. 改代码（修 lib/layout.js）
6. 回到 1

## Round 1+2 路由修复详情 (2026-03-17)

### 已完成的引擎改动（lib/layout.js ~920 行）

| Fix | 位置 | 改了什么 |
|-----|------|---------|
| R1-Fix 1 | autoPort() | colSpan 感知：对方 col 在 span 内 → 强制垂直端口 |
| R1-Fix 2 | distributePortOffsets() Phase 2 | fan-out：同源多目标不同行 → 按上/下分配 fromSide |
| R1-Fix 2b | Phase 2 | colSpan 节点 fan-out 时 toSide 始终用对向垂直端口 |
| R1-Fix 3 | checkLBend() | L-bend 第一段方向必须匹配 fromSide |
| R1-Fix 4 | TURN_COST | 20（强烈鼓励少拐弯） |
| R2-Fix 0 | place() | colSpan 节点不指定 w 时自动填充 span 宽度 |
| R2-Fix 1 | Phase 2b (新增) | fan-in：同目标多源上下都有 → 分离 toSide。条件：只在 hasAbove && hasBelow 时生效 |

### 已完成的 Config 改动

| 图 | 文件 | 改了什么 |
|----|------|---------|
| f5 | layout-test.js + astar-spike.js | GW col:0 colSpan:4 自动全宽；topics 移到 col:4/5 row:2；aux 移到 col:4/5 row:3；DB 上提到 row:3；删 Redis Cache；新增 Messaging group；新增 topic→aux 边 |
| f6 | layout-test.js + astar-spike.js | 完全重排：Alert 居中 col 1；监控/人工分 col 0/2；主干沿 col 1；并行动作同行 row 5 col 0/1/2 |

### 各 test case 当前状态 + 已知问题

**f1 Payment Flow** — 用户未报告新问题，回环走右侧 A*(4) 是正确行为。

**f2 CI/CD Pipeline** — Round 1 修了 fan-out，Round 2 加了 fan-in Phase 2b。Phase 2b 条件改过一次（从 `!hasAbove && !hasBelow` 改为 `!hasAbove || !hasBelow`），test/lint→deploy 应该仍被正确分离（有上有下），但**需重新渲染验证**。

**f3 User Decision Tree** — 用户曾反馈菱形居中问题（P6），未修复，低优先。

**f4 E-Commerce** — **用户明确说"又歪了"**：
- `o2→o3`：A*(6) 289px 大绕行。根因：c_cancel (col 1 row 4) 挡路。**修复方案**：c_cancel 移到 col 2 row 4。
- `c_pay_d→o3`：L-BEND，Phase 2b 条件修正后 toSide 恢复为 autoPort 的 'left'（不再被强制 'top'）。但需看渲染效果确认。

**f5 Microservice** — **用户说有问题但未详述具体位置**。诊断数据显示主干全 STRAIGHT，但我看诊断就说"完美"是幻觉。需要下一个 session 逐条看边的实际渲染效果。可能的问题：跨 group 的边路径、group 视觉重叠。

**f6 Incident Response** — **用户说有问题但未详述具体位置**。从"灾难"改善到了基本结构，但 assign→act_comm 和 assign→act_doc 走 A*(5)（act_fix 在中间挡了对角路径），可能视觉不佳。

### 已知引擎缺陷

1. **L-bend 不验证 toSide**：只验 fromSide 不验 toSide，可能导致箭头水平接近但端口在顶部
2. **Phase 2 fan-out toSide 选择**：非 colSpan 非同列时选 left/right，不一定最优
3. **A* 微偏移**：路径点可能有 ±2-8px 偏移，不完美正交

### 重要警告给下一个 session

**不要信诊断数据说"STRAIGHT"就下结论"完美"。必须自己看 PNG。**

PNG 位置：`output/png/layout-test-f{1-6}.png` 和 `output/png/astar-f{1-6}.png`

渲染命令：`bash render.sh`（在 skill 根目录执行）

### 新增文档

- `docs/layout-config-guide.md` — config 编写指南（路径思维、反模式、诊断方法）
- SKILL.md 已更新引用

## Round 3: 箭头修复 + 通用化 (2026-03-17)

### 已完成

| Fix | 文件 | 内容 |
|-----|------|------|
| P0 bbox | elements.js | `_ptsBBox()` 遍历所有点算 width/height，修复多点箭头 bbox |
| P1 正交化 | layout.js | A* 首尾段 snap 到正交，消除微偏移斜线 |
| P2 fan-out | layout.js | Phase 2 从 row-based 改为 column-aware：左目标→left port，右→right，同列→vertical |
| P2b fan-in | layout.js | Phase 2b 同样 column-aware：左来源→left 入口，右→right |
| 新 case | layout-test.js | f7-f10（flow 模式扩充）+ g1-g3（非 flow 通用性验证） |

### 13 个 test case 全景

**Flow (route 质量测试)**:
f1 Payment, f2 CI/CD, f3 Decision Tree, f4 E-Commerce, f5 Microservice,
f6 Incident, f7 Approval, f8 ETL, f9 Event-Driven, f10 Release Pipeline

**Non-flow (place 通用性测试)**:
g1 Kanban Board (place only), g2 Tech Comparison (place only), g3 Layered Architecture (place+route)

### 关键修复效果
- f6 X 交叉：**已消除** — Alert 从 left/right 分叉，不再从 bottom 重叠
- f6 分配处理人 fan-out：left/bottom/right 三向分发，不再重叠
- place() 通用性：kanban/matrix/layered 三种非 flow 场景验证通过

### 剩余问题
- f4 E-Commerce: o2→o3 绕行（c_cancel 挡路，需移到 col 2）
- f5 跨 group 边: svc→topic 路径质量待优化
- Label-edge overlap: group 标题与边路径重叠（低优先）

### Round 3 修复效果（补充）
- f7 back-edge 走左侧：修改重提→提交申请 路径干净
- f8 config 优化：Warehouse 移到 row:2（与 Transform 同行），直线连接
- f6 back-edge 走右侧：同列 back-edge 不再穿 parallel group
- f5 colSpan fan-in 修复：Phase 2b 对 colSpan 目标 span 内来源不覆盖 autoPort
- waypoints 支持：config 中手动指定边的中间点，跳过 A*
- validateRouting()：结构化自校对（端口方向、拐弯数、不穿 group、不交叉）
- 13/13 routing spec passed

## Round 4: 通用布局架构 (2026-03-18)

### 架构升级：pluggable place strategies

```
measure()  → 通用（所有类型共享）
place()    → 策略分派（按 layout.type）
route()    → 通用（所有有边的类型共享）

layout.type = 'grid'  →  gridPlace()   ← 已实现
layout.type = 'time'  →  timePlace()   ← 待实现
layout.type = 'bar'   →  barPlace()    ← 待实现
layout.type = 'tree'  →  treePlace()   ← 待实现
layout.type = 'free'  →  freePlace()   ← 待实现
```

### 覆盖计划

| 策略 | 覆盖 generator | 状态 |
|------|---------------|------|
| gridPlace | flowchart, layered, cardgrid, matrix, table, stepper, milestone | ✅ 已实现 |
| timePlace | gantt, timeline | ✅ 已实现 (t1, t2) |
| barPlace | barchart | ✅ 已实现 (b1, b2) |
| treePlace | mindmap | ✅ 已实现 (tr1, tr2) |
| freePlace | profile | ✅ 已实现 (fr1, fr2) |

### 自循环 prompt
`LOOP-PROMPT.md` — 粘贴给新 session 即可自动跑

### 全部 place 策略已完成

23 个 test case 全部通过（f1-f10 flow, g1-g3 non-flow, t1-t2 time, b1-b2 bar, tr1-tr2 tree, fr1-fr2 free）。

layout engine 从 "只能画 flowchart" 升级为 "覆盖全部 12 种 generator 的通用布局引擎"。

### 各策略核心算法
- `gridPlace()` — 网格行列 + colSpan 跨列居中
- `timePlace()` — `(date - t0) * pxPerMs → x`，auto range，barWidthMode
- `barPlace()` — `value / yMax * chartHeight → barH`，从底部向上生长
- `treePlace()` — 递归 calcHeight + placeNode，水平展开
- `freePlace()` — section 分组 → 纵向堆叠 → 横向排列自动换行

### Batch 验证体系 (2026-03-18)
- `output/batch-test.js` — 自动生成 + 结构化验证
- 50 case: flow 10/10, bar 10/10, tree 10/10, free 10/10, time 4/10
- 验证项：overlap, bounds, text_fit, canvas_size, edge_integrity
- 唯一系统性问题：timePlace 短 bar TEXT_OVERFLOW（预期行为）

### 用户 Gallery Review 反馈 (2026-03-18)
**routing 灾区**（全部延期到 ASCII-first）：
- f2: fan-out/fan-in 在 parallel group 边界交叉
- f5: 箭头穿过 group 标签文字 + 穿过 Data group 边界
- f8: Source DB 1→4 fan-out 箭头挤一起
- f9: Events group 内 X 交叉 + group 间不明元素
- f10: diamond 处正向边和回退虚线重叠

**肯定**：
- g3 Layered 还行（4 层分层清晰）
- barPlace / treePlace 做得不错
- 0 overlap 已解决

**其他**：
- g1 Kanban "不知道说干嘛的" → 换有意义的 case
- fr1 Team Profile 太简单
- f3 Decision Tree "确实也不差"

### Bug fixes (2026-03-18)
- 菱形文字垂直居中：`y + h*0.3` → `y + (h - textH) / 2`
- t2 右侧裁切：timePadR 5% → 10%，totalW += 80
- t1 里程碑重叠：rowGap 8 → 24
- barPlace min width：感知 estimateTextWidth，确保 bar 装得下标签

### Complex gantt via layout engine (2026-03-18)
- gantt1_config: 121 elements, 5 groups, 24 nodes
- 装饰层增强：_phases, _columns, _ganttGroups, _legend
- 对标 generators/gantt.js 的 complex-example 配置

### Round 5 改进 (2026-03-18)

**Post-node overlay 渲染模式**：
- 列竖线（半透明 opacity:30）渲染在 nodes 之上，不被 bar 遮挡
- Today 红色虚线重绘在最顶层
- Bar 日期标签（M/D 格式）渲染在 bar 下方
- **碰撞检测**：同行标签按 x 排序，间距 < 35px 的跳过，避免重叠

**Test case 替换/增强**：
- g1: Kanban Board → **Product Roadmap**（季度×类别 5×5 矩阵，清晰表达产品规划）
- fr1: Team Profile(3 sections, 12 nodes) → **Developer Profile**(5 sections, 30 nodes)

**gantt1 视觉打磨（对标原版 gantt generator）**：
- 间距：rowHeight 34 + rowGap 28 ≈ 62px/行（接近原版 82px）
- pxPerDay: 3.5 → 5.5（更宽水平展开）
- 列标签：12px → 18px，右对齐（对标原版 22px）
- Phase bars: 26px → 40px, fontSize 11 → 18
- Group 分隔线：全宽虚线（对标原版 dashed separators）
- 列竖线：实线 → 虚线 #c0c0c0
- 轴线：时间区 → 全宽 2px
- 背景：gantt 模式禁用 row stripes，改用干净白底
- Group 标签：fontSize 11→14 name + 10 desc
- bar 文字：添加 verticalAlign: 'middle'

**Batch 验证**：
- 30 case: flow 6/6, bar 6/6, tree 6/6, free 6/6, time 2/6
- time TEXT_OVERFLOW 是预期行为（短 bar 装不下文字，甘特图固有限制）

### Round 6: gantt1 对标 replica-gantt 结构性修复 (2026-03-18)

**5 个结构性差距全部修复**：

1. **可变行高** (lib/layout.js timePlace)
   - 自动检测子任务行（`_isSubtask` 节点）
   - 新增 `subRowGap` 配置：子任务行间距 18（vs 主任务 34），SUB_ROW=46 vs MAIN_ROW=82
   - 新增 `groupGap` / `groupGapRows`：组间额外间距 20px
   - 输出 `rowYMap` 累积 Y 映射表到 meta

2. **左侧标签拆分** (output/layout-test.js 渲染层)
   - SPLIT MODE：`mainRows` → label 居中主行区域，`label2` → 居中子任务区域
   - SIMPLE MODE：单行组 label 居中整个行范围
   - 不再显示 group name（对标 replica）

3. **组背景控制** — `bg: false` 可选关闭背景色（后 3 组无背景）

4. **分隔线细化** — strokeWidth 2→1 对标 replica

5. **渲染层 rowToY** — 全部改用 `meta.rowYMap`（可变行高映射）

**架构决策**：
- Layout engine（通用算法）：可变行高 + 组间距 + rowYMap 输出
- JSON config（per-chart）：subRowGap, groupGap, groupGapRows, mainRows, label2, bg
- 渲染层（视觉装饰）：标签拆分 + 背景控制 + rowToY 适配
- 自动推导（减少配置负担）：子任务行检测从 `_isSubtask` 节点推导

**gantt1 config 新增字段**：
```json
layout.subRowGap: 18,
layout.groupGap: 20,
layout.groupGapRows: [4, 10, 11, 12],
_ganttGroups[].bg: false,
```

**验证**：10/10 test case 通过，0 回归

### 关键文件
- `lib/layout.js` — 引擎核心（5 个 place 策略 + A* route + treeCurveRoute + validateRouting）
- `output/layout-test.js` — 10 case + routing spec（含 gantt1）
- `output/batch-test.js` — 批量生成 + 自动验证（30 case）
- `scripts/replica-gantt.js` — 金标准参考（不改）
- `LOOP-PROMPT.md` — 自循环 prompt

## 待执行：简单甘特(t1/t2)样式对齐原 generator (2026-03-18)

**背景**：layout engine 的简单甘特（t1/t2）视觉质量明显低于原 `generators/gantt.js`（App Launch Plan / Data Pipeline Migration 风格）。用户说"太丑了"。

**Plan 文件**：`~/.claude/plans/partitioned-juggling-manatee.md`

**6 项差距**：
1. Bar 占行比太高（71% vs 参考 46%）→ rowHeight 48→40, rowGap 20→42
2. 轴线太粗（2px vs 1px）→ 简单模式 strokeWidth 1，起点从 timeAreaLeft
3. Today 线太粗太长（2.5px）→ 统一 2px，长度限制在内容区
4. **月份竖虚线不该有**（关键）→ 简单模式去掉竖虚线，只保留圆点+文字
5. 图例 box 太小（16×12 vs 20×16）→ boxW 20, boxH 14
6. 相邻 bar 无缝衔接 → 暂不修（nice-to-have）

**修改范围**：
- `output/layout-test.js`（config 层 + 渲染层，5 处改动）
- 不改 layout.js 引擎、不改 generators/gantt.js、不改 complex gantt

**验证**：node output/layout-test.js 通过 → 渲染 t1/t2 PNG → 逐项对比参考图

**状态**：Plan 已完成，待执行

## Node Type Registry 重构完成 (2026-03-18)

### 架构
```
lib/node-types/
  index.js       ← 注册表（measure/render/getPort/obstaclePad 统一分发）
  rect.js        ← rect + 时间 bar 变体（含 fitLabel）
  diamond.js     ← 菱形（+ portSpreadRange 覆盖）
  ellipse.js     ← 椭圆
  hexagon.js     ← 六边形
  parallelogram.js ← 平行四边形
  pill.js        ← 胶囊
  milestone.js   ← 里程碑（+ portSpreadRange 覆盖）
  cylinder.js    ← 圆柱体（调 components）
  cloud.js       ← 云朵（+ getPort/obstaclePad 覆盖）
  card.js        ← 富卡片（icon+tag+bullets）
```

### 接口（每个 type 文件）
- `measure(node)` → { w, h }         **必须**
- `render(node)` → [elements]         **必须**
- `getPort(node, side, gap)` → { x, y }  可选（默认 bbox 中心）
- `portSides` → ['top',...]              可选（默认全部 4 方向）
- `portSpreadRange(node, side)` → number  可选（默认 w 或 h）
- `obstaclePad` → number                 可选（默认 10）

### 调用方改动
- `lib/layout.js` — measure() 和 getPort() 委托给注册表；A* 避障用 nodeTypes.getObstaclePad(n)
- `output/layout-render.js` — renderNode() 委托给注册表

### 验证
- 20/20 layout-render test case 通过
- routing spec 全过
- batch-test: flow 6/6, bar 6/6, tree 6/6, free 6/6, time 2/6（TEXT_OVERFLOW 预期）

### 扩展方式
加新 type = 新建 `lib/node-types/xxx.js` + index.js 注册一行。不改 layout.js 不改 layout-render.js。

### t1 milestone 碰撞修复
- 日期标签碰撞检测增加 milestone 位置感知，避免 bar 日期和 milestone 标签重叠

## Round 7: 全面校对修复 + 压力验证 (2026-03-18)

**Plan**: `~/.claude/plans/linked-zooming-cloud.md`

### Phase 1: Config 层修复 ✓
- f4 ecommerce: c_cancel 从 col:-1 移到 col:2，消除负列
- f5 microservice: svc→topic 边改实线红色（去掉 dashed），跨组更醒目
- f9 event-driven: cross-subscribe 虚线从 gray 改 orange/purple，区分度好

### Phase 2: 引擎层修复 ✓

| Fix | 文件 | 内容 |
|-----|------|------|
| autoPort 对角线 L-bend | layout.js autoPort() | 缓坡→水平出+垂直入(right→top)；陡坡→垂直出+水平入。消除"贴边走"的丑 L-bend |
| Phase 2b fan-in 行感知 | layout.js distributePortOffsets | 左侧来源跨行（上+下都有）→ 按行分散到 top/bottom，不再全挤 left |
| fan-in spacing 动态上限 | layout.js Phase 3 | `min(span/(n+1), 30)` → `min(effectiveSpan/(n+1), effectiveSpan*0.3)` + portSpreadRange 感知 |
| snapToOrthogonal | layout.js | A* 首尾段 snap 到正交，消除 8px 精度微偏移 |
| isBackEdge 扩展 | layout.js | `backEdgeSide` 也视为 back-edge（之前只认 `backEdge: true`） |
| back-edge 不参与端口分散 | layout.js Phase 1 + route() | Phase 1 跳过 back-edge → null edgePorts；route() 中 back-edge 优先处理，在 null check 之前 |

### Phase 3: 5 个压力验证 case ✓

| Case | 场景 | 结果 |
|------|------|------|
| flow-wide-fanout | 1→6 + 6→1 | ✅ fan-out/fan-in 分散正常 |
| flow-deep-chain | 8 级串行 + 2 回退 | ✅ 两条 back-edge 走右侧互不重叠 |
| flow-cross-group | 3 group + 跨组对角 | ✅ 跨组路由正确 |
| gantt-dense | 23 bar 密排 | ⚠️ 预期退化（极短 bar 文字截断） |
| gantt-mixed | 主任务+子任务+milestone | ✅ 可变行高 + milestone 渲染正确 |

### Phase 4: 验证通过 ✓
- 33 case 全部生成通过
- routing spec 全过
- 关键 case PNG 目视检查通过

### 总 case 数：33（原 28 + 新增 5 压力测试）

### LOOP-PROMPT.md 已更新
- 从"place 策略扩展"更新为"质量打磨 loop"
- 包含完整的检查清单、引擎核心机制说明、debug 指南

### Round 7.1 视觉修复 (2026-03-18)

**Fix 列表**：
1. 副标题和 group 标签重叠（5 config startY 60→80/100）
2. flow-ecommerce 底部断裂（c5/c6 行号 8,9→7,8）
3. flow-release back-edge 穿 Test（rowGap 50→60）
4. gantt-mixed milestone 裁切（padX 60→100）
5. 日期标签间距（barBottom+2→+6）

**新增 8 个 case**（总 37 case）：
- 压力测试 5: flow-wide-fanout, flow-deep-chain, flow-cross-group, gantt-dense, gantt-mixed
- 随机生成 4: flow-state-machine, flow-nested-groups, flow-horizontal, gantt-overlap
  - flow-horizontal ✅ 质量好
  - gantt-overlap ✅ 质量好
  - flow-state-machine ⚠️ back-edge 穿 Error 区域（config 问题）
  - flow-nested-groups ⚠️ outer group 包住标题（config 问题）

### 待做：Config 约束规则 + Validator (2026-03-18)

**根因分析**：引擎本身 OK，问题在 config 编写没有约束。AI（包括我自己）写 config 时在猜参数值，频繁踩坑。

**Plan**：并行做 A+B
- A: 把 config 约束规则写到 docs/layout-config-guide.md（已有旧版，需要重写）
- B: 在 layout.js 加 validateConfig() 函数，自动检测常见 config 错误
- 规则定义一条，validator 实现一条，同步推进

**已知约束规则（已文档化 docs/layout-config-guide.md + 已代码化 layout.js validateConfig）**：
1. C1: 有 row:0 group 时 startY ≥ 100
2. C2: group rows 不能用负数
3. C3: backEdgeSide 选空旷侧
4. C4: 有 milestone 时 padX ≥ 80
5. C5: 嵌套 group 起始行不能相同
6. C6: 同格不能有两个节点（仅 grid）
7. C7: 边引用的节点必须存在

## ✅ 已解决：箭头曲线化问题 (2026-03-18)

### 误判经过
一度以为是 Excalidraw 0.18 版本问题（多点 arrow 渲染成 spline）。尝试 densifyOrthogonalPts、elbowed:true、pin 版本到 0.17/0.16 均失败或有副作用。

### 实际根因
1. **autoPort 对角线端口选择不当**（已修 → right→top L-bend）
2. **densifyOrthogonalPts 给多点箭头加了多余中间点**（已回滚）
3. Excalidraw 0.18 + `roundness: null` 渲染直角 L-bend 是**正常的**，无需改版本或改 line+arrowhead

### 当前状态
- `roundness: null` 在 0.18 下正确渲染直角折线 ✅（已用对照实验验证）
- densify 回滚后 arch-layered / flow-cicd 等复杂图恢复正常 ✅
- `densifyOrthogonalPts` 死代码已从 elements.js 删除 ✅

### 已完成且有效的改动（保留）
- autoPort 对角线 L-bend：right→top（不再 right→left 贴边走）
- Phase 2b fan-in 行感知：左侧来源跨行 → top/bottom 分散
- back-edge 不参与端口分散 + isBackEdge 扩展 backEdgeSide
- snapToOrthogonal（A* 首尾段正交化）
- validateConfig C1-C7 ✅（15 个 config issue 全部修复，0 violations）
- 5 压力测试 + 4 随机生成 case（共 37 case）
- gallery.html 同步 + AGENTS.md gallery 纪律
- LOOP-PROMPT.md 更新

### 关键文件
- `~/.claude/plans/linked-zooming-cloud.md` — 方案详情
- `render/render_template.html` — 渲染器（不改，保持 unpinned 0.18）

## 待修 Routing 问题 (2026-03-18 校对)

| 问题 | 位置 | 严重度 | 修法 |
|------|------|--------|------|
| fan-out/fan-in 在 parallel group 边界交叉 | flow-cicd | 中 | Phase 2 端口分配：Build fan-out 走 top/bottom 不走 right 分叉 |
| 1→4 fan-out 路径挤在一起 | flow-etl | 中 | Source DB 多目标不同行时分散端口 |
| 回退虚线和正向线重叠 | flow-release | 小 | backEdge 偏移间距加大（30→50） |
| 跨组边穿过 group 标签文字 | flow-microservice | 中 | group 标签避让（标签下移或边路由上移） |

### 已确认 OK 的
- flow-payment ✅（经典流程，路由质量好）
- flow-approval ✅（多级审批+驳回，routing spec 通过）
- flow-event-driven ✅（cross-subscribe 对角线干净）
- flow-ecommerce ⚠️（之前有 o2→o3 绕行问题，待验证）
- gantt 系列 ✅（gantt-timeline/sprint/product-launch/xfund/app-refactor 视觉质量和原 generator 接近）

### 已完成的校对改名清理
- PNG 语义化改名完成（flow-*/gantt-*/arch-*/bar-*/tree-*/grid-*/profile-*）
- 废文件全部清理（spike JS + bak + 废 PNG + png-drafts/）
- gallery.html 更新（新名字 + 路径修复 + 更新时间）
- Node Type Registry 架构重构完成（11 files in lib/node-types/）
- milestone 渲染改版（日期上方 + 标签右侧）

## Quality Cleanup 完成 (2026-03-19)

### 已完成
1. **死代码清理** — `densifyOrthogonalPts` 从 elements.js 删除
2. **15 个 config issue 全部修复** — 0 violations
   - C1 (startY): route-L3-fanout3, flow-ecommerce, flow-etl, arch-layered → startY ≥ 100
   - C3 (backEdgeSide): flow-release → 改 right; flow-state-machine → 重构布局(idle 独占 row:0)
   - C4 (padX): 8 个 gantt config → padX ≥ 80
   - C2 (neg rows): flow-nested-groups → 所有节点下移 1 row，outer group rows:[0,3]
3. **37/37 case 全部通过** — routing spec 全过
4. **全量渲染 + 审图** — 37 个 layout case + 所有 generator case 渲染成功

### 全量审图完成 (2026-03-19)
- **37/37 逐张过 14 项检查清单**
- **32 clean pass + 5 已知/预期瑕疵**
- **0 新发现 P0/P1 问题**
- 审图记录：`output/audit-issues.md`

### 修复 (2026-03-19 batch 2)
- **端点 gap 3→8**：lib/node-types/index.js defaultGetPort — 箭头不再穿入节点
- **cloud 位置**：flow-microservice ext_pay col:4→2 + padY 120 — 云朵不再裁切
- **ETL fan-out**：src→e2 fromPort top→right — 出口分散到 3 方向

### 新增 10 个随机 case (2026-03-19) → 总 47 case
flow-oauth, arch-hexagonal, flow-error-cascade, grid-skill-matrix, tree-design-system,
bar-api-latency, flow-saga, gantt-db-migration, flow-bluegreen, profile-project
覆盖：OAuth2 流程、六角架构、错误级联、技能矩阵、组件树、延迟柱状、Saga 事务、DB 迁移甘特、蓝绿部署、项目概况卡

### 已知可接受瑕疵（延期）
- P2: flow-wide-fanout — 6→1 fan-in 到 Aggregator 拥挤（压力测试预期）
- P2: gantt-dense — 极短 bar 文字截断（预期行为）
- P2: flow-event-driven — cross-subscribe 交叉（语义正确）

## 生产化校验体系 (2026-03-21)

### 新增文件
| 文件 | 用途 |
|------|------|
| `lib/validate.js` | config 入口校验（12 generator 规则 + fuzzy match）+ `suggestImprovements()` 最佳实践建议 |
| `lib/validate-output.js` | fidelity check（config→输出一致性）+ quality check（NaN/重叠/越界/箭头交叉/穿越节点） |
| `scripts/guard-check.sh` | 新增 generator/原子 同步检查（validate 规则/fidelity 规则/SKILL.md/capabilities） |
| `scripts/regression-test.sh` | JSON baseline 回归对比 |

### 修改文件
| 文件 | 改动 |
|------|------|
| `lib/cli.js` | 统一接入 validateConfig + checkFidelity + checkQuality + suggestImprovements |
| `scripts/verify-all.sh` | 5 步验证：layout engine → generators → render → **visual quality scan** → guard check |
| `SKILL.md` | +选型直觉表 +Quick Start 推荐写法 +常见错误 +验证协议 +LLM 必读关键点 |
| `AGENTS.md` | +10 条踩坑 +变更纪律 +AI 交互通道设计 |

### gantt.js 改进 (2026-03-21)
| 改动 | 说明 |
|------|------|
| group.color 继承 | renderBar 新增 groupColor 参数，group 颜色自动传给 task |
| 自动拆行 | 同组 task 时间重叠时贪心分行，不需要手动标 row |
| 行标签居中 | 延迟到整组渲染完后，垂直居中于所有行 |
| 日期标签合并 | 像素距离 < 25px 的日期标签自动合并为分割节点 |
| legend 自动推断 | 无 config.legend 时从 group color / task status 推断 |
| 依赖箭头 | renderDependencies — FS 模式，Z-bend/直线/绕行路径 |

### verify-all.sh 当前报告
```
14 passed, 0 failed
96 .excalidraw, 99 .png
视觉质量：10 files with issues (20 crossings, 3 piercings)
Guard: All synced
```

### 视觉质量已知问题（warning，不阻断）
- arch-layered: 2 cross — API→Service 层多对多交叉
- flow-bluegreen/deep-chain/ecommerce/error-cascade/state-machine: 各 1 cross
- flow-cross-group: 5 cross + 1 pierce
- flow-event-driven: 3 cross
- flow-ticket-swimlane: 2 cross
- flow-wide-fanout: 3 cross

### 新增 config
- `configs/gantt/meeting-schedule.json` — 前端周会排期（验证 group color + 自动拆行）
- `configs/gantt/dependency-demo.json` — 依赖箭头演示
- `configs/gantt/meeting-gantt.json` — Q2 产品排期

### Commits (2026-03-21)
```
2b58ebc docs(AGENTS): session 知识沉淀 — 踩坑记录 + AI 交互通道
0f22364 fix(validate): today 建议降级
04a7761 feat(validate): config 最佳实践建议系统
0ca8960 feat(gantt,validate): 箭头交叉检测 + gantt 自动拆行/颜色继承/日期合并
46fb77d feat: 生产化校验体系 — validate + fidelity + guard + SKILL.md 改造
```

## 计划文件
~/we-the-best/plans/2026-03/skill/0317-excalidraw-composition-engine.md
~/we-the-best/plans/2026-03/skill/0317-arrow-routing-fix.md
~/.claude/plans/partitioned-juggling-manatee.md — 简单甘特 t1/t2 对标原 generator
~/.claude/plans/linked-zooming-cloud.md — Node Type Registry 架构

## colorTheme 配色系统 (2026-03-21)

### 状态：已完成 ✅

21 套配色方案，config 加 `"colorTheme": "pastel"` 即可切换。

**文件改动**：
- `lib/palettes.js` — 新增，21 套色板数据
- `lib/elements.js` — setColorTheme/getColorTheme + getColor 读活跃色板
- `lib/cli.js` — 每个 config 前设 colorTheme
- `src/mcp-server.mjs` — 同上
- `lib/validate.js` — colorTheme 合法性校验 + 模糊建议
- `.context/plans/0321-color-themes.md` — 完整调研 + 实现计划

**分类**：柔和 4 套 / 自然 4 套 / 冷调 4 套 / 鲜明 4 套 / 数据可视化 4 套 + default

**关键设计**：resetSeed() 不重置 colorTheme（外部输入 vs 内部状态分离）

---

## feishu-writer × excalidraw-gen 协作 (2026-03-21)

### 状态：准备中

**协作模式**：feishu-writer MCP（消费方）通过 excalidraw-gen MCP（生产方）生成图表，case 文件作为异步反馈通道。详见 AGENTS.md「跨 MCP 协作模式」。

### 已完成
- [x] feishu-writer 侧计划确认 — `~/.claude/plans/serene-hopping-stallman.md`
- [x] case 记录路径约定 — feishu-writer 写 `inbox/pipeline-issues.md`，excalidraw-gen 读+修
- [x] MCP suggestImprovements 集成 — generate_diagram 和 validate_config 都返回改进建议
- [x] inbox/ 目录创建 + .gitignore
- [x] 项目清理 — 删 SKILL.md.bak, LOOP-PROMPT.md, references/, output/png-verify/, .DS_Store

### 待确认
- [ ] 第一个真实 case 试跑
- [ ] gantt 中文长 task 名表现验证
- [ ] 考虑 MCP `generate_and_render` 合并 tool（不阻塞）

### feishu-writer 认知盲区（需通过 SKILL.md 或 MCP 反馈修正）
- gantt `today` 已有 → 计划标 P1 说要加
- flowchart diamond 居中 → 已修
- mindmap emoji → 天然支持（Unicode 直接写）

### 迭代目标
真实消费方调用 → 暴露问题 → 分类（引擎 bug / config 引导 / 缺能力）→ 修复/拓展核心能力 → verify-all

## Gallery Vue 3 改造 + 底层修复 (2026-03-23)

### 已完成
- [x] `normalizeBoundText()` — wrapExcalidraw 后处理，按 Excalidraw 算法修正 ellipse/rect 容器内文字居中（全局生效）
- [x] `stepCircle` textH 修正 — fontSize * lineHeight 匹配 Excalidraw
- [x] gantt 依赖箭头路由 — 重叠 task 从 6 段折线改为 4 点 S-bend
- [x] verify-all.js `--force-render` — 改了 generator 代码后重渲全部 PNG
- [x] gallery 从硬编码 HTML → Vue 3 + Vite 工程（`gallery/` 目录）
- [x] Vite 插件自动扫描 `output/png/` 目录，按文件名前缀分组，零手动同步
- [x] 组件化：App / Sidebar / ImageSection（收起展开）/ Lightbox（zoom/pan）
- [x] lightbox 修复：name-based 查找 + 加载过渡（不再显示上一张残影）

### 最近变更
- [2026-03-26] gantt.js 虚线 z-order 修复：separators/columnLines/weeklyGrid 改 unshift 放底层 + legend 定位改用 phaseBottomY (`b481138`)

### 待办（不紧急）
- [ ] `gallery/package-lock.json` commit 或 gitignore
- [ ] `/verify-visual` skill 实测完整流程（agent-browser 逐张检查）
- [ ] `dependency-demo.json` dependencies 已清空，需要展示箭头时加回来
- [ ] output/ 目录纳入 git 管理（当前 .gitignore 排除，渲染输出不可恢复）

### 关键文件
- `lib/elements.js` — normalizeBoundText + BOUND_TEXT_PADDING
- `gallery/` — Vue 3 + Vite 工程（npm run dev 启动）
- `scripts/verify-all.js` — --force-render / --render / --sync-gallery
