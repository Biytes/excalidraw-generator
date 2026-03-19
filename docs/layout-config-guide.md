# Layout Config 编写指南

> 声明式布局引擎的 config 不是随便填 col/row 就行。
> 写好 config 的关键不是引擎知识，而是**路径思维**：你放的每个节点都在给箭头制造障碍或让路。

---

## 引擎工作原理（30 秒版）

```
config → measure(自动算尺寸) → place(网格定位) → route(寻路)
```

- `col, row` 决定节点在网格中的位置
- 引擎在所有节点之间找箭头路径：直线 → L-bend → A*（越往后越贵）
- **A* 把每个节点视为障碍物**，箭头不能穿过任何节点

核心认知：**config 写的不是坐标，是拓扑关系**。引擎负责算坐标，你负责让拓扑合理。

---

## 第一原则：路径通畅

> 写 config 时脑子里要画箭头，不是画方块。

### 规则 1：主干路径上不放无关节点

```
差（f5 原始版）：              好（f5 修复版）：
col 0   col 1   col 2         col 0   col 1   col 2   col 4
r2: svc  svc     svc           r2: svc  svc     svc     topic
r3: aux  aux     topic         r3: DB   DB      DB      aux
r4: DB   DB      DB
```

问题：row 3 的 aux/topic 正好挡在每条 svc→DB 的直线路径上，逼引擎走 A* 绕行。
修复：把不在主干流上的节点移到旁边的列。

**检查方法**：对每条边画一条虚拟直线（from 到 to），看中间有没有别的节点挡着。如果有 → 挪走挡路的，或者改变 from/to 的 col/row。

### 规则 2：并行动作放同一行，不要同一列

```
差（f6 原始版）：              好（f6 修复版）：
col 2                         col 0     col 1     col 2
r3: 通知利益方                  r5: 通知    修复      记录
r4: 修复/回滚
r5: 记录时间线
```

问题：3 个节点垂直排列在同一列，从上面 fan-out 下来时，第一个节点挡住了到第二个和第三个的路径。
修复：并行 = 同行不同列。引擎的 fan-out 检测会自动给它们分配合适的端口。

### 规则 3：同列相邻行 = 直线保证

如果你想让 A→B 走直线，最可靠的方法是：**同列、相邻行、中间无障碍**。

```
A: col 1, row 2
B: col 1, row 3    ← 保证 STRAIGHT
```

行间距由 `rowGap` 控制。相邻行 = 最短直线。

---

## col/row 分配策略

### 策略 1：主干优先

1. 先画出主流程（最长的一条路径）
2. 主流程占一列（通常 col 1），从上往下排 row
3. 分支从主干延伸到旁边的列

```
col 0        col 1 (主干)    col 2
             Start
             步骤 1
分支 A ←     判断?      → 分支 B
             步骤 2
             End
```

### 策略 2：泳道/分层

按角色或系统分列，按时间或流程顺序分行：

```
col 0 (用户)    col 1 (系统)    col 2 (仓储)
浏览商品
加入购物车
提交订单    →   创建订单
在线支付        库存检查?    →   缺货通知
```

关键：跨泳道的边（→）尽量在同行或相邻行，避免长距离斜线。

### 策略 3：对称布局

中心节点在 col 1，左右对称展开：

```
col 0          col 1          col 2
               Alert
监控告警                       人工上报
               创建工单
               判断
               分配
通知利益方      修复/回滚       记录时间线    ← parallel 同行
               已修复?
               验证
               Close
```

适用于：一对多分发后汇聚的模式。

---

## 边的配置技巧

### fromPort / toPort

引擎有自动端口选择（autoPort），大多数情况不需要手动指定。**只在以下情况手动指定**：

| 场景 | 用法 | 例子 |
|------|------|------|
| 菱形分支 | `fromPort: 'bottom'` / `fromPort: 'right'` | Yes 走下，No 走右 |
| 强制方向 | `fromPort: 'bottom'` | 阻止引擎选水平端口 |
| 回环入口 | `toPort: 'right'` | 回环边从右侧进入 |

