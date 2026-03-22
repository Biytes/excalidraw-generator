# 原子组装参考

用原子 + 组件自由组装任意 Excalidraw 图表，不受模板限制。

## 快速示例

```js
const { resetSeed, getColor, text, rect, arrow, wrapExcalidraw } = require('./lib/elements');
const { titleBlock, labeledArrow, dashedBoundary } = require('./lib/components');
const fs = require('fs');

resetSeed();
const elements = [];

// 标题
const tb = titleBlock('demo', 500, 20, 'My Architecture', 'v1.0');
elements.push(...tb.elements);

// 两个方块
const c = getColor('blue');
elements.push(rect('box1', 100, 120, 160, 60, { stroke: c.stroke, bg: c.bg, textId: 'box1_t' }));
elements.push(text('box1_t', 110, 135, 140, 20, 'Frontend', { fontSize: 14, color: c.stroke, containerId: 'box1' }));

elements.push(rect('box2', 100, 240, 160, 60, { stroke: getColor('green').stroke, bg: getColor('green').bg }));

// 箭头
const la = labeledArrow('conn', 180, 180, 180, 240, 'HTTP', { color: 'blue' });
elements.push(...la.elements);

// 输出
const data = wrapExcalidraw(elements);
fs.writeFileSync('output.excalidraw', JSON.stringify(data, null, 2));
```

---

## 原子层 — lib/elements.js

### 控制函数

| 函数 | 说明 |
|------|------|
| `resetSeed()` | 重置 seed + style + theme + groupSeq。每次生成前必须调用 |
| `setStyle('formal'/'sketch')` | 切换风格。影响 roughness, fontFamily, roundness |
| `setTheme('light'/'dark')` | 切换主题。影响所有颜色 |
| `getColor(name)` | 获取颜色 `{ stroke, bg, bgLight, text }`。支持: blue/green/orange/red/purple/teal/yellow/gray/done/active/pending |
| `themeColor(role)` | 获取中性色。role: bg/title/subtitle/label/muted/axis/grid/todayLine/todayText/legendBg/legendBorder |
| `isDark()` | 是否暗色主题 |
| `wrapExcalidraw(elements)` | 包装元素数组为完整 .excalidraw JSON |

### 工具函数

| 函数 | 签名 | 说明 |
|------|------|------|
| `estimateTextWidth` | `(str, fontSize) → number` | 估算文本宽度（中英文混排） |
| `genGroupId` | `(prefix) → string` | 生成唯一分组 ID |
| `cubicBezier` | `(t, p0, p1, p2, p3) → number` | 三次贝塞尔采样 |
| `sCurvePoints` | `(x0, y0, x1, y1, steps) → [[dx,dy],...]` | S 形曲线点集 |

### 原子（9 个）

所有原子返回一个 Excalidraw 元素对象。

#### text(id, x, y, w, h, str, o)

| option | 默认 | 说明 |
|--------|------|------|
| `fontSize` | 12 | 字号 |
| `fontFamily` | auto | 1=Virgil, 2=Helvetica, 3=Cascadia（由 style 决定） |
| `color` | themeColor('label') | 文字颜色 |
| `textAlign` | 'center' | left/center/right |
| `verticalAlign` | 'top' | top/middle/bottom |
| `containerId` | null | 所属容器 ID（文字绑定到形状内） |
| `opacity` | 100 | 透明度 |
| `groupIds` | [] | 分组 ID 数组 |

#### rect(id, x, y, w, h, o)

| option | 默认 | 说明 |
|--------|------|------|
| `stroke` | '#adb5bd' | 边框色 |
| `bg` | '#ced4da' | 填充色 |
| `fillStyle` | 'solid' | solid/hachure/cross-hatch |
| `strokeWidth` | 2 | 边框粗细 |
| `strokeStyle` | 'solid' | solid/dashed/dotted |
| `roughness` | auto | 由 style 决定 |
| `textId` | null | 绑定的文字元素 ID |
| `roundness` | auto | null=直角, {type:3}=圆角 |
| `groupIds` | [] | 分组 ID |

#### diamond(id, x, y, w, h, o)

同 rect，默认 stroke=#e8590c, bg=#ffe8cc。用于流程图判断节点。

