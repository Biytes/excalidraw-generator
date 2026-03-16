# 工作状态

## 最近完成 (2026-03-16)
- gantt.js replica 反哺完成（v8），所有 Advanced 特性从 replica 迁移到 config-driven 生成器
- 新增能力：barPad / 时间标注(startLabel/endLabel) / row分行 / 短bar合并 / label2 / weeklyGrid / columnLabelAlign:right / axisExtend / phasePlacement:columns / groupBackgrounds可配置 / 相邻task自动去pad
- 列标签区域对齐 replica（22px Cascadia，64px 高度）
- 图例改为方块，标签颜色加深
- elements.js 全色系新增 bgLight 字段
- 回归测试通过：wallet-sdk(64) / wallet-sdk-dark(64) / app-launch(61) / data-pipeline(64) / frontend-redesign(45) / complex-example(154) / complex-example-light(154)
- complex-example dark/light 两版渲染验证

## 已验证
- 6 种生成器全部可用：gantt/timeline/flowchart/layered/barchart/mindmap
- style 切换（sketch/formal）
- theme 切换（light/dark）
- shortName 文本溢出方案
- gantt Advanced 全部特性（含 replica 反哺的所有能力）
- 新旧 config 完全兼容（所有新字段可选，旧 config 元素数不变）
- render.sh 一键渲染
- 相邻 task 自动去 pad（UAT 组验证通过）

## 待处理
- [ ] Git 初始 commit（用户要求过，待执行）
- [ ] gantt.js 拆文件夹 + 自动化测试（用户明确要求）
- [ ] complex-example subtask 时间重叠问题（数据问题，非 bug — 同 row 的 subtask 时间不应重叠）
- [ ] timeline/flowchart/layered/mindmap 的 style/theme 支持（barchart 已有 style，gantt 已有 theme）
