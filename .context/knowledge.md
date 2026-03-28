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

**[2026-03-23] Q: Excalidraw ellipse 容器内文字垂直居中的公式是什么？**
→ A: **和 rectangle 不一样。** ellipse 需要算内接矩形偏移：
```
BOUND_TEXT_PADDING = 5
offsetY = (container.height / 2) × (1 - √2/2) + PADDING
maxRectH = (container.height / 2) × √2 - PADDING × 2
text.y = container.y + offsetY + (maxRectH - text.height) / 2
```
Rectangle 只需 `text.y = container.y + (container.height - text.height) / 2`。
text.height 必须 = `fontSize × lineHeight`（默认 1.25），不是 `fontSize + 4`。

**[2026-03-23] Q: verify-all.js 怎么强制重新渲染所有 PNG？**
→ A: `node scripts/verify-all.js --force-render [--type TYPE]`。`--render` 只补缺失的，`--force-render` 全部重渲。改了 generator 代码后必须用 `--force-render`。渲染是本地 headless browser 截图，不消耗 LLM token。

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

**[2026-03-22] gantt legend 定位：与标题顶部 + 数据区左边缘（canvasLeft）对齐**
- legendY = `ctx.titleY`（renderTitle 运行时捕获的 ctx.curY，动态值）
- legendX = `ctx.canvasLeft`（= labelWidth + 20，与 bar 起始位置同一竖线）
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

**[2026-03-23] normalizeBoundText — 底层后处理统一修正文字居中**
- wrapExcalidraw() 输出前调用 normalizeBoundText()，扫描所有 containerId 文字元素
- 按容器类型（ellipse vs rectangle）重算 x/y/width/height
- 解决了各 generator/component 各自计算居中、公式不一致的问题
- 新增 generator 不需要关心居中算法，底层自动修正
- 位置：`lib/elements.js` normalizeBoundText 函数

**[2026-03-23] Gallery 从硬编码 HTML 迁移到 Vue 3 + Vite**
- 旧方案：verify-all.js `--sync-gallery` 把 config 数据写死进 gallery.html 的 JS 数组
- 新方案：`gallery/` 目录是独立 Vite + Vue 3 工程，Vite 插件扫描 `output/png/` 自动发现图片
- 数据流：Vite plugin `scanPngs()` → `/api/files` (dev) 或 `<script id="png-data">` (build)
- 分组规则：按文件名前缀自动分组（gantt-* → Gantt, mindmap-* → Mindmap）
- 启动：`cd gallery && npm run dev`
- 组件：App.vue / Sidebar.vue / ImageSection.vue（含收起展开）/ Lightbox.vue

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

**[2026-03-22] gallery lightbox 预览图片不一致**
- 问题：点击卡片 A 打开 lightbox，显示的是上一次预览的图片 B（残影）
- 根因 1：`<img>` 设 src 后，新图加载前旧图仍然可见
- 根因 2：card.onclick 用 index 查 `visibleFiles[idx]`，数组重建后索引可能错位
- 修复：(1) openLightbox 先 `img.opacity=0`，onload 后恢复 (2) card.onclick 改传 name 不传 index
- 位置：`output/gallery.html`

**[2026-03-22] gantt 依赖箭头路由：重叠 task 用 4 点 S-bend**
- 问题：FS 依赖中 target.start < source.end（时间重叠），旧 6 段折线来回拐弯很丑
- 修复：`[[0,0], [0,dy/2], [dx,dy/2], [dx,dy]]` — 4 点 S-bend，自然 S 形
- 非重叠场景保持 Z-bend 不变
- 位置：`generators/gantt.js` renderDependencies

**[2026-03-22] gantt dependencies 是 opt-in 功能**
- config 中有 `dependencies: [...]` 才渲染箭头，空数组或不写则不渲染
- dependency-demo.json 已清空 dependencies（用户不想要连线）
- renderDependencies 功能保留，其他 config 可按需启用

