# Flowchart Engine — 功能清单 & 验证矩阵

> 闭环：功能清单 → 测试 case → 渲染验证 → 回标状态
> 最后更新：2026-03-20

## 状态标注

- ✅ 已实现 + 已验证（有 test case + 渲染确认）
- ⚠️ 已实现 + 未充分验证（功能存在但缺专项 test case）
- ❌ 未实现（能力缺口）
- 🔧 已实现但有已知问题（见 output/cases.md）

---

## 一、拓扑模式

| 模式 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| 线性链 | ✅ | deep-chain(8级), release(7级) | A→B→C→...→Z |
| 1→2 对称扇出 | ✅ | cicd(Build fork), L2-fanout | 共享主干 Z-bend |
| 1→N 扇出(N≥3) | ✅ | etl(1→4), L3-fanout3(1→3) | 共享主干直角折线，直连节点边缘 |
| 1→N 扇出(N≥6) | ✅ | wide-fanout(1→6) | 目标不同列，走普通路由 |
| N→1 汇聚 | ✅ | wide-fanout(6→1) | port spread 分散 |
| 菱形决策分支 | ✅ | payment, approval, ecommerce | diamond + Yes/No label |
| 回环/重试 | ✅ | payment, approval, bluegreen | backEdge + 绕行路由 |
| 反向边(非回环) | ✅ | release(rollback→staging) | backEdge:false + port hint |
| 多对多交叉 | ✅ | event-driven | cross-publish + cross-consume |
| 状态机(双向) | ✅ | state-machine | 多方向状态转换 |
| 跨 group 连线 | ✅ | cross-group | 边穿过 group 边界 |
| Saga 补偿 | ✅ | saga | 正向+补偿双通道 |

## 二、方向

| 模式 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| 水平(L→R) | ✅ | release, horizontal, cicd | 主流方向 |
| 垂直(T→B) | ✅ | payment, approval | col=固定, row 递增 |
| 混合(水平+垂直) | ✅ | etl, microservice | 多方向组合 |
| 反向(R→L) | ✅ | release(rollback→staging) | backEdge:false 控制 |

## 三、节点类型

| 类型 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| rect | ✅ | 所有 flow | 默认矩形 |
| diamond | ✅ | payment, approval, ecommerce | 决策节点 |
| ellipse | ✅ | payment(start/end) | 开始/结束 |
| pill | ✅ | event-driven, microservice | 消息 topic |
| cylinder | ✅ | etl, microservice | 数据库 |
| cloud | ✅ | microservice | 外部服务，支持多行文本 |
| hexagon | ✅ | user-journey(Prepare Data), data-pipeline(Merge/Clean/Transform), api-sequence(Auth Check) | 六边形处理节点 |
| parallelogram | ✅ | user-journey(User Input/Show Error), data-pipeline(CSV/API/Report/Output) | 平行四边形 I/O 节点 |

## 四、边特性

| 特性 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| 实线箭头 | ✅ | 所有 flow | 默认 |
| 虚线箭头 | ✅ | microservice(DB连线), release(rollback) | dashed: true |
| 彩色边 | ✅ | event-driven(橙/紫), microservice(红) | color: 'red' |
| 带 label | ✅ | ecommerce(Yes/No), approval | label + labelColor |
| back-edge 绕行 | ✅ | payment, bluegreen | backEdge: true, backEdgeSide |
| back-edge 禁用 | ✅ | release | backEdge: false + fromPort/toPort |
| 共享主干(fork) | ✅ | etl(4路), L3-fanout3(3路) | N-way fork 直角折线 |
| 端口指定 | ✅ | 多个 | fromPort/toPort 覆盖 autoPort |

## 五、分组

| 模式 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| nodeGroup | ✅ | cicd, etl, event-driven | 实线包裹 |
| dashed boundary | ✅ | microservice, ecommerce | 虚线区域 |
| 嵌套 group | ✅ | nested-groups | group 包 group |
| colSpan 跨列节点 | ✅ | microservice(API Gateway) | 节点跨多列 |
| 泳道(多角色) | ✅ | ticket-swimlane(Customer/Agent/System 三行) | 横向分道 + 跨道连线 |

## 六、路由算法

| 算法 | 状态 | 触发条件 | 说明 |
|------|------|----------|------|
| 直线 | ✅ | 近乎水平/垂直 + 无障碍 | snap 到完美正交 |
| Fork 共享主干 | ✅ | N≥2 同源同侧同列 | 直角折线，直连节点边缘 |
| Same-axis Z-bend | ✅ | 同轴端口(H→H / V→V) | 保证箭头方向正确 |
| L-bend | ✅ | 跨轴端口 + 无障碍 | 一个直角拐弯 |
| Perpendicular Z-bend | ✅ | 跨轴 + L-bend 被挡 | 4段 escape-approach |
| A* 寻路 | ✅ | 以上全失败 | 网格寻路兜底 |

## 七、业务场景覆盖

| 场景 | 状态 | 验证 case | 说明 |
|------|------|-----------|------|
| 支付流程 | ✅ | payment | 决策+回环+异常 |
| CI/CD 流水线 | ✅ | cicd | 水平链+fork |
| 发布流水线 | ✅ | release | 水平链+rollback+monitor |
| 电商订单 | ✅ | ecommerce | 泳道+决策 |
| 审批流 | ✅ | approval | 多级审批+驳回 |
| ETL 数据管道 | ✅ | etl | 扇出+汇聚+监控 |
| 微服务架构 | ✅ | microservice | 分层+消息+外部 |
| 事件驱动 | ✅ | event-driven | 发布/订阅交叉 |
| OAuth 认证 | ✅ | oauth | token 刷新回环 |
| 状态机 | ✅ | state-machine | 多向转换 |
| 蓝绿部署 | ✅ | bluegreen | 切换+回滚 |
| Saga 分布式事务 | ✅ | saga | 正向+补偿 |
| 错误级联 | ✅ | error-cascade | 级联失败 |
| 用户旅程 | ✅ | user-journey | 注册流程：hexagon+parallelogram+决策回环 |
| API 调用序列 | ✅ | api-sequence | 6 级垂直链 + 侧向服务 + 分层 group |
| 数据库 ER | ❌ | — | 实体关系图 |

---

## 能力缺口(TODO)

| 优先级 | 缺口 | 说明 | 预估复杂度 |
|--------|------|------|-----------|
| P1 | 泳道布局 | 多角色横向分道，需要 swimlane group 类型 | 中 |
| P2 | hexagon/parallelogram 节点 | 形状已有原子，缺 flow 示例 | 低(仅加 case) |
| P2 | 用户旅程场景 | 端到端业务流程 | 低(仅加 case) |
| P2 | API 调用序列 | 类似时序图的垂直调用 | 低(仅加 case) |
| P3 | ER 关系图 | 实体关系，需要多对多连线 | 中 |

---

## 验证方法

```bash
# 全量测试
node output/layout-render.js

# 渲染单张
cd render && uv run python render_excalidraw.py ../output/excalidraw/<name>.excalidraw --output ../output/png/<name>.png --scale 2

# 视觉检查
open output/gallery.html
```

## 关联文档

- `output/cases.md` — 视觉问题跟踪(FIXED/OPEN)
- `lib/layout-cases.md` — 路由 case 集(单元测试级)
- `AGENTS.md` — 不越级原则 + 踩坑记录
- `docs/generators.md` — config 规格
