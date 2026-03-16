# Excalidraw Generators — Agent 知识

## 项目定位
配置驱动的 Excalidraw 图表生成 skill。30 行 JSON config → 800+ 行 .excalidraw JSON → PNG。Token 消耗降低 90%。

## 架构
```
configs/<type>/*.json  →  generators/<type>.js  →  output/excalidraw/*.excalidraw  →  output/png/*.png
                              ↑
                        lib/elements.js (共享元素工厂 + 颜色 + 风格/主题)
```

## 关键设计决策
1. **一个生成器一个文件** — 不拆太细，每个 generator ~150-350 行
2. **共享 lib/elements.js** — 所有元素工厂、颜色预设、style/theme 控制在此
3. **渐进式 config** — 最简 5 行出图，高级特性按需加字段，不加不渲染
4. **gantt 模块化渲染** — ctx 对象传递状态，10 个独立 render 函数通过 curY 串联
5. **style 切换** — `_style` 变量控制 roughness/fontFamily/roundness，标题始终 Virgil
6. **theme 切换** — COLORS_LIGHT/COLORS_DARK 双色板 + themeColor() 中性色

## 支持图表
| 类型 | 生成器 | 复杂度 |
|------|--------|--------|
| gantt | gantt.js (~350行) | 最高，有 Basic/Advanced 两层 |
| timeline | timeline.js | 中等 |
| flowchart | flowchart.js | 中等 |
| layered | layered.js | 中等（支持 sublayers） |
| barchart | barchart.js | 简单 |
| mindmap | mindmap.js | 中等（Bezier 曲线） |

## 隐式依赖
- **渲染器**：`~/.claude/skills/excalidraw-diagram/references/render_excalidraw.py`（Playwright chromium）
- **运行时**：只需 Node.js，无 npm 依赖
- **render.sh**：一键生成 + 渲染，调用渲染器时需 `uv run python`

## 踩坑记录
- Excalidraw 元素 z-order 按数组顺序，后画的在上面 — subtasks 时间重叠会互相遮挡
- bar 文字溢出：自动缩小到 9px → 仍溢出用 shortName → 全名 8px 标注在上方
- 暗黑模式文字要够亮：muted=#90a0b0, label=#d0d8e0, done text=#e9ecef
- mindmap 文本居中：textH 要用 `Math.ceil(fontSize * 1.25)` 不能写死 16
- mindmap 连线：3 段折线太硬，改为 12 点采样的 cubic bezier S 曲线