**[2026-03-22] roundness 不能无脑全局加**
- 问题：给所有 arrow 加 `roundness: {type:2}`，直线箭头出现微弯
- 原因：Excalidraw 对 2-point 线段也应用曲线插值
- 修复：条件应用 `e.pts.length > 2 ? { type: 2 } : null`

**[2026-03-22] layout 返回结构里没有 positioned 字段**
- 问题：`renderEdge(e, result.positioned)` → undefined
- 原因：`layout()` 返回 `{ nodes: Object.values(positioned), edges, ... }`，positioned 是内部变量不导出
- 修复：从 `result.nodes` 构建 nodeMap：`result.nodes.forEach(n => { nodeMap[n.id] = n })`

**[2026-03-26] gantt.js 虚线网格渲染在 bar 上层遮挡内容**
- 问题：separators / columnLines / weeklyGrid 使用 `ctx.elements.push()` 添加元素，虚线渲染在 bar 上层
- 根因：Excalidraw 按 elements 数组顺序渲染，后 push 的元素在视觉上层
- 修复：改为 `ctx.elements.unshift()` 让网格线插入数组头部，渲染在最底层
- 验证：用户截图确认虚线不再穿过 bar 区域

**[2026-03-26] gantt.js renderLegend 与 renderPhases Y 坐标重叠**
- 问题：renderLegend 在 renderPhases 之前调用，legend 不知道 phase 虚线框的底部位置，两者 Y 坐标撞车
- 修复：(1) 调换调用顺序让 renderPhases 先执行 (2) renderPhases 末尾记录 `ctx.phaseBottomY` (3) legend 优先用 `phaseBottomY` 定位
- 位置：`generators/gantt.js`

**[2026-03-26] output/ 目录从未被 git 跟踪，渲染输出不可恢复**
- 事实：output/ 从第一个 commit（a707d0b）起就在 `.gitignore` 中
- 影响：所有渲染输出（PNG + .excalidraw）从未进入版本控制，每次 `--force-render` 覆盖旧文件且不可恢复
- 注意：如需保留某次渲染结果做对比，必须手动备份

**[2026-03-27] CJK 字体回退模拟（opentype.js 离线环境）**
- 问题：Virgil/Cascadia Code 不含 CJK glyph，opentype.js 返回 .notdef 的极小宽度（4 个中文字只算出 26px，应为 ~80px）
- 浏览器行为：主字体无 glyph → 回退到 Xiaolai / PingFang / Noto Sans CJK
- 离线解法：`font.charToGlyph(ch).index === 0` 检测缺失 → CJK 用 `fontSize × 1.0`（全角标准宽度），其他缺失字符用 `fontSize × 0.6`
- CJK 范围判断：`_isCJKOrFullWidth(code)` 覆盖 U+2E80-9FFF / 假名 / 全角 ASCII / CJK 扩展 B-F
- 位置：`lib/text-measure.js`

**[2026-03-27] 12 个 generator 的字段命名不一致是 AI 调用的第一个坑**
- 问题：flowchart 的节点内容字段叫 `node.text`，其他 11 个 generator 全部用 `node.label`。AI 和人类都会自然写 `label` 导致节点文本为空
- 修复：flowchart.js 加了 `node.label || node.text || ''` fallback
- 教训：同一系统内语义相同的字段必须用同一个名字。如果不能统一，消费端必须做 fallback
- 影响：未来新增 generator 必须用 `label`（12 个中 11 个用的名字）

## 约束决策

**[2026-03-26] 约束: 虚线网格/分隔线用 unshift 放到 elements 数组头部** — Excalidraw 渲染按 elements 数组顺序决定 z-order，push 到末尾 = 视觉最上层。排除方案：降低 opacity（掩盖问题，bar 上仍有半透明线）、移除虚线（功能损失）。unshift 是唯一从根本解决 z-order 的方式。
