自动视觉验证 — 跑渲染 + 开浏览器 + 逐张检查 + 报告。

用户不需要介入，你自己完成全链路：结构验证 → 渲染 → 打开 gallery → 逐张截图校对 → 输出报告。

## 参数

`$ARGUMENTS` 可能包含：
- 类型过滤：`gantt`、`flowchart` 等 → 传给 verify-all.js 的 `--type`
- 如果为空 → 全量验证

## Phase 1: 结构验证 + 渲染

```bash
cd /Users/tanjinhai/.claude/skills/excalidraw-generators
node scripts/verify-all.js --force-render --sync-gallery [--type TYPE]
```

从 stdout 提取：
- 每个 config 的 pass/fail/warning
- warning 详情（overlap、arrow crossing、text collision 等）
- 新生成/更新的文件列表

如果有结构性 fail，先报告，问用户是否继续视觉检查。

## Phase 2: 打开 Gallery

```bash
npx agent-browser open --allow-file-access "file:///Users/tanjinhai/.claude/skills/excalidraw-generators/output/gallery.html"
npx agent-browser set viewport 1920 1080
```

如果打不开 file://，尝试用 python 起临时 http server：
```bash
cd /Users/tanjinhai/.claude/skills/excalidraw-generators/output && python3 -m http.server 8765 &
npx agent-browser open "http://localhost:8765/gallery.html"
```

## Phase 3: 缩略图总览

```bash
npx agent-browser screenshot --full
```

用 Read 工具查看截图，快速扫描：
- 有没有空白/加载失败的卡片
- 有没有明显异常的缩略图（全白、全黑、内容挤成一团）
- 整体 grid 是否正常渲染

## Phase 4: 逐张 Lightbox 检查

### 4.1 确定检查范围

如果指定了 TYPE：
```bash
npx agent-browser eval "selectGroup('cfg-TYPE')"
```

如果全量验证：
```bash
npx agent-browser eval "selectGroup('all')"
```

获取总数：
```bash
npx agent-browser eval "visibleFiles.length"
```

### 4.2 逐张检查

对 index 从 0 到 visibleFiles.length-1：

```bash
# 打开 lightbox
npx agent-browser eval "openLightbox(INDEX)"
# 截图
npx agent-browser screenshot
```

用 Read 工具查看截图，检查：

1. **文字可读性**：字号合理、未被裁切、未被其他元素遮挡
2. **元素重叠**：bar/node/label 之间没有互相覆盖
3. **颜色对比度**：文字与背景有足够对比
4. **布局正确性**：内容居中、间距均匀、对齐合理
5. **箭头路由**：方向正确、不穿过其他节点
6. **整体完整性**：无渲染失败、无异常大面积空白

记录每张图的检查结果：PASS / WARN / FAIL + 问题描述。

跳转下一张：
```bash
npx agent-browser eval "navLightbox(1)"
```

### 4.3 检查完毕后关闭

```bash
npx agent-browser eval "closeLightbox()"
```

## Phase 5: 输出报告

直接在终端输出（不生成文件）：

```markdown
## Visual Verification Report — {日期}

### 结构验证 (verify-all.js)
| 类型 | 通过 | 失败 | 警告 |
|------|------|------|------|

### 视觉检查 (agent-browser)
| 图表 | 结构 | 视觉 | 问题描述 |
|------|------|------|----------|

### 需要关注
- [列出所有 WARN 和 FAIL 的图，附截图路径]

### 总结
- 共检查 X 张，Y 通过，Z 需关注
```

## 注意事项

- **你是检查者，不是修复者**。发现问题只报告，不自动修代码
- 如果某张图需要放大看细节：`npx agent-browser eval "zoomTo(2)"`，再截图
- gallery 的 sidebar group key 格式：`cfg-gantt`、`cfg-flowchart`、`cfg-mindmap` 等
- `visibleFiles` 数组在 `selectGroup()` 后更新，`openLightbox(index)` 用的是这个数组的下标
- 截图默认存在临时目录，用 Read 工具直接查看
