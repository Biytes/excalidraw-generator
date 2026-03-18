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

## 组装模式

### 模式 1：纯原子

直接用 text/rect/line/arrow 手动定位。适合简单的自定义图。

### 模式 2：组件 + 原子

先用组件搭骨架（titleBlock → titledBox/nodeGroup → card），再用原子填细节。典型架构图做法。

### 模式 3：读 generator 源码学模式

12 个 generator 本身就是原子组装的范例：
- `stepper.js` — stepCircle + tagBadge + titleBlock 组合
- `layered.js` — rect 嵌套 + arrow 连接
- `mindmap.js` — 递归渲染 + sCurvePoints 曲线
- `profile.js` — 多种 section type 混排

读源码 → 学模式 → 应用到自定义图。
