# Layout 路由 Case 记录

每次遇到布局/路由问题，记录：什么场景、怎么解决、为什么。
Case 积累到足够多时，提取共性规则。

---

## Case 1: 回环边绕行方向

**场景**：from 在 to 下方（如"引导充值"→"选择支付方式"），需要回到上面的节点。

**错误做法**：横穿中间区域（水平直线穿过其他节点）。

**正确做法**：从 from 右侧出发 → 向右走出节点范围 → 垂直上行 → 水平左转进入 to 右侧。在节点外侧绕回，不穿过中间。

**实现**：检测 `isBackEdge(from, to)`（目标 y ≤ 源 y），走 right→right 的 L 形路径。

---

## Case 2: 多条回环线重叠

**场景**：两条回环边的垂直段在同一个 x 位置，视觉重叠。

**正确做法**：每条回环线的垂直走线位置递增偏移（backEdgeIndex * 18px）。

**实现**：route() 内维护 backEdgeIndex 计数器，每条回环边递增。

---

## Case 3: 同列节点的连线不应折线

**场景**：扣款处理（col 1, row 3）→ 成功?（col 1, row 4），同列直连，却走了 L 形折线。

**原因**：碰撞检测 margin 太大（8px），把贴边经过误判为穿过。

**正确做法**：碰撞检测 margin 降到 4px。同列同 x 的节点直线连接不应触发碰撞。

---

## Case 4: 水平边穿过同行节点

**场景**：svc_order（col 1）→ topic_0（col 4），水平连线穿过 col 2、col 3 的节点。

**正确做法**：从下方 U 形绕过——先向下出行高度，再水平到目标列，再向上到目标。

**实现**：碰撞检测后，判断边是水平主导（|dy| < |dx| * 0.5）→ 走下方 U 形绕行。

---

## Case 5: 垂直边穿过其他列节点

**场景**：Gateway（跨列宽节点）→ User Service（col 0），正交折线的水平段穿过 Order Service（col 1）。

**正确做法**：碰撞检测后，从侧面绕过——判断绕左还是绕右，走 S 形折线。

**实现**：碰撞检测后，判断边是垂直主导 → 计算 bypass x（碰撞区左/右 + margin），走 S 形。

---

## Case 6: 跨列节点定位

**场景**：API Gateway 横跨 4 列，不应该被放在单列位置。

**正确做法**：支持 `colSpan` 属性，节点居中于跨越的列范围。

**实现**：place() 分离普通节点和跨列节点，跨列节点不影响单列宽度计算，定位时居中于 spanStart~spanEnd。

---

## Case 7: "No"/"Yes" 标签位置

**场景**：菱形判断节点的分支标签应在菱形出口附近（源端），不是目标端。

**状态**：已发现，待修。当前 label 放在 pts[1]（第一个拐点），对水平直线边来说是目标端。

**正确做法**：短标签（≤3 字符）放在源端出口附近，长标签放在路径中段。

---

## Case 8: 回环检测过于激进

**场景**（f6）：fixed_d（col 3, row 4）→ verify（col 3, row 3），同列往上一行。被误判为回环，走了右侧大绕圈。实际应该是直线向上。

同理 sev_d（col 1, row 3）→ assign（col 2, row 2），跨列向右上方的正向流，也被误判。

**原因**：`isBackEdge` 只看 `tcy <= fcy + 10`，太粗暴。

**正确规则**：
- 同列，目标仅上移 1 行 → 直线向上（不是回环）
- 跨列，目标略微靠上 → 正交折线（不是回环）
- 同列，目标上移 2+ 行且中间有其他节点 → 回环（需绕行）
- 明确标记 `backEdge: true` → 强制回环

**修复**：isBackEdge 加入行距和列距判断。

---

## Case 9: 扇出/汇聚的路由重叠

**场景**（f2）：Build → Unit Test 和 Build → Lint 两条分叉线在同一区域交叉。

