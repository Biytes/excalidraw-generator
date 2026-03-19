# Layout Engine 质量收尾 Prompt

> 粘贴给新 session，完成收尾工作。

---

## Step 0: 恢复上下文

```
读取顺序（必须）：
1. ~/.claude/skills/excalidraw-generators/AGENTS.md
2. ~/.claude/skills/excalidraw-generators/.context/state.md  ← 重点读"Round 7.1"和"已解决：箭头曲线化"
3. ~/.claude/skills/excalidraw-generators/docs/layout-config-guide.md  ← 硬约束规则 C1-C7
```

读完后一句话复述当前状态。

## 待办清单

### 1. 清理死代码（5 分钟）
- 删除 `lib/elements.js` 中的 `densifyOrthogonalPts` 函数（已回滚不用，是死代码）
- 验证：`node output/layout-render.js` 全过

### 2. 修 validateConfig 报的 15 个 config issue（15 分钟）
运行 `node output/layout-render.js` 查看所有 `[C1]` `[C3]` `[C4]` 违规，逐个修 config 值：
- C1 违规：对应 config 的 startY 改为 ≥ 100
- C3 违规：backEdgeSide 改为空旷侧，或调整节点位置
- C4 违规：对应 gantt config 的 padX 改为 ≥ 80
每改一个跑一次验证，不要批量改。

### 3. 清理 flow-state-machine 和 flow-nested-groups config 问题（10 分钟）
这两个随机生成的 case 有 config 问题（back-edge 穿节点、嵌套 group 标签重叠），用 validateConfig 的建议修。

### 4. 全量渲染 + 审图 loop（20 分钟）
```bash
cd ~/.claude/skills/excalidraw-generators
node output/layout-render.js   # 必须 0 issues
cd render
for f in ../output/excalidraw/*.excalidraw; do
  name=$(basename "$f" .excalidraw)
  uv run python render_excalidraw.py "$f" 2>/dev/null && mv "../output/excalidraw/${name}.png" "../output/png/" 2>/dev/null
done
```
逐批 Read PNG 审图，检查清单见 .context/state.md。
发现问题 → 修 → 重新渲染 → 再审。

### 5. 收尾
- 更新 .context/state.md
- 确认 gallery.html 同步
- 建议 commit

## 关键认知（防止重蹈覆辙）

1. **`roundness: null` 在 Excalidraw 0.18 下正常渲染直角 L-bend** — 不需要改版本、不需要 elbowed、不需要 densify
2. **不要给多点 arrow 加中间点** — 这会破坏 Excalidraw 的 spline 渲染，让简单的 L-bend 变成乱飞的曲线
3. **autoPort 对角线规则**：缓坡 → 水平出+垂直入（right→top），陡坡 → 垂直出+水平入（bottom→left）
4. **改引擎前先用对照实验验证假设** — 写最小 test case 确认行为，不要直接改全量代码
