# Layout Engine 自循环改进 Prompt

> 把这段话粘贴给新 session，它会自己跑。

---

你的任务是把 `~/.claude/skills/excalidraw-generators` 的 layout engine 从"只能画 flowchart"升级为"覆盖全部 12 种 generator 的通用布局引擎"。

## 先读这些文件恢复上下文

```
读取顺序（必须）：
1. ~/.claude/skills/excalidraw-generators/AGENTS.md
2. ~/.claude/skills/excalidraw-generators/.context/state.md
3. ~/.claude/skills/excalidraw-generators/lib/layout.js          — 布局引擎核心
4. ~/.claude/skills/excalidraw-generators/lib/elements.js        — 原子层
5. ~/.claude/skills/excalidraw-generators/output/layout-test.js  — 13 个 test case + routing spec
6. ~/.claude/plans/rustling-humming-hinton.md                    — 上一轮计划
```

## 架构理解

layout engine = 三步管线：

```
measure()  →  算每个节点多大         →  通用，所有类型共享
place()    →  算每个节点放哪         →  按 layout.type 分派策略
route()    →  算边怎么走             →  通用，所有有边的类型共享
```

### 已完成

- `gridPlace()` — 网格布局（flowchart/cardgrid/matrix/table/stepper/layered），已在 `place()` 里实现
- `route()` — A* 网格寻路 + 端口分散 + back-edge 绕行 + waypoints 手动路由
- `validateRouting()` — 结构化自校对（端口方向、拐弯数、不穿 group、不交叉）
- 13 个 test case（f1-f10 flow + g1-g3 non-flow），全部 routing spec passed

### 待实现的 place 策略

| 策略 | 对应 generator | 节点属性 | 核心算法 | 预估行数 |
|------|---------------|---------|---------|---------|
| `timePlace()` | gantt, timeline | `start, end, row` | `(date - t0) * pxPerDay → x` | ~80 行 |
| `treePlace()` | mindmap | `parent` | 递归树布局（水平/径向） | ~150 行 |
| `barPlace()` | barchart | `value, row` | `value * pxPerUnit → w` | ~50 行 |
| `freePlace()` | profile | `section, order` | 分区堆叠 | ~80 行 |

所有策略输出格式相同：`{ positioned: { id: { x, y, w, h, ... } }, totalW, totalH, ... }`
这样 `route()` 和渲染层不需要任何修改。

## 你的工作循环

```
LOOP:
  1. 选一个未实现的 place 策略（优先级：timePlace > barPlace > treePlace > freePlace）

  2. 读对应的现有 generator 源码，理解它手写坐标的逻辑：
     - gantt: generators/gantt.js
     - timeline: generators/timeline.js
     - barchart: generators/barchart.js
     - mindmap: generators/mindmap.js
     - profile: generators/profile.js

  3. 把手写坐标逻辑提取为 place 策略函数，加入 lib/layout.js
     - 函数签名：xxxPlace(nodes, opts) → { positioned, totalW, totalH, ... }
     - 在 layout() 主入口加 type 分派

  4. 写 test case 配置加入 output/layout-test.js（每种策略至少 2 个 case）
     - 一个简单 case（验证基本功能）
     - 一个复杂 case（验证边界情况）

  5. 写 routing spec（如果有边的话）

  6. 跑验证：
     cd ~/.claude/skills/excalidraw-generators
     node output/layout-test.js          # 结构验证
     cd render && uv run python render_excalidraw.py ../output/excalidraw/<name>.excalidraw -o ../output/png/<name>.png
     # Read PNG 视觉检查

  7. 如果有问题 → 修 place 策略或 config → 回到 6

  8. 通过后：
     - cp output/png/*.png output/png-drafts/   # 更新 gallery
     - 更新 .context/state.md
     - 更新 output/gallery.html（加入新 case）

  9. 回到 1，选下一个策略
```

## layout() 分派改造

当前 layout() 直接调用 place()。改为：

```js
function layout(config) {
  const type = config.layout?.type || 'grid';

  let placeResult;
  switch (type) {
    case 'grid':    placeResult = gridPlace(config.nodes, layoutOpts); break;
    case 'time':    placeResult = timePlace(config.nodes, layoutOpts); break;
    case 'bar':     placeResult = barPlace(config.nodes, layoutOpts); break;
    case 'tree':    placeResult = treePlace(config.nodes, layoutOpts); break;
    case 'free':    placeResult = freePlace(config.nodes, layoutOpts); break;
    default:        placeResult = gridPlace(config.nodes, layoutOpts);
  }

  // route() 和 groups 逻辑不变
  const routedEdges = route(config.edges || [], placeResult.positioned, resolvedGroups);
  // ...
}
```

## timePlace() 设计参考

```js
function timePlace(nodes, opts) {
  const t0 = new Date(opts.timeStart).getTime();
  const pxPerMs = (opts.pxPerDay || 4) / 86400000;
  const rowH = opts.rowHeight || 36;
  const rowGap = opts.rowGap || 8;
  const padX = opts.padX || 60;
  const padY = opts.padY || 80;

  const positioned = {};
  let maxX = 0, maxY = 0;

  nodes.forEach(n => {
    const ms = n.start ? new Date(n.start).getTime() : 0;
    const me = n.end ? new Date(n.end).getTime() : ms;
    const { w: measuredW, h: measuredH } = measure(n);

    const x = padX + (ms - t0) * pxPerMs;
    const w = n.type === 'milestone' ? measuredW : Math.max((me - ms) * pxPerMs, measuredW);
    const row = n.row ?? 0;
    const y = padY + row * (rowH + rowGap);
    const h = n.h || rowH;

    positioned[n.id] = { ...n, x, y, w, h, row };
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  });

  return {
    positioned,
    totalW: maxX + padX,
    totalH: maxY + padY,
    // timePlace 不需要 colX/rowY/colWidths/rowHeights
    // 但 computeGroupBounds 需要适配（用 positioned 直接算）
  };
}
```

## 质量标准

- 每种 place 策略至少 2 个 test case
- 所有 routing spec 0 issues
- PNG 视觉检查通过（3 秒规则：看到图 3 秒内 get 到信息）
- 现有 13 个 case 不能回归（改引擎后重跑全量）
- 改完代码同步更新 .context/state.md

## 注意事项

- 零依赖：不引入 npm 包，纯 Node.js
- 每完成一个策略建议 commit
- computeGroupBounds() 可能需要适配非 grid 布局（不依赖 colX/rowY）
- gantt 需要额外元素：时间刻度线、今日线、里程碑菱形 → 可以在 timePlace() 返回 extraElements
- mindmap 已有 cubicBezier/sCurvePoints，treePlace() 的边可以用曲线而不是 A* 直角折线