#### line(id, x, y, pts, o)

| option | 默认 | 说明 |
|--------|------|------|
| `stroke` | '#dee2e6' | 线条颜色 |
| `bg` | 'transparent' | 背景色（闭合多边形可填充） |
| `strokeWidth` | 2 | 线宽 |
| `strokeStyle` | 'solid' | solid/dashed/dotted |
| `fillStyle` | 'solid' | 填充样式 |

`pts` 是点数组 `[[dx1,dy1], [dx2,dy2], ...]`，相对于 (x,y) 的偏移。

#### arrow(id, x, y, pts, o)

同 line，额外支持：
- `endArrowhead`: 'arrow'(默认) / null / 'bar' / 'dot' / 'triangle'
- `startArrowhead`: null(默认) / 同上

#### ellipse(id, x, y, w, h, o)

同 rect。用于圆/椭圆。

#### pill(id, x, y, w, h, o)

超大圆角的 rect（胶囊形）。roughness 默认 0。

#### hexagon(id, x, y, w, h, o)

六边形闭合多边形。默认 stroke=#1971c2, bg=#d0ebff。

#### parallelogram(id, x, y, w, h, o)

平行四边形闭合多边形。默认 stroke=#e8590c, bg=#ffe8cc。

---

## 组件层 — lib/components.js

所有组件返回统一格式：
```js
{
  elements: [...],              // Excalidraw 元素数组，直接 spread 进最终数组
  bounds: { x, y, w, h },      // 包围盒，供定位下一个组件
  groupId: 'xxx'                // 所有子元素共享，Excalidraw 里整组选中
}
```

### 布局组件

#### titleBlock(id, centerX, y, title, subtitle, o)

居中标题 + 副标题。

| option | 默认 | 说明 |
|--------|------|------|
| `titleFontSize` | 26 | 标题字号 |
| `subtitleFontSize` | 13 | 副标题字号 |
| `gap` | 6 | 标题与副标题间距 |

#### sectionHeader(id, x, y, maxW, title, o)

段落标题 + 装饰线延伸到 maxW。

| option | 默认 |
|--------|------|
| `fontSize` | 16 |
| `h` | 40 |

### 标记组件

#### tagBadge(id, cx, y, label, color, o)

彩色标签（实色背景 + 白色文字），居中于 cx。

| option | 默认 |
|--------|------|
| `fontSize` | 11 |
| `h` | 22 |
| `padX` | 10 |

#### statusBadge(id, x, y, status, o)

状态徽章。预设状态：
- `'done'` → green ✓
- `'wip'` → blue ◐
- `'pending'` → gray ○
- `'blocked'` → red ✗

支持 `o.icon` 和 `o.color` 自定义。

### 容器组件

#### card(id, x, y, w, data, o)

卡片：图标 + 标题 + 标签 + 分隔线 + 要点列表。

`data`: `{ icon, title, tag, tagColor, bullets: [] }`

| option | 默认 |
|--------|------|
| `color` | 'blue' |
| `padX` | 18 |
| `titleFontSize` | 16 |

#### titledBox(id, x, y, w, h, title, o)

带标题栏的容器。返回 `bounds.innerY` 供在内部放内容。

| option | 默认 |
|--------|------|
| `color` | 'blue' |
| `titleH` | 36 |
| `strokeStyle` | 'solid' |

#### nodeGroup(id, x, y, w, h, title, o)

虚线分组容器 + 标题。返回 `bounds.innerX/innerY/innerW/innerH`。

| option | 默认 |
|--------|------|
| `color` | 'blue' |
| `titleH` | 28 |
| `padding` | 10 |

#### dashedBoundary(id, x, y, w, h, o)

虚线分组框（无标题栏，比 nodeGroup 更轻量）。

| option | 默认 |
|--------|------|
| `label` | null（左上角小字） |
| `color` | 'gray' |
| `opacity` | 50 |
| `padding` | 0 |

#### highlightGroup(id, x, y, w, h, o)

高亮框（粗彩色边框，透明背景）。用于强调。

| option | 默认 |
|--------|------|
| `color` | 'red' |
| `strokeWidth` | 3 |
| `padding` | 8 |

