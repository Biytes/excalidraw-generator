# 项目知识库

## 铁律

**[2026-03-22] 生成的图片必须放到 output/gallery/ 展示**
- 任何新生成的 .excalidraw + .png，必须收录到 gallery 页面
- 不要把图散在 output/png/ 里然后让用户自己去翻文件夹
- gallery 是唯一的成果展示入口，没进 gallery = 没做

## 常见问题（Q&A）

**[2026-03-22] Q: Excalidraw arrow binding 的 JSON 格式是什么？**
→ A: 箭头元素设 `startBinding: { elementId, focus, gap }` / `endBinding` 同结构。目标 shape 的 `boundElements` 数组需包含 `{ id: arrowId, type: 'arrow' }`。`focus: 0` = 边中心，`gap: 1` = 端点到边界距离。双向引用缺一不可。

**[2026-03-22] Q: Excalidraw text-on-arrow 怎么绑定？**
→ A: text 元素设 `containerId: arrowId`，arrow 的 `boundElements` 包含 `{ id: textId, type: 'text' }`。Excalidraw 会自动居中文字在线段上。**但粗线 + sketch 风格下文字会被遮挡，不推荐使用。**

**[2026-03-22] Q: Excalidraw roundness 怎么用？**
→ A: arrow 设 `roundness: { type: 2 }` 让折线转角变圆弧曲线。**只对多段折线（3+ points）有意义**，2 点直线加 roundness 无视觉效果但可能引起不必要的弯曲。条件应用：`pts.length > 2 ? {type:2} : null`。

## API 死路

（暂无）

## 已验证的非显然能力

**[2026-03-22] Excalidraw arrow binding 在纯 JSON 生成中可用**
- 不需要 Excalidraw React 组件的 `convertToExcalidrawElements` API
- 直接在 JSON 中写 `startBinding`/`endBinding` + 目标 `boundElements` 即可
- 渲染（exportToSvg）正常，在编辑器中打开后拖动节点箭头跟随
- 验证：`test-binding.excalidraw` 手写 JSON → 渲染成功

**[2026-03-22] wireBindings 后处理模式**
- arrow 创建时只写 `startBinding`/`endBinding`（单向）
- `wrapExcalidraw()` 打包前自动调用 `wireBindings()` 扫描所有 arrow，反向注册到 shape 的 `boundElements`
- 解决了先有 shape 还是先有 arrow 的依赖问题

## 架构决策

**[2026-03-22] gantt legend 定位：与标题顶部 + group label 左边缘对齐**
- legendY = `ctx.titleY`（renderTitle 运行时捕获的 ctx.curY，动态值）
- legendX = 10（与 group label 共用同一 x 坐标）
- 色块 16x14，文字 offset = 24px（16px 色块 + 8px gap），中文需要更大间距
- 代码位置：`generators/gantt.js` renderLegend 函数

**[2026-03-22] gantt legend 自动推断优先级**
- config.legend 显式指定 > group.color 推断（按 group 名去重）> task.status 推断 > 兜底默认 Done/Active/Pending
- meeting-schedule.json 是唯一使用 group-level color 的 config，导致 legend 显示 group 名而非 task 状态

**[2026-03-22] layout.js + layout-render.js 是核心架构，generators 是 backup**
- 核心管线：声明式 config → layout.js (measure → place → route) → layout-render.js (renderNode/Edge/Group) → .excalidraw
- layout.js 6 种 place 策略：gridPlace / timePlace / timeGroupPlace / barPlace / treePlace / freePlace
- layout-render.js 17 个验证 config（f1-f10 flowchart, g1-g3 gantt, t1-t2 timeline, b1-b2 barchart）
- generators/*.js 12 个独立模板是过渡期产物，每个都手算坐标不走 layout 管线
- 新功能应在 layout+render 管线上做，不再给 generators 加功能
- 当前阻塞：layout+render 出的图视觉质量不满意（真实 case 测试时）
- 详细分析：`.claude/plans/synchronous-foraging-plum.md`

**[2026-03-22] 边标签保持独立 text，不用 text-on-arrow**
- 决策：edge label 不设 `containerId`，保持独立 text 元素
- 理由：text-on-arrow 模式下文字被 strokeWidth=2 的线遮挡，sketch 风格的 roughness 加剧问题
- 折中：arrow binding（节点绑定）启用，text binding（文字绑定到箭头）不启用
- 未来：如果切到 formal thin-line 风格，可重新评估

## 踩坑记录

**[2026-03-22] 连线/箭头必须 roughness: 0，不跟 sketch 风格**
- 问题：sketch 模式下 arrow 默认 roughness=1，导致直线箭头弯曲抖动
- 原则：节点 sketch（手绘感），连线 formal（直角精准）— 这是正确组合
- 修复：renderEdge 里 arrow 强制 `roughness: 0`

**[2026-03-22] legend 色块与文字间距不够（中文场景）**
- 问题：原 offset 20px（色块宽 16 + gap 4），中文字体渲染后视觉上贴在一起
- 修复：offset 改为 24px（色块宽 16 + gap 8）
- 位置：`generators/gantt.js` renderLegend → `legendX + 24`

**[2026-03-22] roundness 不能无脑全局加**
- 问题：给所有 arrow 加 `roundness: {type:2}`，直线箭头出现微弯
- 原因：Excalidraw 对 2-point 线段也应用曲线插值
- 修复：条件应用 `e.pts.length > 2 ? { type: 2 } : null`

**[2026-03-22] layout 返回结构里没有 positioned 字段**
- 问题：`renderEdge(e, result.positioned)` → undefined
- 原因：`layout()` 返回 `{ nodes: Object.values(positioned), edges, ... }`，positioned 是内部变量不导出
- 修复：从 `result.nodes` 构建 nodeMap：`result.nodes.forEach(n => { nodeMap[n.id] = n })`