**原因**：两条边从同一节点同侧出发，正交折线的折弯段重叠。

**正确做法**：端口分散（已实现）+ 折弯段错开 y（未实现）。

**状态**：待修。

---

## Case 10: 宽节点（colSpan）的扇出端口不对齐目标列

**场景**（f5）：Gateway（colSpan 4）→ 4 个 Service。端口均匀分散在 GW 底部，但不与目标列中心对齐。导致 GW→User Service 的箭头向左斜穿过 Order Service 区域。

**正确做法**：colSpan 节点的扇出端口应与目标节点的列中心对齐，而不是在宽节点上均匀分布。

**状态**：已修 ✓。colSpan 节点的端口偏移直接用目标节点 cx - 源节点 cx 计算，不走均匀分散。

---

## Case 11: 分组标签与节点/副标题重叠

**场景**（f2、f6）："parallel" 分组标签与节点或标题文字重叠。

**原因**：computeGroupBounds 的 padding 只考虑了节点，没预留标签空间。

**正确做法**：group title 的 y 应该在 group 框上方，或 group padding 加大到容纳标签。

**状态**：部分修复（增大 titleSpace=28）。当分组在最顶行且 startY 不够时仍会靠近标题。

---

## 全量审查结果（2026-03-17）

| 图 | 质量 | 主要问题 | 相关 Case |
|---|------|---------|----------|
| f1 Payment | 好 | 回环线和主流线交叉（不影响可读性） | 1,2,3,7 |
| f2 CI/CD | 中 | fan-out 路由交叉 + 分组标签靠近标题 | 9,11 |
| f3 Decision | 好 | 无明显问题 | — |
| f4 E-Commerce | 好 | 三泳道清晰，跨泳道连线正确 | — |
| f5 Microservice | 中 | GW 扇出不对齐 + Service→MQ 绕行 | 4,10 |
| f6 Incident | 中 | 修复后可用，部分标签位置偏移 | 8,11 |

---

## Case 12: isBackEdge 不能用像素距离

**场景**：增大 rowGap 后，引导充值→选择支付方式 不再被识别为回环线，回环线消失。

**原因**：原 isBackEdge 用像素 dy 和 (from.h + to.h) * N 做阈值，间距变化直接影响判断。

**正确做法**：用 row/col 语义判断，不依赖像素距离：
- 目标在右方（更高 col）且向上 → 正向流，不是回环
- 同列只上移 1 行 → 直线向上，不是回环
- 向左回溯（目标 col 更小且 row 更小）→ 回环
- 同列跨 2+ 行向上 → 回环

**修复**：✓ isBackEdge 全面改为 row/col 语义判断。

---

## Case 13: 箭头起点与节点 roughness 重叠产生红圈

**场景**（f3）：Diamond 节点的顶点处出现红色圆圈伪影。

**原因**：arrow 起点 (x,y) 恰好在 diamond 顶点，roughness=1 时两者的粗糙渲染叠加。

**正确做法**：getPort() 加 3px gap，箭头起止点与节点边界保持小间距。

**修复**：✓ getPort(node, side, gap=3)，所有端口外移 3px。

---

## Case 14: 空间分配不自适应

**场景**：rowGap=30/colGap=30 导致所有图都被压缩，该拓展的没拓展。

**原因**：gap 是写死的常数，不根据边密度、回环边数量、跨泳道连线数量自适应。

**当前方案**：手动增大所有 gap（rowGap≥50, colGap≥50）。

**正确做法（待实现）**：根据边密度自动计算最小 gap。比如：
- 某行有 3 条边经过 → rowGap 至少 60
- 有回环边 → colGap 至少扩展到 group 右边界外
- 有跨泳道边 → colGap 至少容纳折线

**状态**：暂用增大默认值的方案，待更多 case 积累后设计自适应算法。

---

## Case 15: 回环线需要绕过 group 边界