### 连线组件

#### labeledArrow(id, x1, y1, x2, y2, label, o)

直线箭头 + 标签。标签自动判断位于上方或右侧。

| option | 默认 |
|--------|------|
| `color` | themeColor('title') |
| `strokeWidth` | 2 |
| `labelPosition` | 'above' |
| `endArrowhead` | 'arrow' |

#### elbowConnector(id, x1, y1, x2, y2, o)

直角折线。自动路由：水平差>垂直差 → H-V-H，否则 V-H-V。

| option | 默认 |
|--------|------|
| `label` | null |
| `color` | themeColor('title') |
| `route` | 'auto' (也可 'hvh'/'vhv') |
| `endArrowhead` | 'arrow' |

#### curvedArrow(id, x1, y1, x2, y2, o)

S 形贝塞尔曲线箭头。

| option | 默认 |
|--------|------|
| `label` | null |
| `color` | themeColor('title') |
| `steps` | 12（采样精度） |
| `endArrowhead` | 'arrow' |

### 形状组件

#### stepCircle(id, cx, cy, r, label, o)

步骤圆圈 + 居中编号/emoji。

| option | 默认 |
|--------|------|
| `color` | 'blue' |
| `isPending` | false（true 时空心） |
| `fontSize` | 24 |

#### cylinder(id, x, y, w, h, label, o)

数据库圆柱体。

| option | 默认 |
|--------|------|
| `color` | 'blue' |
| `ellipseH` | min(24, h*0.2) |

#### cloud(id, x, y, w, h, label, o)

云朵形状（5 个重叠椭圆）。

| option | 默认 |
|--------|------|
| `color` | 'blue' |
| `fontSize` | 13 |

### 辅助组件

#### legend(id, x, y, items, o)

图例行。`items`: `[{ label, color }, ...]`

#### imagePlaceholder(id, x, y, w, h, o)

图片占位框：矩形 + 对角线 + 居中尺寸文字。

---

## organic.js — 自然化引擎

给生成的元素加微小随机变化，让图看起来更自然。

```js
const { applyOrganic } = require('./lib/organic');

const elements = [...]; // 生成的元素
const organic = {
  jitter: 3,          // 位置随机偏移 ±3px
  sizeJitter: 2,      // 尺寸随机偏移 ±2px
  roughnessVar: 0.3,  // roughness 随机浮动
  angleJitter: 0.02,  // 角度随机偏转
  exclude: ['text'],  // 排除文字元素
  seed: 42,           // 可选，固定随机种子（可复现）
};
const naturalElements = applyOrganic(elements, organic);
```

---

## position.js — 相对定位工具

消除手动坐标计算，所有函数基于 bounds `{ x, y, w, h }` 格式。

```js
const { below, rightOf, centerX, anchor, distributePoints, stackY, grid, expand } = require('./lib/position');
```

### 相对定位

| 函数 | 签名 | 说明 |
|------|------|------|
| `below` | `(bounds, gap?) → {x, y}` | bounds 下方 |
| `rightOf` | `(bounds, gap?) → {x, y}` | bounds 右侧 |
| `above` | `(bounds, itemH, gap?) → {x, y}` | bounds 上方（需传入元素高度） |
| `leftOf` | `(bounds, itemW, gap?) → {x, y}` | bounds 左侧（需传入元素宽度） |

### 居中

| 函数 | 签名 | 说明 |
|------|------|------|
| `centerX` | `(bounds) → number` | 水平中心 |
| `centerY` | `(bounds) → number` | 垂直中心 |
| `center` | `(bounds) → {x, y}` | 中心点 |
| `centerIn` | `(container, itemW, itemH) → {x, y}` | 居中放入容器 |
| `alignCenterX` | `(ref, itemW) → number` | 水平对齐 ref 中心 |
| `alignCenterY` | `(ref, itemH) → number` | 垂直对齐 ref 中心 |

### 锚点

| 函数 | 签名 | 说明 |
|------|------|------|
| `anchor` | `(bounds, side) → {x, y}` | 边上的锚点。side: top/bottom/left/right/center/topLeft/topRight/bottomLeft/bottomRight |
| `anchorOffset` | `(bounds, side, offset) → {x, y}` | 带偏移的锚点。offset: -0.5~0.5，0=中点 |