**不要指定的情况**：普通上→下、左→右的边。autoPort 会处理得更好，还能配合 fan-out/fan-in 端口分散。

### 回环边 (backEdge)

引擎自动检测回环（目标在源上方、非直接上一行）。回环走右侧绕行。

如果自动检测错误：
- `backEdge: true` — 强制走右侧绕行
- `backEdge: false` — 强制不当回环处理

### dashed / color

- `dashed: true` — 弱关系、异步、可选路径
- `color: 'gray'` — 数据流、存储连接（降低视觉权重）
- `color: 'red'` — 消息/事件流

---

## colSpan 节点

跨列节点（如 API Gateway）会自动填充所跨列的总宽度（不指定 `w` 时）。

```js
{ id: 'gw', col: 0, row: 1, colSpan: 4, type: 'rect', label: 'API Gateway' }
// → 自动填充 col 0-3 的总宽度
```

**注意**：
- colSpan 节点的端口会对齐目标节点中心（不是均匀分散）
- 如果需要固定宽度，显式指定 `w`
- colSpan 节点不参与列宽计算（不会撑大单列）

---

## Group 配置

Groups 是纯视觉框，不影响布局。两种类型：

| 类型 | 用途 | 视觉 |
|------|------|------|
| `nodeGroup` | 泳道、层级分区 | 实线框 + 标题 |
| `dashed` | 逻辑分组、并行区域 | 虚线框 + 标签 |

```js
{ type: 'nodeGroup', id: 'services', cols: [0, 3], rows: [2, 2], label: 'Service Layer', color: 'teal' }
{ type: 'dashed', id: 'parallel', cols: [0, 2], rows: [5, 5], label: 'parallel', color: 'teal', opacity: 20 }
```

**cols/rows 的含义**：`[起始列, 结束列]` / `[起始行, 结束行]`（包含两端）。

---

## layout 参数调优

```js
layout: { colGap: 50, rowGap: 80, padX: 40, padY: 40, startY: 60 }
```

| 参数 | 默认 | 调大 | 调小 |
|------|------|------|------|
| `colGap` | 50 | 列间更宽松，水平箭头更长 | 更紧凑，但 L-bend 可能被挤 |
| `rowGap` | 40 | 行间更宽松，垂直箭头更长 | 更紧凑，竖直路径可能被挤 |
| `padX` | 60 | 左右边距更大 | 更紧凑 |
| `padY` | 80 | 上下边距更大 | 更紧凑 |
| `startY` | 0 | 标题区域预留 | 无标题时设 0 |

经验值：
- 简单流程图：`rowGap: 40-55, colGap: 50-60`
- 复杂架构图：`rowGap: 80, colGap: 50`
- 带并行分支：`rowGap: 80-100`（给 A* 留绕行空间）

---

## 常见反模式 & 修复

### 反模式 1：辅助节点挡主干

症状：主干边全部 A* 绕行，路径又长又弯。

```
诊断：看路由日志，如果 svc→DB 走 A*(4+)，说明中间有障碍。
修复：把辅助节点移到主干之外的列。
```

### 反模式 2：垂直排列并行动作

症状：fan-out 到同列下方节点，第一个挡第二个、第二个挡第三个。

```
诊断：assign→act_1 是 STRAIGHT，assign→act_2 是 A*(5+)。
修复：并行动作放同行不同列。
```

### 反模式 3：孤立节点

症状：渲染出来有个方块没有任何箭头连接。

```
诊断：edges 里没有这个节点的 from 或 to。
修复：加边或删节点。
```

### 反模式 4：colSpan 不覆盖

症状：跨列节点比下面的节点窄。

```
诊断：colSpan 的列范围小于下方节点的列范围。
修复：扩大 colSpan 或调整列分配。
```

### 反模式 5：fan-in 箭头重叠