**场景**（f1）：回环线的竖直段穿过 group 的 dashed 边界。

**原因**：route() 计算 loopDx 时只看节点右边界，不看 group 右边界。

**正确做法**：layout() 中先计算 groups bounds，传给 route()，back-edge 的 maxRight 取所有 group 右边界的最大值。

**修复**：✓ route() 接受 groups 参数，back-edge loopDx = max(nodeRight, groupRight) + margin。

---

---

## Case 12: Time Bar Label 溢出（左侧出框）

**场景**：gantt bar 的时间跨度短（如 10 天 × 8px = 80px），但 label 较长（"数币拆分-技术设计" fontSize:14 ≈ 130px），文字以 textAlign:center 居中后向左溢出到 bar 外侧。

**根因**：渲染层对所有 bar 使用固定 fontSize，不感知 bar 宽度。

**修复**：`fitLabel(label, barW, preferredFs, minFs=9)` — 逐步降低 fontSize 直到文字宽度 ≤ barW-16；仍不够则截断加省略号。仅对有 `n.start` 的时间 bar 触发，flowchart 节点不受影响。

**位置**：`output/layout-test.js` renderNode rect/default case，`lib/elements.js` estimateTextWidth 需 import。

---

## Case 13: Milestone Label 压 Bar

**场景**：里程碑菱形（h=18）和同行其他 bar（h=48）使用同一 rowCenterY，菱形居中于行。label 渲染在 `n.y + h + 2 = rowCenterY + 11`，但 bar 的下边界是 `rowCenterY + 24`，label 落在 bar 内部。

**根因**：renderNode milestone case 用 diamond 高度（18）推算 label Y，而 bar 高度（48）不透传给渲染层。

**修复**：
1. `layout.js` timePlace：每个 positioned node 加 `_rowH: subtaskRows.has(row) ? subH : rowH`（subtaskRows 从 if 块内提到全局）。
2. `renderNode` milestone case：`barBottom = n.y + n.h/2 + n._rowH/2`，label 渲染在 `barBottom + 3`。

---

## Case 14: 同行 Bar 日期重叠（gantt3 sdk_auth + sdk_pay）

**场景**：`sdk_auth (Feb1-20)` 和 `sdk_pay (Feb10-Mar15)` 同在 row:1，日期 Feb10-20 重叠。`sdk_pay` 渲染在 `sdk_auth` 上方，覆盖右半部分，导致 "Auth 模块迁移" 被截断为 "Auth 模"，误以为是渲染 bug。

**根因**：config 数据错误，两个平行任务被错误分配到同一行且日期重叠。layout engine 不做同行 overlap 检测。

**修复**：config 层面拆行。同时 `ui_migrate + ui_test`（也重叠）、`gray_full + gray_monitor`（也重叠）一并修复。gantt3 从 8 行 → 12 行。

**原则**：同行 bar 的日期范围不得重叠；layout engine 不保证防重，config 作者负责。

---

## Case 15: 暗色模式 GroupBand 不可见

**场景**：dark theme 下 `groupBand: '#1e2530'` 在 opacity:30% 时与背景 `#191919` 差异过小（约 10 lum 差），group 色带视觉上消失。

**修复**：渲染层检测 `config._theme === 'dark'`，band opacity 从 30/18 提升到 55/35。

---

## Case 16: Gray Subtask Bar 不可见

**场景**：subtask bar 用 `color: 'gray'`，渲染时 bgLight = `#f2f2f2` opacity:75%。浅色下几乎白色，暗色下反差极大但颜色突兀。

**修复**：config 层面换颜色，用语义色（如 `blue`）替代 `gray`。gray 不适合作 subtask bar 的功能色。

---

## 待发现的 Case

- 边与边交叉的通用解法
- 嵌套分组内的边路由
- 回环线太宽时如何收窄（f6 的 fixed_d→assign 回环线偏宽）