### 分布

| 函数 | 签名 | 说明 |
|------|------|------|
| `distributePoints` | `(count, start, end) → number[]` | 等距分布点位（1个=居中） |
| `distributeBlocks` | `(count, totalW, gap, startX?) → {x, w}[]` | 等距分布矩形块 |

### 堆叠

| 函数 | 签名 | 说明 |
|------|------|------|
| `stackY` | `(startY, heights[], gap?) → number[]` | 纵向堆叠，返回每个 y |
| `stackX` | `(startX, widths[], gap?) → number[]` | 横向堆叠，返回每个 x |
| `stackNext` | `(dir, gap, boundsList) → {x, y}` | 下一个应放的位置 |
| `boundingBox` | `(boundsList) → bounds` | 总包围盒 |

### 网格

```js
const { positions, bounds } = grid({
  cols: 3,
  items: [{ w: 100, h: 50 }, ...],
  gapX: 10, gapY: 10,
  startX: 0, startY: 0,
  colMode: 'stretch', // 'stretch' | 'fixed'
});
```

### 辅助

| 函数 | 说明 |
|------|------|
| `bounds(x, y, w, h)` | 创建 bounds 对象 |
| `expand(b, padding)` | 扩展（padding 可以是 number 或 `{top,right,bottom,left}`） |
| `shrink(b, padding)` | 收缩 |
| `offset(b, dx, dy)` | 偏移 |

---

## topology.js — 连线拓扑模板

解决"N 条独立箭头"的反模式，提供人类直觉的连线策略。

```js
const { fanOut, fanIn, chain, bus, tree, bidir } = require('./lib/topology');
```

所有函数返回 `{ elements: [...], bounds: { x, y, w, h } }`，与 components.js 统一格式。

### fanOut(source, targets, opts?)

1→N 分发：主干 + 母线 + 分支箭头。

```
  Source
    |           ← trunk
    ├──┬──┬──┐  ← bus bar
    ↓  ↓  ↓  ↓  ← branches
   T1 T2 T3 T4
```

| option | 默认 | 说明 |
|--------|------|------|
| `direction` | 'auto' | 'vertical' / 'horizontal' / 'auto' |
| `trunkRatio` | 0.4 | 主干占间距比例 |
| `stroke` | themeColor('title') | 线条颜色 |
| `endArrowhead` | 'arrow' | 箭头样式 |

### fanIn(sources, target, opts?)

N→1 聚合：分支 + 母线 + 主干箭头。参数同 fanOut。

### chain(nodes, opts?)

串联 A→B→C→D。自动判断每段方向（上下/左右）。

### bus(opts)

总线拓扑：一条母线 + N 个挂载节点。

```js
bus({
  spineDirection: 'horizontal',
  spineStart: { x: 0, y: 200 },
  spineEnd: { x: 800, y: 200 },
  drops: [nodeA, nodeB, nodeC],  // bounds 数组
  arrows: true,                  // 分支带箭头
});
```

### tree(root, children, opts?)

递归树形连线。children 结构可嵌套：

```js
tree(rootBounds, [
  { bounds: child1, children: [{ bounds: leaf1 }, { bounds: leaf2 }] },
  { bounds: child2 },
], { direction: 'vertical', arrows: true });
```

### bidir(a, b, opts?)

双向箭头（A ↔ B）。

---

## 组装模式

### 模式 1：position + 原子

用 `below()` / `rightOf()` / `anchor()` 定位，用原子画图。替代手动坐标计算。

### 模式 2：组件 + topology

先用组件搭节点（titleBlock → card / titledBox），再用 `fanOut` / `chain` 连线。

### 模式 3：读 generator 源码学模式

12 个 generator 本身就是组装的范例：
- `stepper.js` — stepCircle + tagBadge + titleBlock 组合
- `layered.js` — rect 嵌套 + arrow 连接
- `mindmap.js` — 递归渲染 + sCurvePoints 曲线
- `profile.js` — 多种 section type 混排

读源码 → 学模式 → 应用到自定义图。