症状：多条边从不同方向进入同一节点，路径重叠。

```
诊断：多个源在不同行但 toSide 相同。
修复：引擎 Phase 2b 已自动处理——上方来源走 top，下方来源走 bottom。
      如果还有问题，手动指定 toPort。
```

---

## 硬约束规则（违反 = 必出 bug）

以下规则由 `validateConfig(config)` 自动检查。违反任何一条都会产生视觉问题。

### C1: startY 最小值

```
有 group 包含 row:0 → startY ≥ 100
无 row:0 group           → startY ≥ 60
```

**原因**：titleBlock 占 ~55px（标题 + 副标题）。group row:0 的标签画在 startY 附近。startY < 100 时两者重叠。

### C2: group rows 非负

```
group.rows[0] >= 0 && group.rows[1] >= 0
```

**原因**：row:-1 会让 group 框扩展到标题区域上方，标题被框包住。

### C3: backEdgeSide 选空旷侧

```
backEdgeSide: 'left'  → 目标节点左侧没有同行节点
backEdgeSide: 'right' → 目标节点右侧没有同行节点
```

**原因**：back-edge 路径从指定侧绕行。如果那侧有节点，路径会穿过节点区域。

### C4: milestone 右侧 padding

```
有 milestone 节点 → padX ≥ 80（标签在菱形右侧，需要额外空间）
```

**原因**：milestone 的 label 渲染在菱形右侧，padX 不够会导致标签被画布右边缘裁切。

### C5: 嵌套 group 间距

```
outer group 的 rows 范围 ≥ inner group 的 rows 范围
outer group 行数比 inner group 至少多 1（给标签留空间）
```

**原因**：outer group 标签和 inner group 标签都画在左上角，行范围相同时必然重叠。

### C6: 同行节点不超过列数

```
同一 row 的节点数 ≤ max(col) + 1
同一 row 不能有两个节点占相同 col
```

**原因**：两个节点占同一格 = 完全重叠。

### C7: 边引用的节点必须存在

```
每条 edge 的 from 和 to 都必须在 nodes 中存在
```

**原因**：引用不存在的节点会导致路由崩溃。

## Config 编写 Checklist

写完 config 后自查：

- [ ] **主干通畅**：主流程的每条边路径上没有无关节点
- [ ] **并行同行**：并行动作/分支放在同一行不同列
- [ ] **无孤立节点**：每个节点至少有一条边连接
- [ ] **colSpan 覆盖**：跨列节点的 col+colSpan 覆盖所有需要连接的子节点列
- [ ] **groups 正确**：cols/rows 范围包含所有该分组的节点
- [ ] **端口合理**：只在菱形分支和特殊场景指定 fromPort，其他让 autoPort 处理
- [ ] **回环可达**：回环边（No/retry）的目标行在源行上方

---

## 诊断方法

当渲染结果不理想时：

1. **看路由策略**：在 node 脚本里加诊断，检查每条边是 STRAIGHT / L-BEND / A*
2. **A* 段数**：A*(2) 基本等于直线，A*(3) 等于 L-bend，A*(4+) 说明有绕行
3. **看节点位置**：打印 `result.nodes` 的 x, y, w, h，确认节点没有重叠
4. **看端口选择**：打印 edgePorts 确认 fromSide/toSide 合理

```js
// 诊断脚本模板
const result = layout(config);
result.edges.forEach(e => {
  const segs = e.pts ? e.pts.length : 0;
  const strategy = segs === 2 ? 'STRAIGHT' : segs === 3 ? 'L-BEND' : `A*(${segs})`;
  const len = e.pts ? Math.round(e.pts.reduce((s, p, i) => {
    if (i === 0) return 0;
    return s + Math.sqrt((p[0]-e.pts[i-1][0])**2 + (p[1]-e.pts[i-1][1])**2);
  }, 0)) : 0;
  console.log(`${e.from}→${e.to}: ${strategy} ${len}px`);
});
```
