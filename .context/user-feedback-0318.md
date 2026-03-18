# 用户反馈 2026-03-18 Gallery Review

## 肯定
- barPlace (b1, b2) 做得不错 ✅

## 待修（timePlace）
- 行标签左侧被裁 — padX/labelWidth 不够，"Sprint 1" → 显示 "print 1"
- Deploy 右侧被裁 — 3 天 bar 太窄 + 右侧 padding 不够
- "Review" milestone 标签和 Frontend bar 重叠
- 文字字体大小和位置需注意 — 短 bar 的文字应自适应缩小

## 待修（routing，后面用 ASCII-first 单独修）
- f2 CI/CD — 箭头重叠挤一坨，Unit Test / Deploy 区域灾难
- f5 Microservice — Gateway fan-out 锯齿
- f8 ETL — fan-out 路由垃圾，Warehouse/ElasticSearch 被裁

## 待修（config 设计）
- f4 E-Commerce — "取消订单" 放在 col1 row4 不合理，应该放 customer lane 或独立位置

## 方法论沉淀
- 原子化拆解方法：看参考实现 → 数元素分类 → 定组件边界 → 参数控制变体
- "虚线+圆圈 = 一个组件，圆圈通过 dot:true/false 控制" — 这是组件化的核心思想
- 拆解方案要找用户确认，不自己闷头搞

## 方向决策
- 选 A：继续 loop 新策略（treePlace → freePlace），routing 后面单独修
