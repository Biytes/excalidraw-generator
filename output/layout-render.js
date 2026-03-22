#!/usr/bin/env node
/**
 * layout.js 验证 — 用声明式配置重写 f1 (Payment Flow)
 *
 * 对比：原 f1 手写了所有 x, y, pts
 * 新 f1：只声明 col, row, from, to → 算法自动算坐标
 */

const path = require('path');
const fs = require('fs');
const { resetSeed, setStyle, setTheme, setColorTheme, getColor, themeColor, estimateTextWidth, text, rect, diamond, ellipse, arrow, hexagon, parallelogram, pill, line, wrapExcalidraw } = require(path.join(__dirname, '..', 'lib', 'elements'));
const { titleBlock, dashedBoundary, columnMarker, timeBar, todayMarker, rowStripe, phaseBar, legend: legendComp } = require(path.join(__dirname, '..', 'lib', 'components'));
const { layout, validateRouting, validateConfig } = require(path.join(__dirname, '..', 'lib', 'layout'));
const { render: renderNodeFromType } = require(path.join(__dirname, '..', 'lib', 'node-types'));

const OUTDIR = path.join(__dirname, 'excalidraw');

// ═══════════════════════════════════════════════════
// F1: Payment Flow — 声明式配置
// 注意：不写任何 x, y, w, h, pts！
// ═══════════════════════════════════════════════════
const f1_config = {
  layout: { colGap: 60, rowGap: 55, padX: 80, padY: 40, startY: 60 },
  nodes: [
    { id: 'start',   col: 1, row: 0, type: 'ellipse',  label: 'Start',    color: 'blue',   fontSize: 13 },
    { id: 's1',      col: 1, row: 1, type: 'rect',     label: '选择支付方式', color: 'blue',   fontSize: 13 },
    { id: 'd1',      col: 1, row: 2, type: 'diamond',  label: '余额足够?',   color: 'orange', fontSize: 11 },
    { id: 's2',      col: 1, row: 3, type: 'rect',     label: '扣款处理',    color: 'green',  fontSize: 13 },
    { id: 'd2',      col: 1, row: 4, type: 'diamond',  label: '成功?',      color: 'orange', fontSize: 11 },
    { id: 'end_ok',  col: 1, row: 5, type: 'ellipse',  label: '完成',       color: 'green',  fontSize: 13 },
    // 右侧分支
    { id: 's3',      col: 2, row: 2, type: 'rect',     label: '引导充值',    color: 'red',    fontSize: 13 },
    { id: 's4',      col: 2, row: 4, type: 'rect',     label: '记录异常',    color: 'red',    fontSize: 13 },
  ],
  edges: [
    { from: 'start', to: 's1' },
    { from: 's1',    to: 'd1' },
    { from: 'd1',    to: 's2',  label: 'Yes', labelColor: 'green', fromPort: 'bottom' },
    { from: 'd1',    to: 's3',  label: 'No',  labelColor: 'red',   fromPort: 'right' },
    { from: 's2',    to: 'd2' },
    { from: 'd2',    to: 'end_ok', label: 'Yes', labelColor: 'green', fromPort: 'bottom' },
    { from: 'd2',    to: 's4',     label: 'No',  labelColor: 'red',   fromPort: 'right' },
    // 回环
    { from: 's3',    to: 's1',  dashed: true, color: 'gray', backEdge: false, fromPort: 'top', toPort: 'right' },
    { from: 's4',    to: 's2',  dashed: true, color: 'gray', label: 'retry', labelFontSize: 9, backEdge: false, fromPort: 'top', toPort: 'right' },
  ],
  groups: [
    { type: 'dashed', id: 'err_zone', cols: [2, 2], rows: [2, 4], label: '异常处理区', color: 'red', opacity: 25 },
  ],
};

// ═══════════════════════════════════════════════════
// F5: Microservice Architecture — 声明式配置
// ═══════════════════════════════════════════════════
const f5_config = {
  layout: { colGap: 50, rowGap: 80, padX: 50, padY: 120, startY: 100 },
  nodes: [
    // Client layer (row 0)
    { id: 'web',    col: 1, row: 0, type: 'rect', label: 'Web App',     color: 'blue',   fontSize: 11 },
    { id: 'mobile', col: 2, row: 0, type: 'rect', label: 'Mobile App',  color: 'blue',   fontSize: 11 },
    { id: 'admin',  col: 3, row: 0, type: 'rect', label: 'Admin',       color: 'blue',   fontSize: 11 },
    // API Gateway (row 1) — 跨全部服务列
    { id: 'gw',     col: 0, row: 1, type: 'rect', label: 'API Gateway (Kong / Nginx)', color: 'orange', fontSize: 13, colSpan: 5 },
    // 交错排列：Service 紧挨其 Topic，不穿越
    { id: 'svc_user',  col: 0, row: 2, type: 'rect', label: 'User Service',      color: 'teal',   fontSize: 11 },
    { id: 'svc_inv',   col: 1, row: 2, type: 'rect', label: 'Inventory Service', color: 'purple', fontSize: 11 },
    { id: 'svc_order', col: 2, row: 2, type: 'rect', label: 'Order Service',     color: 'teal',   fontSize: 11 },
    { id: 'topic_0',   col: 3, row: 2, type: 'pill', label: 'order.created',     color: 'red',    fontSize: 10 },
    { id: 'svc_pay',   col: 4, row: 2, type: 'rect', label: 'Payment Service',   color: 'orange', fontSize: 11 },
    { id: 'topic_1',   col: 5, row: 2, type: 'pill', label: 'payment.done',      color: 'red',    fontSize: 10 },
    // Row 3: DB 跟着 Service，Consumer 跟着 Topic
    { id: 'db_user',       col: 0, row: 3, type: 'cylinder', label: 'Users DB',     color: 'teal' },
    { id: 'db_inv',        col: 1, row: 3, type: 'cylinder', label: 'Inventory DB', color: 'purple' },
    { id: 'db_order',      col: 2, row: 3, type: 'cylinder', label: 'Orders DB',    color: 'teal' },
    { id: 'svc_notify',    col: 3, row: 3, type: 'rect',     label: 'Notification', color: 'yellow', fontSize: 11 },
    { id: 'db_pay',        col: 4, row: 3, type: 'cylinder', label: 'Payments DB',  color: 'orange' },
    { id: 'svc_analytics', col: 5, row: 3, type: 'rect',     label: 'Analytics',    color: 'gray',   fontSize: 11 },
    // External
    { id: 'ext_pay', col: 4, row: 4, type: 'cloud', label: 'Payment Gateway', color: 'orange' },
  ],
  edges: [
    // Client → Gateway
    { from: 'web',    to: 'gw' },
    { from: 'mobile', to: 'gw' },
    { from: 'admin',  to: 'gw' },
    // Gateway → Services
    { from: 'gw', to: 'svc_user' },
    { from: 'gw', to: 'svc_inv' },
    { from: 'gw', to: 'svc_order' },
    { from: 'gw', to: 'svc_pay' },
    // Service → DB (同列直线)
    { from: 'svc_user',  to: 'db_user',  dashed: true, color: 'gray' },
    { from: 'svc_inv',   to: 'db_inv',   dashed: true, color: 'gray' },
    { from: 'svc_order', to: 'db_order', dashed: true, color: 'gray' },
    { from: 'svc_pay',   to: 'db_pay',   dashed: true, color: 'gray' },
    // Service → Topic (紧邻，直连)
    { from: 'svc_order', to: 'topic_0', color: 'red' },
    { from: 'svc_pay',   to: 'topic_1', color: 'red' },
    // Topic → Consumer
    { from: 'topic_0', to: 'svc_notify',    color: 'red' },
    { from: 'topic_1', to: 'svc_analytics', color: 'red' },
    // Payment → External
    { from: 'svc_pay', to: 'ext_pay', dashed: true, color: 'orange', fromPort: 'left', toPort: 'top' },
  ],
  groups: [
    { type: 'nodeGroup', id: 'clients',  cols: [1, 3], rows: [0, 0], label: 'Client Layer', color: 'blue' },
    { type: 'nodeGroup', id: 'services', cols: [0, 1], rows: [2, 2], label: 'Services',     color: 'teal' },
    { type: 'nodeGroup', id: 'datalayer', cols: [0, 1], rows: [3, 3], label: 'Data Layer',  color: 'gray' },
    // 两个领域组：服务 + topic + DB + consumer 垂直对齐
    { type: 'dashed', id: 'order_domain',   cols: [2, 3], rows: [2, 3], label: 'Order Domain',   color: 'teal',   opacity: 15 },
    { type: 'dashed', id: 'payment_domain', cols: [4, 5], rows: [2, 3], label: 'Payment Domain', color: 'orange', opacity: 15 },
  ],
};


// ═══════════════════════════════════════════════════
// F2: CI/CD Pipeline — 横向 + 并行分支
// ═══════════════════════════════════════════════════
const f2_config = {
  layout: { colGap: 70, rowGap: 50, padX: 40, padY: 40, startY: 120 },
  nodes: [
    { id: 'push',           col: 0, row: 1, type: 'rect', label: 'Git Push',        color: 'blue',   fontSize: 13 },
    { id: 'build',          col: 1, row: 1, type: 'rect', label: 'Build',           color: 'orange', fontSize: 13 },
    { id: 'test',           col: 2, row: 0, type: 'rect', label: 'Unit Test',       color: 'teal',   fontSize: 13 },
    { id: 'lint',           col: 2, row: 2, type: 'rect', label: 'Lint + Type',     color: 'teal',   fontSize: 13 },
    { id: 'deploy_staging', col: 3, row: 1, type: 'rect', label: 'Deploy Staging',  color: 'purple', fontSize: 13 },
    { id: 'gate',           col: 4, row: 1, type: 'diamond', label: '?',            color: 'orange', fontSize: 11, w: 36, h: 36 },
    { id: 'deploy_prod',    col: 5, row: 1, type: 'rect', label: 'Deploy Prod',     color: 'green',  fontSize: 13 },
  ],
  edges: [
    { from: 'push',  to: 'build' },
    { from: 'build', to: 'test', toPort: 'left' },
    { from: 'build', to: 'lint', toPort: 'left' },
    { from: 'test',  to: 'deploy_staging' },
    { from: 'lint',  to: 'deploy_staging' },
    { from: 'deploy_staging', to: 'gate' },
    { from: 'gate',  to: 'deploy_prod' },
  ],
  groups: [
    { type: 'dashed', id: 'parallel', cols: [2, 2], rows: [0, 2], label: 'parallel', color: 'teal', opacity: 25 },
  ],
};

// ═══════════════════════════════════════════════════
// F3: User Decision Tree — 深层嵌套判断
// ═══════════════════════════════════════════════════
const f3_config = {
  layout: { colGap: 60, rowGap: 55, padX: 60, padY: 40, startY: 60 },
  nodes: [
    { id: 'entry',   col: 1, row: 0, type: 'ellipse',  label: '用户访问',    color: 'blue',   fontSize: 11 },
    { id: 'd_login', col: 1, row: 1, type: 'diamond',  label: '已登录?',     color: 'orange', fontSize: 10 },
    { id: 'login',   col: 0, row: 1, type: 'rect',     label: '登录页',      color: 'red',    fontSize: 12 },
    { id: 'd_vip',   col: 1, row: 2, type: 'diamond',  label: 'VIP?',        color: 'purple', fontSize: 10 },
    { id: 'premium', col: 2, row: 2, type: 'rect',     label: 'Premium 面板', color: 'purple', fontSize: 12 },
    { id: 'd_order', col: 1, row: 3, type: 'diamond',  label: '有订单?',     color: 'teal',   fontSize: 10 },
    { id: 'orders',  col: 2, row: 3, type: 'rect',     label: '订单列表',     color: 'teal',   fontSize: 12 },
    { id: 'home',    col: 1, row: 4, type: 'rect',     label: '首页推荐',     color: 'green',  fontSize: 12 },
  ],
  edges: [
    { from: 'entry',   to: 'd_login' },
    { from: 'd_login', to: 'login',   label: 'No',  labelColor: 'red',    fromPort: 'left' },
    { from: 'd_login', to: 'd_vip',   label: 'Yes', labelColor: 'green',  fromPort: 'bottom' },
    { from: 'd_vip',   to: 'premium', label: 'Yes', labelColor: 'purple', fromPort: 'right' },
    { from: 'd_vip',   to: 'd_order', label: 'No',  labelColor: 'orange', fromPort: 'bottom' },
    { from: 'd_order', to: 'orders',  label: 'Yes', labelColor: 'teal',   fromPort: 'right' },
    { from: 'd_order', to: 'home',    label: 'No',  labelColor: 'orange', fromPort: 'bottom' },
  ],
};

// ═══════════════════════════════════════════════════
// F4: E-Commerce Order Lifecycle — 3 泳道
// ═══════════════════════════════════════════════════
const f4_config = {
  layout: { colGap: 70, rowGap: 55, padX: 50, padY: 40, startY: 80 },
  nodes: [
    // Customer lane (col 0)
    { id: 'c1',       col: 0, row: 0, type: 'rect',     label: '浏览商品',   color: 'blue' },
    { id: 'c2',       col: 0, row: 1, type: 'rect',     label: '加入购物车', color: 'blue' },
    { id: 'c3',       col: 0, row: 2, type: 'rect',     label: '提交订单',   color: 'blue' },
    { id: 'c4',       col: 0, row: 3, type: 'hexagon',  label: '在线支付',   color: 'orange' },
    { id: 'c_pay_d',  col: 0, row: 4, type: 'diamond',  label: '支付成功?', color: 'orange', fontSize: 9 },
    { id: 'c_cancel', col: 2, row: 4, type: 'rect',    label: '取消订单',   color: 'red', fontSize: 11 },
    // 确认收货与签收同行，方便直连
    { id: 'c5',       col: 0, row: 8, type: 'rect',     label: '确认收货',   color: 'green' },
    { id: 'c6',       col: 0, row: 9, type: 'rect',     label: '评价',       color: 'green' },
    // Order System lane (col 1)
    { id: 'o1',       col: 1, row: 2, type: 'rect',     label: '创建订单',   color: 'teal' },
    { id: 'o2',       col: 1, row: 3, type: 'diamond',  label: '库存充足?', color: 'teal', fontSize: 9 },
    { id: 'o_oos',    col: 2, row: 3, type: 'rect',     label: '缺货通知',   color: 'red', fontSize: 10 },
    { id: 'o3',       col: 1, row: 5, type: 'rect',     label: '等待付款',   color: 'orange' },
    { id: 'o4',       col: 1, row: 6, type: 'rect',     label: '订单确认',   color: 'green' },
    { id: 'o5',       col: 1, row: 7, type: 'ellipse',  label: '完成',       color: 'green' },
    // Fulfillment lane (col 2)
    { id: 'f1',       col: 2, row: 6, type: 'rect',     label: '拣货打包',   color: 'purple' },
    { id: 'f2',       col: 2, row: 7, type: 'rect',     label: '发货物流',   color: 'purple' },
    { id: 'f3',       col: 2, row: 8, type: 'rect',     label: '签收',       color: 'green' },
  ],
  edges: [
    // Customer flow
    { from: 'c1', to: 'c2' },
    { from: 'c2', to: 'c3' },
    { from: 'c3', to: 'c4' },
    { from: 'c4', to: 'c_pay_d' },
    { from: 'c_pay_d', to: 'c_cancel', label: 'No', labelColor: 'red', fromPort: 'right' },
    { from: 'c5', to: 'c6' },
    // Cross-lane: submit → create
    { from: 'c3', to: 'o1' },
    // Order system
    { from: 'o1', to: 'o2' },
    { from: 'o2', to: 'o_oos', label: 'No', labelColor: 'red',   fromPort: 'right' },
    { from: 'o2', to: 'o3',   label: 'Yes', labelColor: 'green', fromPort: 'bottom' },
    // Cross-lane: pay success → order confirm
    { from: 'c_pay_d', to: 'o3', label: 'Yes', labelColor: 'green', dashed: true, fromPort: 'bottom', toPort: 'left' },
    { from: 'o3', to: 'o4' },
    { from: 'o4', to: 'o5' },
    // Cross-lane: confirmed → pick
    { from: 'o4', to: 'f1' },
    // Fulfillment
    { from: 'f1', to: 'f2' },
    { from: 'f2', to: 'f3' },
    // Cross-lane: delivered → confirm receipt
    { from: 'f3', to: 'c5', dashed: true, color: 'green' },
  ],
  groups: [
    { type: 'nodeGroup', id: 'lane1', cols: [0, 0], rows: [0, 9], label: 'Customer',     color: 'blue' },
    { type: 'nodeGroup', id: 'lane2', cols: [1, 1], rows: [2, 7], label: 'Order System',  color: 'teal' },
    { type: 'nodeGroup', id: 'lane3', cols: [2, 2], rows: [6, 8], label: 'Fulfillment',   color: 'purple' },
  ],
};

// ═══════════════════════════════════════════════════
// F6: Incident Response — 多角色 + 并行 + 条件汇聚
// ═══════════════════════════════════════════════════
const f6_config = {
  layout: { colGap: 50, rowGap: 80, padX: 40, padY: 40, startY: 60 },
  nodes: [
    { id: 'alert',         col: 1, row: 0, type: 'ellipse',       label: 'Alert',    color: 'red',    fontSize: 12 },
    { id: 'detect_auto',   col: 0, row: 1, type: 'parallelogram', label: '监控告警', color: 'red',    fontSize: 10 },
    { id: 'detect_manual', col: 2, row: 1, type: 'parallelogram', label: '人工上报', color: 'orange', fontSize: 10 },
    { id: 'ticket',        col: 1, row: 2, type: 'rect',    label: '创建工单',   color: 'orange', fontSize: 11 },
    { id: 'sev_d',         col: 1, row: 3, type: 'diamond', label: '严重程度?', color: 'orange', fontSize: 9 },
    { id: 'assign',        col: 1, row: 4, type: 'rect',    label: '分配处理人', color: 'teal',   fontSize: 11 },
    // 并行动作 — 同行展开
    { id: 'act_comm',      col: 0, row: 5, type: 'rect', label: '通知利益方', color: 'yellow', fontSize: 10 },
    { id: 'act_fix',       col: 1, row: 5, type: 'rect', label: '修复/回滚', color: 'teal',   fontSize: 10 },
    { id: 'act_doc',       col: 2, row: 5, type: 'rect', label: '记录时间线', color: 'purple', fontSize: 10 },
    // 收束 + 后续
    { id: 'fixed_d',       col: 1, row: 6, type: 'diamond', label: '已修复?',    color: 'green',  fontSize: 9 },
    { id: 'verify',        col: 1, row: 7, type: 'rect',    label: '验证修复',   color: 'green',  fontSize: 11 },
    { id: 'postmortem',    col: 1, row: 8, type: 'rect',    label: 'Post-Mortem', color: 'purple', fontSize: 10 },
    { id: 'close',         col: 1, row: 9, type: 'ellipse', label: 'Close',     color: 'green',  fontSize: 12 },
  ],
  edges: [
    { from: 'alert', to: 'detect_auto' },
    { from: 'alert', to: 'detect_manual' },
    { from: 'detect_auto',   to: 'ticket' },
    { from: 'detect_manual', to: 'ticket' },
    { from: 'ticket', to: 'sev_d' },
    { from: 'sev_d',  to: 'assign', fromPort: 'bottom' },
    // Fan-out: 同行 → 左中右
    { from: 'assign', to: 'act_comm' },
    { from: 'assign', to: 'act_fix' },
    { from: 'assign', to: 'act_doc' },
    // Converge
    { from: 'act_comm', to: 'fixed_d' },
    { from: 'act_fix',  to: 'fixed_d' },
    { from: 'act_doc',  to: 'fixed_d' },
    // Resolve
    { from: 'fixed_d', to: 'verify',     label: 'Yes', labelColor: 'green', fromPort: 'bottom' },
    { from: 'fixed_d', to: 'assign',     label: 'No',  labelColor: 'red', dashed: true },
    { from: 'verify',  to: 'postmortem' },
    { from: 'postmortem', to: 'close' },
  ],
  groups: [
    { type: 'dashed', id: 'par_respond', cols: [0, 2], rows: [5, 5], label: 'parallel', color: 'teal', opacity: 20 },
  ],
};

// ═══════════════════════════════════════════════════
// 渲染器：layout 输出 → Excalidraw 元素
// ═══════════════════════════════════════════════════
// renderNode — 委托给 node-types 注册表
function renderNode(n) {
  return renderNodeFromType(n);
}

function renderEdge(e, positioned) {
  const els = [];
  const stroke = e.color ? (e.color.startsWith('#') ? e.color : getColor(e.color).stroke) : themeColor('title');
  const edgeId = e.id || `e_${e.from}_${e.to}`;

  // 计算 binding（箭头绑定到 from/to 节点）
  let startBinding = null, endBinding = null;
  if (positioned) {
    const fromNode = positioned[e.from];
    const toNode = positioned[e.to];
    if (fromNode) startBinding = { elementId: fromNode.id, focus: 0, gap: 1 };
    if (toNode)   endBinding   = { elementId: toNode.id,   focus: 0, gap: 1 };
  }

  if (e._curveType === 'sCurve') {
    // 树状图 S 曲线：用 line 不用 arrow（Markmap 风格，无箭头）
    els.push(line(edgeId, e.x, e.y, e.pts, {
      stroke,
      strokeWidth: 1.5,
      roughness: 0,
    }));
  } else {
    els.push(arrow(edgeId, e.x, e.y, e.pts, {
      stroke,
      strokeStyle: e.dashed ? 'dashed' : 'solid',
      roughness: 0,  // 连线始终 formal，不受 sketch 风格影响
      endArrowhead: e.endArrowhead || 'arrow',
      startBinding,
      endBinding,
      // 只有多段折线（3+ points）才加圆角，直线不弯
      roundness: e.pts.length > 2 ? { type: 2 } : null,
    }));

    // 边标签：独立 text（不绑到箭头上，避免被线遮挡）
    if (e.label) {
      const lc = e.labelColor ? (e.labelColor.startsWith('#') ? e.labelColor : getColor(e.labelColor).stroke) : stroke;
      els.push(text(`${edgeId}_l`, e.lx, e.ly, 40, 14, e.label, {
        fontSize: e.labelFontSize || 10,
        color: lc,
      }));
    }
  }
  return els;
}

function renderGroup(g) {
  if (g.type === 'nodeGroup') {
    const { nodeGroup } = require(path.join(__dirname, '..', 'lib', 'components'));
    const ng = nodeGroup(g.id, g.x, g.y, g.w, g.h, g.label, { color: g.color, titleFontSize: g.titleFontSize || 13 });
    return ng.elements;
  }
  if (g.type === 'dashed') {
    const db = dashedBoundary(g.id, g.x, g.y, g.w, g.h, { label: g.label, color: g.color || 'gray', opacity: g.opacity || 25 });
    return db.elements;
  }
  return [];
}

function buildFromLayout(name, title, subtitle, config) {
  resetSeed();
  setStyle('sketch');
  // 支持 config._theme: 'dark' | 'light' (默认 light)
  if (config._theme) setTheme(config._theme);
  // 支持 config._colorTheme: 配色主题（21 套）
  setColorTheme(config._colorTheme || 'default');
  const elements = [];

  // 运行布局引擎
  const result = layout(config);
  const layoutType = config.layout?.type || 'grid';

  // Title
  const centerX = result.totalW / 2;
  const tb = titleBlock(name, centerX, 16, title, subtitle);
  elements.push(...tb.elements);

  // ── Bar chart 装饰：坐标轴、网格线、数值标签、X 轴标签 ──
  if (layoutType === 'bar' && result.meta) {
    const m = result.meta;
    const chartW = m.barW * result.nodes.length + m.barGap * (result.nodes.length + 1);

    // Y 轴
    elements.push(line('y_axis', m.chartLeft, m.chartTop, [[0, 0], [0, m.chartHeight]], {
      stroke: '#dee2e6', strokeWidth: 1, roughness: 0,
    }));
    // X 轴
    elements.push(line('x_axis', m.chartLeft, m.chartBottom, [[0, 0], [chartW, 0]], {
      stroke: '#dee2e6', strokeWidth: 1, roughness: 0,
    }));

    // Y 轴刻度 + 网格线
    const yLabelCount = 5;
    for (let i = 0; i <= yLabelCount; i++) {
      const val = m.yMin + (m.yMax - m.yMin) * (i / yLabelCount);
      const y = m.chartBottom - (i / yLabelCount) * m.chartHeight;
      if (i > 0) {
        elements.push(line(`grid_${i}`, m.chartLeft, y, [[0, 0], [chartW, 0]], {
          stroke: '#f1f3f5', strokeWidth: 1, roughness: 0,
        }));
      }
      const label = Number.isInteger(val) ? String(val) : val.toFixed(0);
      elements.push(text(`yl_${i}`, m.chartLeft - 55, y - 8, 50, 16, label, {
        fontSize: 11, color: '#868e96', textAlign: 'right',
      }));
    }

    // 每个柱子的数值标签 + X 轴标签
    result.nodes.forEach(n => {
      const c = getColor(n.color || 'blue');
      elements.push(text(`val_${n.id}`, n.x + n.w / 2 - 15, n.y - 18, 30, 14, String(n.value ?? 0), {
        fontSize: 11, color: c.stroke, textAlign: 'center',
      }));
      elements.push(text(`xl_${n.id}`, n.x + n.w / 2 - 30, m.chartBottom + 8, 60, 16, n.label, {
        fontSize: 11, color: '#495057', textAlign: 'center',
      }));
    });
  }

  // ── Time layout 装饰（flat row 模式专用，group 模式在上面已处理）──
  if (layoutType === 'time' && result.meta && !result.meta.ganttGroups) {
    const m = result.meta;
    const rowLabels = config._rowLabels || [];
    const ganttGroups = config._ganttGroups || [];
    const timeAreaRight = result.totalW - m.padX;
    const timeAreaW = timeAreaRight - m.timeAreaLeft;
    const axisY = m.padY - 8;

    // helper: row → Y coordinate（支持可变行高）
    const rowToY = (r) => m.padY + (m.rowYMap ? (m.rowYMap[r] ?? r * (m.rowH + m.rowGap)) : r * (m.rowH + m.rowGap));

    // 子任务行检测（用于 band/separator 精确计算）
    const _subtaskRowSet = new Set();
    (config.nodes || []).forEach(n => { if (n._isSubtask) _subtaskRowSet.add(n.row ?? 0); });
    const barHOf = (r) => _subtaskRowSet.has(r) ? (config.layout?.subRowHeight || 28) : m.rowH;
    const gapOf = (r) => _subtaskRowSet.has(r) ? (config.layout?.subRowGap || m.rowGap) : m.rowGap;
    const bottomY = rowToY(m.maxRow) + barHOf(m.maxRow) + gapOf(m.maxRow);

    // ─── Layer -2: Phase backgrounds（全高垂直色带，对标 replica）───
    if (config._phases) {
      const bgTop = axisY - 5;
      const bgH = bottomY - bgTop + 10;
      config._phases.forEach((p, i) => {
        const ps = new Date(p.start).getTime();
        const pe = new Date(p.end).getTime();
        const px = m.timeAreaLeft + (ps - m.timeMin) * m.pxPerMs;
        const pw = (pe - ps) * m.pxPerMs;
        const c = getColor(p.color || 'blue');
        elements.push(rect(`phasebg_${i}`, px, bgTop, pw, bgH, {
          stroke: 'transparent', bg: c.bgLight || c.bg, strokeWidth: 0, opacity: 40, roughness: 0,
        }));
      });
    }

    // ─── Layer -1: Phase bars（顶部项目阶段条，对标 replica PHASE_H=52）───
    if (config._phases) {
      const phaseH = 52;
      const phaseGap = 8;
      // 对标 replica: phaseY=12, colDotY=phase+18, colLabel=+14, colDesc=+40, axis=colDotY+64
      // axisY 往上推: 列区域(64) + gap(18) + phaseH(52) = 134
      const phaseY = axisY - 134;
      config._phases.forEach((p, i) => {
        const ps = new Date(p.start).getTime();
        const pe = new Date(p.end).getTime();
        const px = m.timeAreaLeft + (ps - m.timeMin) * m.pxPerMs + phaseGap / 2;
        const pw = (pe - ps) * m.pxPerMs - phaseGap;
        const c = getColor(p.color || 'blue');
        const pb = phaseBar(`phase_${i}`, px, phaseY, pw, phaseH, p.label, {
          color: p.color, fontSize: 22,
        });
        elements.push(...pb.elements);
      });
    }

    // ─── Layer 0: 背景 ───
    if (ganttGroups.length > 0) {
      // gantt 模式：group 色带背景（对标 replica: #e8edf4, opacity 30/18）
      // bg: false 的组跳过背景
      let bgIdx = 0;
      ganttGroups.forEach((g, i) => {
        if (g.bg === false) return;
        const [rMin, rMax] = g.rows;
        const bandY = rowToY(rMin) - gapOf(rMin) / 2;
        const bandH = rowToY(rMax) + barHOf(rMax) + gapOf(rMax) / 2 - bandY;
        // 暗色模式下 groupBand 对比度不足，提升 opacity
        const isDarkMode = config._theme === 'dark';
        elements.push(rect(`gband_${i}`, m.timeAreaLeft, bandY, timeAreaRight - m.timeAreaLeft, bandH, {
          stroke: 'transparent', bg: themeColor('groupBand'), strokeWidth: 0, roughness: 0,
          opacity: bgIdx % 2 === 0 ? (isDarkMode ? 55 : 30) : (isDarkMode ? 35 : 18),
        }));
        bgIdx++;
      });
    } else {
      // 简单模式：干净白底，不画行条纹（对标 wallet gantt generator）
    }

    // ─── Layer 1: 水平轴线 ───
    // 复杂模式：全宽粗线（覆盖标签区）；简单模式：内容区细线（对标原 generator strokeWidth:1）
    const isComplex = ganttGroups.length > 0;
    const axisX0 = isComplex ? 5 : m.timeAreaLeft - 10;
    const axisW = (isComplex ? timeAreaRight + 30 : timeAreaRight + 10) - axisX0;
    elements.push(line('time_axis', axisX0, axisY, [[0, 0], [axisW, 0]], {
      stroke: themeColor('axisStrong'), strokeWidth: isComplex ? 2 : 1, roughness: 0,
    }));

    // ─── Layer 1b: 列标记 ───
    if (config._columns) {
      // 使用自定义列（gantt 模式）
      config._columns.forEach((col, i) => {
        const colTs = new Date(col.date).getTime();
        const x = m.timeAreaLeft + (colTs - m.timeMin) * m.pxPerMs;
        if (x >= m.timeAreaLeft - 10 && x <= timeAreaRight + 10) {
          // 圆点（对标 replica: ellipse 10x10）
          const dotY = axisY - 64;
          elements.push(ellipse(`cdot_${i}`, x - 5, dotY - 5, 10, 10, {
            stroke: themeColor('colDot'), bg: themeColor('colDot'),
          }));
          // 列标签（对标 replica: dotY+14, fontSize:22）
          elements.push(text(`tcl_${i}`, x + 8, dotY + 14, 80, 28, col.label, {
            fontSize: 22, fontFamily: 3, color: themeColor('colLabel'), textAlign: 'left',
          }));
          // 描述（对标 replica: dotY+40, fontSize:11）
          if (col.desc) {
            const dw = col.desc.length * 7.5 + 10;
            elements.push(text(`tcd_${i}`, x + 8, dotY + 40, dw, 16, col.desc, {
              fontSize: 11, fontFamily: 3, color: themeColor('colDesc'), textAlign: 'left',
            }));
          }
          // 竖线（虚线，从圆点下方到底部，比周网格线深）
          const vlTop = dotY + 10;
          elements.push(line(`tcline_${i}`, x, vlTop, [[0, 0], [0, bottomY - vlTop + 20]], {
            stroke: themeColor('gridStrong'), strokeWidth: 1, strokeStyle: 'dashed', roughness: 0,
          }));
        }
      });
      // 周网格线：每对相邻列之间 3 条虚线（对标 replica weeklyGrid）
      if (config._columns.length > 1) {
        let weekIdx = 0;
        for (let ci = 0; ci < config._columns.length - 1; ci++) {
          const x0ts = new Date(config._columns[ci].date).getTime();
          const x1ts = new Date(config._columns[ci + 1].date).getTime();
          const x0 = m.timeAreaLeft + (x0ts - m.timeMin) * m.pxPerMs;
          const x1 = m.timeAreaLeft + (x1ts - m.timeMin) * m.pxPerMs;
          const span = x1 - x0;
          for (let j = 1; j <= 3; j++) {
            const wx = x0 + (span * j) / 4;
            elements.push(line(`wgrid_${weekIdx}`, wx, axisY, [[0, 0], [0, bottomY - axisY]], {
              stroke: themeColor('gridWeak'), strokeWidth: 1, strokeStyle: 'dashed', roughness: 0, opacity: 60,
            }));
            weekIdx++;
          }
        }
      }
    } else {
      // 自动月份标记（简单模式，对标 wallet generator 样式）
      const _months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const startDate = new Date(m.timeMin);
      const endDate = new Date(m.timeMax);
      let d = new Date(startDate.getFullYear(), startDate.getMonth(), 1); // 从当月1号开始
      let colIdx = 0;
      while (d.getTime() <= endDate.getTime()) {
        const x = m.timeAreaLeft + (d.getTime() - m.timeMin) * m.pxPerMs;
        // 允许月份标记出现在 timeAreaLeft 左侧 30px 以内（不强行 clamp 避免重叠）
        if (x >= m.timeAreaLeft - 30 && x <= timeAreaRight) {
          // 小圆点（贴轴线，中心在 axisY - 2）
          elements.push(ellipse(`cdot_s${colIdx}`, x - 3, axisY - 5, 6, 6, {
            stroke: themeColor('colDot'), bg: themeColor('colDot'),
          }));
          // 英文月份缩写（圆点正上方，左对齐于圆点）
          elements.push(text(`tcl_s${colIdx}`, x - 5, axisY - 20, 40, 14, _months[d.getMonth()], {
            fontSize: 13, fontFamily: 3, color: themeColor('colLabel'), textAlign: 'left',
          }));
        }
        colIdx++;
        d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      }
    }

    // ─── Layer 1c: Group 分隔线 + 行分隔线 ───
    if (ganttGroups.length > 0) {
      // gantt 模式：group 之间画粗分隔线，group 内部画细分隔线
      const groupRowSet = new Set(); // group 边界行（不画细分隔）
      ganttGroups.forEach((g, i) => {
        if (i > 0) {
          const sepRow = g.rows[0];
          groupRowSet.add(sepRow);
          // 分隔线：位于上一组最后一行 band 底部和当前组第一行 band 顶部之间
          const prevGroup = ganttGroups[i - 1];
          const prevLastRow = prevGroup.rows[1];
          const prevBandBot = rowToY(prevLastRow) + barHOf(prevLastRow) + gapOf(prevLastRow) / 2;
          const curBandTop = rowToY(sepRow) - gapOf(sepRow) / 2;
          const sepY = (prevBandBot + curBandTop) / 2;
          elements.push(line(`gsep_${i}`, m.timeAreaLeft, sepY, [[0, 0], [timeAreaRight - m.timeAreaLeft, 0]], {
            stroke: themeColor('separator'), strokeWidth: 1, strokeStyle: 'dashed', roughness: 0,
          }));
        }
      });
      // group 内部细分隔线（不画，gantt 模式只画 group 间的粗线）
    } else {
      // 简单模式：不画行分隔线，纯靠 rowGap 留白分行（对标 gantt generator 样式）
    }

    // ─── Layer 2: 左侧标签（对标 replica: label 居中 mainRows，label2 居中 subtask rows，不显示 name）───
    if (ganttGroups.length > 0) {
      ganttGroups.forEach((g, i) => {
        const [rMin, rMax] = g.rows;
        const labelLines = g.label ? g.label.split('\n') : [];
        const lineH = 15; // fontSize:12 × 1.25 行高

        if (g.mainRows && g.mainRows[0] !== g.mainRows[1]) {
          // ── SPLIT MODE: label 居中 mainRows，label2 居中 subtask rows ──
          const [mMin, mMax] = g.mainRows;
          const mainTopY = rowToY(mMin);
          const mainBotY = rowToY(mMax) + m.rowH;
          const mainCenterY = (mainTopY + mainBotY) / 2;

          // label 居中于 mainRows 区域
          const totalLabelH = labelLines.length * lineH;
          let ly = mainCenterY - totalLabelH / 2;
          labelLines.forEach((ln, li) => {
            elements.push(text(`gg_${i}_l${li}`, 5, ly, m.labelWidth, 16, ln, {
              fontSize: 12, fontFamily: 3, color: themeColor('labelSecondary'), textAlign: 'right',
            }));
            ly += lineH;
          });

          // label2 居中于 subtask rows 区域 (mainRows 之后到 rMax)
          if (g.label2) {
            const subMin = mMax + 1;
            const subH = 28; // 子任务 bar 高度
            const subTopY = rowToY(subMin);
            const subBotY = rowToY(rMax) + subH;
            const subCenterY = (subTopY + subBotY) / 2;
            const l2Lines = g.label2.split('\n');
            const l2TotalH = l2Lines.length * lineH;
            let l2y = subCenterY - l2TotalH / 2;
            l2Lines.forEach((ln, li) => {
              elements.push(text(`gg_${i}_l2_${li}`, 5, l2y, m.labelWidth, 16, ln, {
                fontSize: 12, fontFamily: 3, color: themeColor('labelSecondary'), textAlign: 'right',
              }));
              l2y += lineH;
            });
          }
        } else {
          // ── SIMPLE MODE: label 居中于整个行范围 ──
          const gTopY = rowToY(rMin);
          const gBotY = rowToY(rMax) + m.rowH;
          const gCenterY = (gTopY + gBotY) / 2;
          const totalLabelH = labelLines.length * lineH;
          let ly = gCenterY - totalLabelH / 2;
          labelLines.forEach((ln, li) => {
            elements.push(text(`gg_${i}_l${li}`, 5, ly, m.labelWidth, 16, ln, {
              fontSize: 12, fontFamily: 3, color: themeColor('labelSecondary'), textAlign: 'right',
            }));
            ly += lineH;
          });
        }
      });
    } else {
      // 简单模式：per-row 标签
      for (let r = 0; r <= m.maxRow; r++) {
        const label = rowLabels[r] || '';
        if (!label) continue;
        const ly = rowToY(r) + m.rowH / 2 - 7;
        elements.push(text(`trl_${r}`, m.padX, ly, m.labelWidth - 10, 16, label, {
          fontSize: 12, color: themeColor('label'), textAlign: 'right',
        }));
      }
    }

    // ─── Layer 3: Today 标记线 ───
    if (config._today) {
      const todayTs = new Date(config._today).getTime();
      const todayX = m.timeAreaLeft + (todayTs - m.timeMin) * m.pxPerMs;
      if (todayX >= m.timeAreaLeft && todayX <= timeAreaRight) {
        const tm = todayMarker('today', todayX, axisY, bottomY);
        elements.push(...tm.elements);
      }
    }

    // ─── Layer 4: Legend（左上角竖排，与标题同高）───
    if (config._legend) {
      const itemH = 20;
      const legendStartY = 0; // 贴顶
      const legendX = 10;
      config._legend.forEach((item, i) => {
        const c = getColor(item.color || 'blue');
        const boxW = 16, boxH = 14;
        const ly = legendStartY + i * itemH;
        elements.push(rect(`leg_${i}_box`, legendX, ly, boxW, boxH, {
          stroke: c.stroke, bg: c.fill || c.bg, strokeWidth: 1, roughness: 0,
        }));
        const tw = item.label.length * 8 + 4;
        elements.push(text(`leg_${i}_t`, legendX + boxW + 4, ly - 1, tw, 14, item.label, {
          fontSize: 10, color: themeColor('label'),
        }));
      });
    }
  }

  // ── Free layout 装饰：section 标题 ──
  if (layoutType === 'free' && result.meta && result.meta.sections) {
    const { sectionHeader } = require(path.join(__dirname, '..', 'lib', 'components'));
    result.meta.sections.forEach((sec, i) => {
      if (sec.name && sec.name !== 'default') {
        const sh = sectionHeader(`frsec_${i}`, result.meta.padX, sec.topY, result.totalW - result.meta.padX, sec.name, {
          fontSize: 16, h: result.meta.sectionHeaderH,
        });
        elements.push(...sh.elements);
      }
    });
  }

  // ── Gantt Group 模式装饰（phases + columns + axis + labels + legend）──
  if (layoutType === 'time' && result.meta?.ganttGroups) {
    const gm = result.meta;
    const ggs = gm.ganttGroups;
    const timeAreaRight = result.totalW - gm.padX;
    const fullW = result.totalW - gm.padX;
    const axisY = gm.padY - 8;
    const bottomY = Math.max(...ggs.map(g => g.bottomY)) + gm.rowGap;

    // ─── Layer -2: Phase backgrounds ───
    if (config._phases) {
      const bgTop = axisY - 5;
      const bgH = bottomY - bgTop + 10;
      config._phases.forEach((p, i) => {
        const ps = new Date(p.start).getTime();
        const pe = new Date(p.end).getTime();
        const px = gm.timeAreaLeft + (ps - gm.timeMin) * gm.pxPerMs;
        const pw = (pe - ps) * gm.pxPerMs;
        const c = getColor(p.color || 'blue');
        elements.push(rect(`gg_phasebg_${i}`, px, bgTop, pw, bgH, {
          stroke: 'transparent', bg: c.bgLight || c.bg, strokeWidth: 0, opacity: 40, roughness: 0,
        }));
      });
    }

    // ─── Layer -1: Phase bars ───
    if (config._phases) {
      const phaseH = 52;
      const phaseGap = 8;
      const phaseY = axisY - 134;
      config._phases.forEach((p, i) => {
        const ps = new Date(p.start).getTime();
        const pe = new Date(p.end).getTime();
        const px = gm.timeAreaLeft + (ps - gm.timeMin) * gm.pxPerMs + phaseGap / 2;
        const pw = (pe - ps) * gm.pxPerMs - phaseGap;
        const pb = phaseBar(`gg_phase_${i}`, px, phaseY, pw, phaseH, p.label, {
          color: p.color, fontSize: 22,
        });
        elements.push(...pb.elements);
      });
    }

    // ─── Layer 0: Group 行背景 ───
    // phase 色带已提供视觉分区，不额外画交替灰条

    // ─── Layer 1: 水平轴线（从 labelWidth 左侧到 timeAreaRight）───
    const axisX0 = gm.timeAreaLeft - 10;
    const axisW = timeAreaRight - axisX0;
    elements.push(line('gg_axis', axisX0, axisY, [[0, 0], [axisW, 0]], {
      stroke: themeColor('axisStrong'), strokeWidth: 1, roughness: 0,
    }));

    // ─── Layer 1b: 列标记（含 milestone 踩线变色）───
    // 构建 milestone 日期→颜色映射（精度到天）
    const msDateColorMap = {};
    result.nodes.forEach(n => {
      if (n.type === 'milestone' && n.start && n.color) {
        const d = new Date(n.start);
        const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
        msDateColorMap[key] = getColor(n.color);
      }
    });
    const getMsColor = (dateTs) => {
      const d = new Date(dateTs);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      return msDateColorMap[key] || null;
    };

    if (config._columns) {
      // 手动列标记（复杂甘特）
      config._columns.forEach((col, i) => {
        const colTs = new Date(col.date).getTime();
        const x = gm.timeAreaLeft + (colTs - gm.timeMin) * gm.pxPerMs;
        if (x >= gm.timeAreaLeft - 10 && x <= timeAreaRight + 10) {
          const dotY = axisY - 64;
          const msC = getMsColor(colTs);
          const dotColor = msC ? msC.stroke : themeColor('colDot');
          const lineColor = msC ? msC.stroke : themeColor('gridStrong');
          elements.push(ellipse(`gg_cdot_${i}`, x - 5, dotY - 5, 10, 10, {
            stroke: dotColor, bg: dotColor,
          }));
          elements.push(text(`gg_tcl_${i}`, x + 8, dotY + 14, 80, 28, col.label, {
            fontSize: 22, fontFamily: 3, color: themeColor('colLabel'), textAlign: 'left',
          }));
          if (col.desc) {
            const dw = col.desc.length * 7.5 + 10;
            elements.push(text(`gg_tcd_${i}`, x + 8, dotY + 40, dw, 16, col.desc, {
              fontSize: 11, fontFamily: 3, color: themeColor('colDesc'), textAlign: 'left',
            }));
          }
          const vlTop = dotY + 10;
          elements.push(line(`gg_tcline_${i}`, x, vlTop, [[0, 0], [0, bottomY - vlTop + 20]], {
            stroke: lineColor, strokeWidth: 2, strokeStyle: 'dashed', roughness: 0,
          }));
        }
      });
    } else {
      // 自动月份标记（简单甘特）
      const _months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const startDate = new Date(gm.timeMin);
      const endDate = new Date(gm.timeMax);
      let d = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
      let colIdx = 0;
      while (d.getTime() <= endDate.getTime()) {
        const x = gm.timeAreaLeft + (d.getTime() - gm.timeMin) * gm.pxPerMs;
        if (x >= gm.timeAreaLeft - 30 && x <= timeAreaRight) {
          const msC = getMsColor(d.getTime());
          const dotColor = msC ? msC.stroke : themeColor('colDot');
          elements.push(ellipse(`gg_cdot_s${colIdx}`, x - 3, axisY - 24, 6, 6, {
            stroke: dotColor, bg: dotColor,
          }));
          elements.push(text(`gg_tcl_s${colIdx}`, x - 30, axisY - 16, 60, 20, _months[d.getMonth()], {
            fontSize: 16, fontFamily: 1, color: themeColor('muted'), textAlign: 'center',
          }));
        }
        colIdx++;
        d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      }
    }

    // ─── Layer 2: 左侧 label + 分隔线 ───
    ggs.forEach((g, i) => {
      // 左侧 label（居中对齐 group 高度）
      if (g.label) {
        const labelLines = g.label.split('\n');
        const singleLine = labelLines.length === 1;
        const labelFs = singleLine ? 16 : 12;
        const lineH = singleLine ? 20 : 16;
        const totalH = labelLines.length * lineH;
        const centerY = g.topY + g.contentH / 2;
        let ly = centerY - totalH / 2;
        labelLines.forEach((ln, li) => {
          elements.push(text(`ggl_${i}_${li}`, 5, ly, gm.labelWidth || 120, lineH, ln, {
            fontSize: labelFs, fontFamily: 3,
            color: themeColor('label'), textAlign: 'right',
          }));
          ly += lineH;
        });
      }

      // 分隔线（group 之间，仅 complex 模式：有 _columns 或 _phases 时）
      if (i > 0 && (config._columns || config._phases)) {
        const sepY = g.topY - gm.rowGap / 2;
        elements.push(line(`ggsep_${i}`, 5, sepY, [[0, 0], [timeAreaRight - 5, 0]], {
          stroke: '#dee2e6', strokeWidth: 1, roughness: 0, opacity: 60,
        }));
      }
    });

    // ─── Layer 3: Today 标记线 → 移至 post-overlay（渲染在 bar 上方）───

    // ─── Layer 4: Legend（左上角竖排，与标题同高）───
    if (config._legend) {
      const itemH = 20;
      const legendStartY = 0; // 贴顶
      const legendX = 10;
      config._legend.forEach((item, i) => {
        const c = getColor(item.color || 'blue');
        const boxW = 16, boxH = 14;
        const ly = legendStartY + i * itemH;
        elements.push(rect(`gg_leg_${i}_box`, legendX, ly, boxW, boxH, {
          stroke: c.stroke, bg: c.fill || c.bg, strokeWidth: 1, roughness: 0,
        }));
        const tw = item.label.length * 8 + 4;
        elements.push(text(`gg_leg_${i}_t`, legendX + boxW + 4, ly - 1, tw, 14, item.label, {
          fontSize: 10, color: themeColor('label'),
        }));
      });
    }

    // ─── Layer 4.5: Float labels（group 模式，含横向碰撞检测）───
    if (config.groups) {
      const floatFs = 9;
      const floatLineH = floatFs + 6; // 行高（用于碰撞时向上交错）
      config.groups.forEach((group, gi) => {
        const groupNodes = result.nodes.filter(n => n._groupIdx === gi);
        if (groupNodes.length === 0) return;

        // 单 task group：左侧 group label 已经是任务名，不需要 float label
        const groupTasks = (group.tasks || []);
        if (groupTasks.length <= 1) return;

        // 按 subRow 分组
        const bySubRow = {};
        groupNodes.forEach(n => {
          const sr = n._subRow ?? 0;
          (bySubRow[sr] = bySubRow[sr] || []).push(n);
        });

        Object.entries(bySubRow).forEach(([sr, nodes]) => {
          const sortedNodes = [...nodes].sort((a, b) => a.x - b.x);
          // 收集需要 float label 的节点
          const floats = [];
          sortedNodes.forEach(n => {
            if (!n.label || !n.start) return;
            const fs = n.fontSize || 12;
            const availW = Math.max(n.w - 16, 0);
            // 跟 rect.js fitLabel 一致：缩到 minFs=7 仍溢出才需要 float
            if (estimateTextWidth(n.label, 7) > availW) {
              const labelW = estimateTextWidth(n.label, floatFs) + 8;
              floats.push({ n, labelW, x: n.x, y: n.y - floatFs - 5, label: n.label });
            }
          });

          // 横向碰撞检测：如果跟前一个 float 重叠，往上推一行
          for (let i = 1; i < floats.length; i++) {
            const prev = floats[i - 1];
            const cur = floats[i];
            if (cur.x < prev.x + prev.labelW + 4) {
              cur.y = prev.y - floatLineH; // 上推一行
            }
          }

          // 渲染
          floats.forEach(f => {
            elements.push(text(`ggfl_${gi}_${sr}_${f.n.id}`, f.x, f.y, f.labelW, floatFs + 4, f.label, {
              fontSize: floatFs, color: themeColor('labelSecondary'), textAlign: 'left',
            }));
          });
        });
      });
    }

    // ─── Layer 5: Date labels（per-subrow，窄 bar 感知 + shared-date aware）───
    if (config.groups) {
      const dateFontSize = 10;
      const MIN_BAR_W_FOR_DATES = 40; // bar 宽度低于此值：跳过 end date
      const MIN_BAR_W_FOR_ANY_DATE = 20; // bar 宽度低于此值：跳过所有日期

      config.groups.forEach((group, gi) => {
        const groupNodes = result.nodes.filter(n => n._groupIdx === gi);
        if (groupNodes.length === 0) return;

        const bySubRow = {};
        groupNodes.forEach(n => {
          const sr = n._subRow ?? 0;
          (bySubRow[sr] = bySubRow[sr] || []).push(n);
        });

        Object.entries(bySubRow).forEach(([sr, nodes]) => {
          const sortedNodes = [...nodes].sort((a, b) => a.x - b.x);
          const rowBottom = Math.max(...sortedNodes.map(n => n.y + n.h));

          // 检测 shared dates
          const sharedDates = new Set();
          for (let i = 0; i < sortedNodes.length - 1; i++) {
            if (sortedNodes[i].end === sortedNodes[i + 1].start) sharedDates.add(sortedNodes[i].end);
          }

          // 收集日期（窄 bar 跳过 end date）
          const datesToRender = [];
          sortedNodes.forEach(n => {
            if (!n.start) return;
            if (n.w < MIN_BAR_W_FOR_ANY_DATE) return; // 极窄：跳过所有日期
            datesToRender.push({ date: n.start, x: n.x, side: 'left' });
            if (n.end && n.end !== n.start && n.w >= MIN_BAR_W_FOR_DATES) {
              datesToRender.push({ date: n.end, x: n.x + n.w, side: 'right' });
            }
          });

          // 渲染：dedup + 碰撞检测
          const rendered = new Set();
          const renderedPositions = []; // [{x, w}] 用于检测日期标签之间的碰撞
          datesToRender.forEach(({ date, x, side }) => {
            if (rendered.has(date)) return;
            rendered.add(date);
            const d = new Date(date);
            const label = `${d.getMonth() + 1}/${d.getDate()}`;
            const isShared = sharedDates.has(date);
            const lx = isShared ? x - 14 : (side === 'left' ? x - 3 : x - 22);
            const labelW = estimateTextWidth(label, dateFontSize) + 4;

            // 碰撞检测：跟已渲染日期太近则跳过
            const tooClose = renderedPositions.some(rp => Math.abs(lx - rp.x) < rp.w + 2);
            if (tooClose) return;

            renderedPositions.push({ x: lx, w: labelW });
            elements.push(text(`ggd_${gi}_${sr}_${date.replace(/-/g, '')}`, lx, rowBottom + 4, 28, 14, label, {
              fontSize: dateFontSize, color: themeColor('muted'),
            }));
          });
        });
      });
    }
  }

  // Groups (background)
  result.groups.forEach(g => elements.push(...renderGroup(g)));

  // Nodes（milestone 注入 _todayX）
  if (result.meta) {
    const m = result.meta;
    if (config._today) {
      const todayTs = new Date(config._today).getTime();
      const todayX = (m.timeAreaLeft || 0) + (todayTs - (m.timeMin || 0)) * (m.pxPerMs || 0);
      result.nodes.forEach(n => { if (n.type === 'milestone') n._todayX = todayX; });
    }
  }
  result.nodes.forEach(n => elements.push(...renderNode(n)));

  // Edges
  // 构建 nodeMap 供 binding 查找
  const nodeMap = {};
  result.nodes.forEach(n => { nodeMap[n.id] = n; });
  result.edges.forEach(e => elements.push(...renderEdge(e, nodeMap)));

  // ── Post-node overlays (渲染在 nodes 之上) ──
  if (layoutType === 'time' && result.meta) {
    const m = result.meta;
    const isGroupMode = !!(m.ganttGroups && m.ganttGroups.length > 0);
    const timeAreaRight = result.totalW - m.padX;
    const timeAreaW = timeAreaRight - m.timeAreaLeft;
    const axisY = m.padY - 8;
    let bottomY;
    const rowToY2 = (r) => m.padY + (m.rowYMap ? (m.rowYMap[r] ?? r * (m.rowH + m.rowGap)) : r * (m.rowH + m.rowGap));
    if (isGroupMode) {
      bottomY = Math.max(...m.ganttGroups.map(g => g.bottomY)) + m.rowGap;
    } else {
      bottomY = rowToY2(m.maxRow) + m.rowH + m.rowGap;
    }

    // ─── Overlay 1: 列竖线（半透明，叠在 bar 上面）── flat 模式 only ───
    if (!isGroupMode && config._columns) {
      config._columns.forEach((col, i) => {
        const colTs = new Date(col.date).getTime();
        const x = m.timeAreaLeft + (colTs - m.timeMin) * m.pxPerMs;
        if (x >= m.timeAreaLeft - 10 && x <= timeAreaRight + 10) {
          elements.push(line(`tcov_${i}`, x, axisY, [[0, 0], [0, bottomY - axisY + 10]], {
            stroke: themeColor('grid'), strokeWidth: 1, roughness: 0, opacity: 30,
          }));
        }
      });
    }

    // ─── Overlay 2: Today 线 + 标签（渲染在 bar 上方，两种模式共用）───
    if (config._today) {
      const todayTs = new Date(config._today).getTime();
      const todayX = m.timeAreaLeft + (todayTs - m.timeMin) * m.pxPerMs;
      if (todayX >= m.timeAreaLeft && todayX <= timeAreaRight) {
        const tm = todayMarker('today_ov', todayX, axisY, bottomY);
        elements.push(...tm.elements);
      }
    }

    // ─── Overlay 3: bar 日期标签（bar 下方小字，碰撞检测）── flat 模式 only ───
    if (!isGroupMode) {
      const dateFontSize = 9;
      const labelW = 42; // 标签宽度估算，用于碰撞检测（加大避免紧贴）
      // milestone 占位：date label 不能和 milestone label 重叠
      const milestoneXByRow = {};
      result.nodes.forEach(n => {
        if (n.type === 'milestone') {
          const r = n.row ?? 0;
          (milestoneXByRow[r] = milestoneXByRow[r] || []).push(n.x + (n.w || 0) / 2);
        }
      });
      // ── 交界点日期标注 ──
      // 规则：日期标在 bar 的交界点（一个位置只出现一次）
      // 相邻 bar 间隔 ≤1 天的，只标一个日期
      const DAY_MS = 86400000;
      const byRow = {};
      result.nodes.forEach(n => {
        if (n.type === 'milestone') return;
        const row = n.row ?? n._groupIdx ?? 0;
        if (!byRow[row]) byRow[row] = [];
        byRow[row].push(n);
      });
      Object.entries(byRow).forEach(([row, bars]) => {
        // 收集所有日期节点（去重用 timestamp）
        const datePoints = []; // { ts, x, y }
        bars.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
        bars.forEach(n => {
          const barBottom = n.y + n.h;
          if (n.start) {
            datePoints.push({ ts: new Date(n.start).getTime(), x: n.x, y: barBottom + 10 });
          }
          if (n.end && n.end !== n.start) {
            datePoints.push({ ts: new Date(n.end).getTime(), x: n.x + n.w, y: barBottom + 10 });
          }
        });
        // 按时间排序
        datePoints.sort((a, b) => a.ts - b.ts);
        // 去重：间隔 ≤1 天的合并（保留后者的 x，因为它是交界点）
        const merged = [];
        datePoints.forEach(pt => {
          if (merged.length > 0 && pt.ts - merged[merged.length - 1].ts <= DAY_MS) {
            // 用两个点的中间 x 位置
            merged[merged.length - 1].x = (merged[merged.length - 1].x + pt.x) / 2;
            merged[merged.length - 1].ts = pt.ts; // 保留后者日期
          } else {
            merged.push({ ...pt });
          }
        });
        // 渲染，跳过与 milestone 冲突的
        const msXs = milestoneXByRow[Number(row)] || [];
        let lastX = -Infinity;
        merged.forEach((pt, i) => {
          if (pt.x - lastX < labelW) return;
          if (msXs.some(mx => Math.abs(pt.x - mx) < labelW + 10)) return;
          const d = new Date(pt.ts);
          const label = `${d.getMonth() + 1}/${d.getDate()}`;
          elements.push(text(`dl_${row}_${i}`, pt.x - 15, pt.y, 40, 12, label, {
            fontSize: dateFontSize, color: themeColor('label'), opacity: 70,
          }));
          lastX = pt.x;
        });
      });
    }
  }

  return wrapExcalidraw(elements);
}

// ═══════════════════════════════════════════════════
// F7: Approval Workflow — 多级审批 + 驳回循环
// 测试：fan-in(两个 diamond→revise), back-edge(revise→submit)
// ═══════════════════════════════════════════════════
const f7_config = {
  layout: { colGap: 75, rowGap: 50, padX: 65, padY: 40, startY: 60 },
  nodes: [
    { id: 'submit',  col: 1, row: 0, type: 'ellipse', label: '提交申请',   color: 'blue' },
    { id: 'mgr',     col: 1, row: 1, type: 'diamond', label: '经理?',     color: 'orange', fontSize: 10 },
    { id: 'dir',     col: 1, row: 2, type: 'diamond', label: '总监?',     color: 'orange', fontSize: 10 },
    { id: 'vp',      col: 1, row: 3, type: 'diamond', label: 'VP?',      color: 'purple', fontSize: 10 },
    { id: 'exec',    col: 1, row: 4, type: 'rect',    label: '执行',      color: 'green' },
    { id: 'done',    col: 1, row: 5, type: 'ellipse', label: '完成',      color: 'green' },
    { id: 'revise',  col: 0, row: 2, type: 'rect',    label: '修改重提',   color: 'red' },
    { id: 'reject',  col: 2, row: 3, type: 'rect',    label: '驳回通知',   color: 'red' },
  ],
  edges: [
    { from: 'submit', to: 'mgr' },
    { from: 'mgr', to: 'dir',    label: 'Yes', labelColor: 'green', fromPort: 'bottom' },
    { from: 'mgr', to: 'revise', label: 'No', labelColor: 'red',   fromPort: 'left' },
    { from: 'dir', to: 'vp',     label: 'Yes', labelColor: 'green', fromPort: 'bottom' },
    { from: 'dir', to: 'revise', label: 'No', labelColor: 'red',   fromPort: 'left' },
    { from: 'vp',  to: 'exec',   label: 'Yes', labelColor: 'green', fromPort: 'bottom' },
    { from: 'vp',  to: 'reject', label: 'No', labelColor: 'red',   fromPort: 'right' },
    { from: 'revise', to: 'submit', dashed: true, color: 'gray', backEdgeSide: 'left' },
    { from: 'exec', to: 'done' },
  ],
  groups: [
    { type: 'dashed', id: 'chain', cols: [1, 1], rows: [1, 3], label: '审批链', color: 'orange', opacity: 20 },
  ],
};

// ═══════════════════════════════════════════════════
// F8: Data Pipeline / ETL — 宽扇出 + 扇入 + 跨列路由
// 测试：1→4 fan-out, 4→2 fan-in, monitor 分支
// ═══════════════════════════════════════════════════
const f8_config = {
  layout: { colGap: 70, rowGap: 60, padX: 50, padY: 40, startY: 80 },
  nodes: [
    { id: 'src', col: 0, row: 2, type: 'cylinder', label: 'Source DB', color: 'blue' },
    // Extract layer
    { id: 'e1', col: 1, row: 0, type: 'rect', label: 'Extract Users',    color: 'teal', fontSize: 11 },
    { id: 'e2', col: 1, row: 1, type: 'rect', label: 'Extract Orders',   color: 'teal', fontSize: 11 },
    { id: 'e3', col: 1, row: 2, type: 'rect', label: 'Extract Products', color: 'teal', fontSize: 11 },
    { id: 'e4', col: 1, row: 3, type: 'rect', label: 'Extract Logs',     color: 'teal', fontSize: 11 },
    // Transform
    { id: 'clean', col: 2, row: 1, type: 'rect', label: 'Validate',  color: 'orange' },
    { id: 'trans', col: 2, row: 2, type: 'rect', label: 'Transform', color: 'orange' },
    // Load
    { id: 'dw', col: 3, row: 2, type: 'cylinder', label: 'Warehouse',     color: 'purple' },
    { id: 'es', col: 3, row: 3, type: 'cylinder', label: 'ElasticSearch', color: 'green' },
    // Monitor
    { id: 'mon', col: 2, row: 4, type: 'rect', label: 'Monitor', color: 'red', fontSize: 11 },
  ],
  edges: [
    // 1→4 fan-out: 按目标行位分散端口
    { from: 'src', to: 'e1' },
    { from: 'src', to: 'e2' },
    { from: 'src', to: 'e3' },
    { from: 'src', to: 'e4' },
    // 4→2 fan-in
    { from: 'e1', to: 'clean' },
    { from: 'e2', to: 'clean' },
    { from: 'e3', to: 'trans' },
    { from: 'e4', to: 'trans' },
    { from: 'clean', to: 'trans' },
    // 1→2 fan-out
    { from: 'trans', to: 'dw' },
    { from: 'trans', to: 'es' },
    { from: 'trans', to: 'mon', dashed: true, color: 'red' },
  ],
  groups: [
    { type: 'dashed', id: 'extract',   cols: [1, 1], rows: [0, 3], label: 'Extract',   color: 'teal',   opacity: 20 },
    { type: 'dashed', id: 'transform', cols: [2, 2], rows: [1, 2], label: 'Transform', color: 'orange', opacity: 20 },
  ],
};

// ═══════════════════════════════════════════════════
// F9: Event-Driven Architecture — 交叉订阅 + 三列分组
// 测试：cross-connections(对角边), 多 group 共存
// ═══════════════════════════════════════════════════
const f9_config = {
  layout: { colGap: 75, rowGap: 60, padX: 50, padY: 40, startY: 100 },
  nodes: [
    // 行序反转：Payment→Order→User，让 cross-publish 全部向下（平行、零交叉）
    // Producers
    { id: 'p3', col: 0, row: 0, type: 'rect', label: 'Payment Service', color: 'blue' },
    { id: 'p2', col: 0, row: 1, type: 'rect', label: 'Order Service',   color: 'blue' },
    { id: 'p1', col: 0, row: 2, type: 'rect', label: 'User Service',    color: 'blue' },
    // Topics（跟着 producer 行序走）
    { id: 't3', col: 1, row: 0, type: 'pill', label: 'payment.done',  color: 'red', fontSize: 10 },
    { id: 't2', col: 1, row: 1, type: 'pill', label: 'order.placed',  color: 'red', fontSize: 10 },
    { id: 't1', col: 1, row: 2, type: 'pill', label: 'user.created',  color: 'red', fontSize: 10 },
    // Consumers（跟着 topic 行序走）
    { id: 'c3', col: 2, row: 0, type: 'rect', label: 'Inventory Sync',  color: 'green' },
    { id: 'c2', col: 2, row: 1, type: 'rect', label: 'Analytics',       color: 'green' },
    { id: 'c1', col: 2, row: 2, type: 'rect', label: 'Email Service',   color: 'green' },
  ],
  edges: [
    // Direct publish (同行 →)
    { from: 'p1', to: 't1' },
    { from: 'p2', to: 't2' },
    { from: 'p3', to: 't3' },
    // Cross-publish (都向下 ↘，平行无交叉)
    { from: 'p2', to: 't1', dashed: true, color: 'orange' },
    { from: 'p3', to: 't2', dashed: true, color: 'orange' },
    // Direct consume (同行 →)
    { from: 't1', to: 'c1' },
    { from: 't2', to: 'c2' },
    { from: 't3', to: 'c3' },
    // Cross-consume (紫色虚线)
    { from: 't1', to: 'c2', dashed: true, color: 'purple' },
    { from: 't3', to: 'c1', dashed: true, color: 'purple' },
  ],
  groups: [
    { type: 'nodeGroup', id: 'producers', cols: [0, 0], rows: [0, 2], label: 'Producers',  color: 'blue' },
    { type: 'dashed',    id: 'topics',    cols: [1, 1], rows: [0, 2], label: 'Topics',     color: 'red',   opacity: 20 },
    { type: 'nodeGroup', id: 'consumers', cols: [2, 2], rows: [0, 2], label: 'Consumers',  color: 'green' },
  ],
};

// ═══════════════════════════════════════════════════
// F10: Release Pipeline — 横向流 + 垂直分支 + 回退
// 测试：长水平链, diamond 分支, back-edge(rollback→staging)
// ═══════════════════════════════════════════════════
const f10_config = {
  layout: { colGap: 50, rowGap: 70, padX: 50, padY: 40, startY: 60 },
  nodes: [
    { id: 'code',     col: 0, row: 0, type: 'rect',    label: 'Code',         color: 'blue' },
    { id: 'build',    col: 1, row: 0, type: 'rect',    label: 'Build',        color: 'orange' },
    { id: 'test',     col: 2, row: 0, type: 'rect',    label: 'Test',         color: 'teal' },
    { id: 'staging',  col: 3, row: 0, type: 'rect',    label: 'Staging',      color: 'purple' },
    { id: 'approve',  col: 4, row: 0, type: 'diamond', label: '?',            color: 'orange', w: 36, h: 36 },
    { id: 'canary',   col: 5, row: 0, type: 'rect',    label: 'Canary 5%',    color: 'yellow' },
    { id: 'full',     col: 6, row: 0, type: 'rect',    label: 'Full Rollout', color: 'green' },
    // Failure path
    { id: 'rollback', col: 4, row: 1, type: 'rect',    label: 'Rollback',     color: 'red' },
    { id: 'notify',   col: 4, row: 2, type: 'rect',    label: 'Notify Team',  color: 'red' },
    // Monitoring
    { id: 'monitor',  col: 6, row: 1, type: 'rect',    label: 'Monitor',      color: 'gray' },
  ],
  edges: [
    { from: 'code',    to: 'build' },
    { from: 'build',   to: 'test' },
    { from: 'test',    to: 'staging' },
    { from: 'staging', to: 'approve' },
    { from: 'approve', to: 'canary', fromPort: 'right' },
    { from: 'approve', to: 'rollback', fromPort: 'bottom' },
    { from: 'canary',  to: 'full' },
    { from: 'canary',  to: 'monitor', fromPort: 'bottom', toPort: 'left' },
    { from: 'full',    to: 'monitor' },
    { from: 'rollback', to: 'notify' },
    { from: 'rollback', to: 'staging', dashed: true, color: 'red', fromPort: 'left', toPort: 'bottom', backEdge: false },
  ],
};

// ═══════════════════════════════════════════════════
// G1: Card Grid / Kanban — 纯 place() 网格，无边
// 验证：layout engine 的 place() 能否驱动非 flow 场景
// ═══════════════════════════════════════════════════
const g1_config = {
  layout: { colGap: 14, rowGap: 12, padX: 30, padY: 40, startY: 60 },
  nodes: [
    // Column headers (quarters)
    { id: 'h_cat',  col: 0, row: 0, type: 'rect', label: '',       color: 'gray',   w: 90,  h: 32, fontSize: 11 },
    { id: 'h_q1',   col: 1, row: 0, type: 'rect', label: 'Q1',    color: 'blue',   w: 140, h: 32, fontSize: 13 },
    { id: 'h_q2',   col: 2, row: 0, type: 'rect', label: 'Q2',    color: 'teal',   w: 140, h: 32, fontSize: 13 },
    { id: 'h_q3',   col: 3, row: 0, type: 'rect', label: 'Q3',    color: 'orange', w: 140, h: 32, fontSize: 13 },
    { id: 'h_q4',   col: 4, row: 0, type: 'rect', label: 'Q4',    color: 'red',    w: 140, h: 32, fontSize: 13 },
    // Row headers (categories)
    { id: 'r_feat', col: 0, row: 1, type: 'rect', label: '核心功能', color: 'gray', w: 90, h: 32, fontSize: 10 },
    { id: 'r_infra',col: 0, row: 2, type: 'rect', label: '基础设施', color: 'gray', w: 90, h: 32, fontSize: 10 },
    { id: 'r_ux',   col: 0, row: 3, type: 'rect', label: '用户体验', color: 'gray', w: 90, h: 32, fontSize: 10 },
    { id: 'r_biz',  col: 0, row: 4, type: 'rect', label: '商业化',   color: 'gray', w: 90, h: 32, fontSize: 10 },
    // Feature items
    { id: 'f1',  col: 1, row: 1, type: 'rect', label: '用户认证 v2',  color: 'blue',   w: 140, fontSize: 10 },
    { id: 'f2',  col: 2, row: 1, type: 'rect', label: '实时协作',     color: 'teal',   w: 140, fontSize: 10 },
    { id: 'f3',  col: 3, row: 1, type: 'rect', label: 'AI 助手集成',  color: 'orange', w: 140, fontSize: 10 },
    { id: 'f4',  col: 4, row: 1, type: 'rect', label: '离线模式',     color: 'red',    w: 140, fontSize: 10 },
    { id: 'i1',  col: 1, row: 2, type: 'rect', label: 'CI/CD 重构',   color: 'blue',   w: 140, fontSize: 10 },
    { id: 'i2',  col: 2, row: 2, type: 'rect', label: 'K8s 迁移',    color: 'teal',   w: 140, fontSize: 10 },
    { id: 'i3',  col: 3, row: 2, type: 'rect', label: '监控告警 v2',  color: 'orange', w: 140, fontSize: 10 },
    { id: 'i4',  col: 4, row: 2, type: 'rect', label: '灾备方案',     color: 'red',    w: 140, fontSize: 10 },
    { id: 'u1',  col: 1, row: 3, type: 'rect', label: '暗色主题',     color: 'blue',   w: 140, fontSize: 10 },
    { id: 'u2',  col: 2, row: 3, type: 'rect', label: '移动端适配',   color: 'teal',   w: 140, fontSize: 10 },
    { id: 'u3',  col: 3, row: 3, type: 'rect', label: '无障碍改造',   color: 'orange', w: 140, fontSize: 10 },
    { id: 'b1',  col: 1, row: 4, type: 'rect', label: '订阅计费',     color: 'blue',   w: 140, fontSize: 10 },
    { id: 'b2',  col: 3, row: 4, type: 'rect', label: '企业版',       color: 'orange', w: 140, fontSize: 10 },
    { id: 'b3',  col: 4, row: 4, type: 'rect', label: '市场推广',     color: 'red',    w: 140, fontSize: 10 },
  ],
  edges: [],
  groups: [
    { type: 'dashed', id: 'gq1', cols: [1, 1], rows: [1, 4], label: '', color: 'blue',   opacity: 10 },
    { type: 'dashed', id: 'gq2', cols: [2, 2], rows: [1, 4], label: '', color: 'teal',   opacity: 10 },
    { type: 'dashed', id: 'gq3', cols: [3, 3], rows: [1, 4], label: '', color: 'orange', opacity: 10 },
    { type: 'dashed', id: 'gq4', cols: [4, 4], rows: [1, 4], label: '', color: 'red',    opacity: 10 },
  ],
};

// ═══════════════════════════════════════════════════
// G2: Tech Comparison Matrix — place() 网格 + 无边
// 验证：layout engine 能否替代 matrix generator 的定位
// ═══════════════════════════════════════════════════
const g2_config = {
  layout: { colGap: 10, rowGap: 10, padX: 30, padY: 40, startY: 60 },
  nodes: [
    // Column headers (row 0)
    { id: 'hdr_blank', col: 0, row: 0, type: 'rect', label: '',           color: 'gray',   w: 100, h: 30, fontSize: 10 },
    { id: 'hdr_react', col: 1, row: 0, type: 'rect', label: 'React',     color: 'blue',   w: 100, h: 30, fontSize: 12 },
    { id: 'hdr_vue',   col: 2, row: 0, type: 'rect', label: 'Vue',       color: 'green',  w: 100, h: 30, fontSize: 12 },
    { id: 'hdr_svelte',col: 3, row: 0, type: 'rect', label: 'Svelte',    color: 'orange', w: 100, h: 30, fontSize: 12 },
    // Row headers + cells
    { id: 'r1_h', col: 0, row: 1, type: 'rect', label: '学习曲线', color: 'gray',   w: 100, h: 30, fontSize: 10 },
    { id: 'r1_1', col: 1, row: 1, type: 'rect', label: '中等',    color: 'yellow', w: 100, h: 30, fontSize: 10 },
    { id: 'r1_2', col: 2, row: 1, type: 'rect', label: '简单',    color: 'green',  w: 100, h: 30, fontSize: 10 },
    { id: 'r1_3', col: 3, row: 1, type: 'rect', label: '简单',    color: 'green',  w: 100, h: 30, fontSize: 10 },
    { id: 'r2_h', col: 0, row: 2, type: 'rect', label: '生态',    color: 'gray',   w: 100, h: 30, fontSize: 10 },
    { id: 'r2_1', col: 1, row: 2, type: 'rect', label: '丰富',    color: 'green',  w: 100, h: 30, fontSize: 10 },
    { id: 'r2_2', col: 2, row: 2, type: 'rect', label: '中等',    color: 'yellow', w: 100, h: 30, fontSize: 10 },
    { id: 'r2_3', col: 3, row: 2, type: 'rect', label: '有限',    color: 'red',    w: 100, h: 30, fontSize: 10 },
    { id: 'r3_h', col: 0, row: 3, type: 'rect', label: '包体积',  color: 'gray',   w: 100, h: 30, fontSize: 10 },
    { id: 'r3_1', col: 1, row: 3, type: 'rect', label: '42KB',    color: 'yellow', w: 100, h: 30, fontSize: 10 },
    { id: 'r3_2', col: 2, row: 3, type: 'rect', label: '33KB',    color: 'green',  w: 100, h: 30, fontSize: 10 },
    { id: 'r3_3', col: 3, row: 3, type: 'rect', label: '1.6KB',   color: 'green',  w: 100, h: 30, fontSize: 10 },
    { id: 'r4_h', col: 0, row: 4, type: 'rect', label: '类型支持', color: 'gray',   w: 100, h: 30, fontSize: 10 },
    { id: 'r4_1', col: 1, row: 4, type: 'rect', label: 'TS 原生', color: 'green',  w: 100, h: 30, fontSize: 10 },
    { id: 'r4_2', col: 2, row: 4, type: 'rect', label: 'TS 支持', color: 'green',  w: 100, h: 30, fontSize: 10 },
    { id: 'r4_3', col: 3, row: 4, type: 'rect', label: 'TS 支持', color: 'green',  w: 100, h: 30, fontSize: 10 },
  ],
  edges: [], // 矩阵无连线
  groups: [],
};

// ═══════════════════════════════════════════════════
// G3: Layered Architecture — place() + route() 替代 layered generator
// 验证：layout engine 能否生成架构分层图
// ═══════════════════════════════════════════════════
const g3_config = {
  layout: { colGap: 40, rowGap: 50, padX: 50, padY: 40, startY: 60 },
  nodes: [
    // Presentation layer
    { id: 'ui_web',    col: 0, row: 0, type: 'rect', label: 'Web UI',       color: 'blue' },
    { id: 'ui_mobile', col: 1, row: 0, type: 'rect', label: 'Mobile App',   color: 'blue' },
    { id: 'ui_admin',  col: 2, row: 0, type: 'rect', label: 'Admin Panel',  color: 'blue' },
    // API layer
    { id: 'api_gql',   col: 0, row: 1, type: 'rect', label: 'GraphQL',     color: 'teal' },
    { id: 'api_rest',  col: 1, row: 1, type: 'rect', label: 'REST API',    color: 'teal' },
    { id: 'api_ws',    col: 2, row: 1, type: 'rect', label: 'WebSocket',   color: 'teal' },
    // Service layer
    { id: 'svc_auth',  col: 0, row: 2, type: 'rect', label: 'Auth',        color: 'orange' },
    { id: 'svc_biz',   col: 1, row: 2, type: 'rect', label: 'Business',    color: 'orange' },
    { id: 'svc_notif', col: 2, row: 2, type: 'rect', label: 'Notification', color: 'orange' },
    // Data layer
    { id: 'db_pg',     col: 0, row: 3, type: 'cylinder', label: 'PostgreSQL', color: 'purple' },
    { id: 'db_redis',  col: 1, row: 3, type: 'cylinder', label: 'Redis',      color: 'red' },
    { id: 'db_s3',     col: 2, row: 3, type: 'cylinder', label: 'S3',         color: 'green' },
  ],
  edges: [
    // UI → API
    { from: 'ui_web',    to: 'api_gql' },
    { from: 'ui_web',    to: 'api_rest' },
    { from: 'ui_mobile', to: 'api_rest' },
    { from: 'ui_admin',  to: 'api_rest' },
    { from: 'ui_admin',  to: 'api_ws' },
    // API → Service
    { from: 'api_gql',  to: 'svc_auth', dashed: true },
    { from: 'api_gql',  to: 'svc_biz',  dashed: true },
    { from: 'api_rest', to: 'svc_auth', dashed: true },
    { from: 'api_rest', to: 'svc_biz',  dashed: true },
    { from: 'api_ws',   to: 'svc_notif', dashed: true },
    // Service → Data
    { from: 'svc_auth',  to: 'db_pg',    dashed: true, color: 'gray' },
    { from: 'svc_auth',  to: 'db_redis', dashed: true, color: 'gray' },
    { from: 'svc_biz',   to: 'db_pg',    dashed: true, color: 'gray' },
    { from: 'svc_biz',   to: 'db_s3',    dashed: true, color: 'gray' },
    { from: 'svc_notif', to: 'db_redis', dashed: true, color: 'gray' },
  ],
  groups: [
    { type: 'nodeGroup', id: 'presentation', cols: [0, 2], rows: [0, 0], label: 'Presentation',  color: 'blue' },
    { type: 'nodeGroup', id: 'api',          cols: [0, 2], rows: [1, 1], label: 'API Gateway',    color: 'teal' },
    { type: 'nodeGroup', id: 'service',      cols: [0, 2], rows: [2, 2], label: 'Service',        color: 'orange' },
    { type: 'nodeGroup', id: 'data',         cols: [0, 2], rows: [3, 3], label: 'Data',           color: 'purple' },
  ],
};

// ═══════════════════════════════════════════════════
// Routing Specs（ASCII-first 自校对标准）
// ═══════════════════════════════════════════════════

const f7_spec = {
  'submit→mgr':    { type: 'straight' },
  'mgr→dir':       { fromSide: 'bottom', toSide: 'top', type: 'straight' },
  'mgr→revise':    { fromSide: 'left',  maxTurns: 1 },
  'dir→vp':        { fromSide: 'bottom', toSide: 'top', type: 'straight' },
  'dir→revise':    { fromSide: 'left',  maxTurns: 2, noCrossGroup: 'chain' },
  'vp→exec':       { fromSide: 'bottom', toSide: 'top', type: 'straight' },
  'vp→reject':     { fromSide: 'right', maxTurns: 1 },
  'exec→done':     { type: 'straight' },
};

const f8_spec = {
  'src→e1':        { fromSide: 'right', maxTurns: 3 },
  'src→e2':        { fromSide: 'right', maxTurns: 3 },
  'src→e3':        { fromSide: 'right', maxTurns: 1 },
  'src→e4':        { fromSide: 'right', maxTurns: 3 },
  'e1→clean':      { maxTurns: 1 },
  'e2→clean':      { maxTurns: 1 },
  'e3→trans':      { maxTurns: 1 },
  'e4→trans':      { maxTurns: 1 },
  'trans→dw':      { maxTurns: 2 },
  'trans→es':      { maxTurns: 3 },
  'trans→mon':     { fromSide: 'bottom', maxTurns: 1 },
};

const f5_spec = {
  'web→gw':        { fromSide: 'bottom', toSide: 'top' },
  'mobile→gw':     { fromSide: 'bottom', toSide: 'top' },
  'admin→gw':      { fromSide: 'bottom', toSide: 'top' },
  'gw→svc_user':   { fromSide: 'bottom', toSide: 'top' },
  'gw→svc_order':  { fromSide: 'bottom', toSide: 'top' },
  'gw→svc_pay':    { fromSide: 'bottom', toSide: 'top' },
  'gw→svc_inv':    { fromSide: 'bottom', toSide: 'top' },
  'svc_user→db_user':   { type: 'straight' },
  'svc_order→db_order': { type: 'straight' },
  'svc_pay→db_pay':     { type: 'straight' },
  'svc_inv→db_inv':     { type: 'straight' },
};

// ═══════════════════════════════════════════════════
// T1: Simple Project Timeline — timePlace 基本功能
// 简单时间线：4 行 + 行标签 + today 标记，不用 _ganttGroups/_phases/_columns
// ═══════════════════════════════════════════════════
const t1_config = {
  layout: {
    type: 'time',
    pxPerDay: 16,
    rowHeight: 40,       // bar 高度（对标原 generator barHeight=38）
    rowGap: 42,          // 行间距（总行距 82 = 参考值，bar 占 49%）
    padX: 60,
    padY: 70,
    startY: 60,
    labelWidth: 120,
  },
  nodes: [
    { id: 'design',   start: '2026-03-01', end: '2026-03-15', row: 0, label: 'Design',   color: 'purple', fontSize: 13 },
    { id: 'frontend', start: '2026-03-10', end: '2026-04-05', row: 1, label: 'Frontend',  color: 'blue', fontSize: 13 },
    { id: 'backend',  start: '2026-03-12', end: '2026-04-10', row: 2, label: 'Backend',   color: 'teal', fontSize: 13 },
    { id: 'testing',  start: '2026-04-01', end: '2026-04-15', row: 3, label: 'Testing',   color: 'orange', fontSize: 13 },
    { id: 'deploy',   start: '2026-04-14', end: '2026-04-18', row: 3, label: 'Deploy',    color: 'green', fontSize: 13 },
    { id: 'ms_review', start: '2026-03-15', row: 0, type: 'milestone', label: 'Review', color: 'red', fontSize: 10 },
  ],
  edges: [],
  groups: [],
  _rowLabels: ['Design', 'Frontend', 'Backend', 'QA & Deploy'],
  _today: '2026-03-18',
  _legend: [
    { label: 'Design', color: 'purple' },
    { label: 'Dev', color: 'blue' },
    { label: 'QA', color: 'orange' },
    { label: 'Deploy', color: 'green' },
  ],
};

// ═══════════════════════════════════════════════════
// T2: Sprint Planning — timePlace + 里程碑
// 简单 sprint 视图：4 行 + 行标签 + milestones，不用 complex 装饰
// ═══════════════════════════════════════════════════
const t2_config = {
  layout: {
    type: 'time',
    pxPerDay: 22,
    rowHeight: 40,
    rowGap: 42,
    padX: 60,
    padY: 70,
    startY: 60,
    labelWidth: 120,
  },
  nodes: [
    // Sprint 1
    { id: 's1_plan',   start: '2026-03-01', end: '2026-03-03', row: 0, label: 'Plan',   color: 'blue', fontSize: 12 },
    { id: 's1_dev',    start: '2026-03-03', end: '2026-03-12', row: 0, label: 'Dev',    color: 'teal', fontSize: 12 },
    { id: 's1_review', start: '2026-03-12', end: '2026-03-14', row: 0, label: 'Review', color: 'orange', fontSize: 12 },
    // Sprint 2
    { id: 's2_plan',   start: '2026-03-14', end: '2026-03-16', row: 1, label: 'Plan',   color: 'blue', fontSize: 12 },
    { id: 's2_dev',    start: '2026-03-16', end: '2026-03-25', row: 1, label: 'Dev',    color: 'teal', fontSize: 12 },
    { id: 's2_review', start: '2026-03-25', end: '2026-03-27', row: 1, label: 'Review', color: 'orange', fontSize: 12 },
    // QA
    { id: 'qa1', start: '2026-03-10', end: '2026-03-16', row: 2, label: 'QA S1', color: 'green', fontSize: 12 },
    { id: 'qa2', start: '2026-03-23', end: '2026-03-29', row: 2, label: 'QA S2', color: 'green', fontSize: 12 },
    // Milestones
    { id: 'ms_alpha', start: '2026-03-14', row: 3, type: 'milestone', label: 'Alpha', color: 'red',    fontSize: 10 },
    { id: 'ms_beta',  start: '2026-03-27', row: 3, type: 'milestone', label: 'Beta',  color: 'purple', fontSize: 10 },
  ],
  edges: [],
  groups: [],
  _rowLabels: ['Sprint 1', 'Sprint 2', 'QA', 'Milestones'],
  _today: '2026-03-18',
};

// ═══════════════════════════════════════════════════
// B1: Simple Bar Chart — barPlace 基本功能
// 5 个柱子，不同高度
// ═══════════════════════════════════════════════════
const b1_config = {
  layout: {
    type: 'bar',
    chartHeight: 250,
    padX: 100,
    padY: 100,
    startY: 60,
    barGap: 20,
  },
  nodes: [
    { id: 'bar_react',  value: 420, label: 'React',    color: 'blue' },
    { id: 'bar_vue',    value: 310, label: 'Vue',      color: 'green' },
    { id: 'bar_angular', value: 180, label: 'Angular', color: 'red' },
    { id: 'bar_svelte', value: 150, label: 'Svelte',   color: 'orange' },
    { id: 'bar_solid',  value: 80,  label: 'Solid',    color: 'purple' },
  ],
  edges: [],
  groups: [],
};

// ═══════════════════════════════════════════════════
// B2: Grouped Bar Chart — barPlace 边界情况
// 值差异极大（1 vs 1000），测试缩放
// ═══════════════════════════════════════════════════
const b2_config = {
  layout: {
    type: 'bar',
    chartHeight: 300,
    padX: 100,
    padY: 100,
    startY: 60,
    barGap: 15,
    yMax: 1000,
  },
  nodes: [
    { id: 'b_q1', value: 850, label: 'Q1', color: 'blue' },
    { id: 'b_q2', value: 620, label: 'Q2', color: 'teal' },
    { id: 'b_q3', value: 1000, label: 'Q3', color: 'green' },
    { id: 'b_q4', value: 45,  label: 'Q4', color: 'red' },
    { id: 'b_q5', value: 300, label: 'Q5', color: 'orange' },
    { id: 'b_q6', value: 780, label: 'Q6', color: 'purple' },
    { id: 'b_q7', value: 550, label: 'Q7', color: 'yellow' },
    { id: 'b_q8', value: 920, label: 'Q8', color: 'teal' },
  ],
  edges: [],
  groups: [],
};

// ═══════════════════════════════════════════════════
// TR1: Simple Mindmap — treePlace 基本功能
// 根节点 + 2 层子节点
// ═══════════════════════════════════════════════════
const tr1_config = {
  layout: {
    type: 'tree',
    levelGap: 140,
    siblingGap: 12,
    padX: 60,
    padY: 60,
    startY: 50,
    nodeH: 36,
    rootExtraH: 10,
  },
  nodes: [
    { id: 'root',  label: 'Web Development', color: 'blue', fontSize: 16 },
    { id: 'fe',    label: 'Frontend',    parent: 'root', color: 'teal' },
    { id: 'be',    label: 'Backend',     parent: 'root', color: 'orange' },
    { id: 'devops',label: 'DevOps',      parent: 'root', color: 'purple' },
    // Frontend children
    { id: 'react', label: 'React',       parent: 'fe',   color: 'teal' },
    { id: 'vue',   label: 'Vue',         parent: 'fe',   color: 'teal' },
    { id: 'css',   label: 'CSS',         parent: 'fe',   color: 'teal' },
    // Backend children
    { id: 'node',  label: 'Node.js',     parent: 'be',   color: 'orange' },
    { id: 'py',    label: 'Python',      parent: 'be',   color: 'orange' },
    // DevOps children
    { id: 'docker',label: 'Docker',      parent: 'devops', color: 'purple' },
    { id: 'k8s',   label: 'Kubernetes',  parent: 'devops', color: 'purple' },
    { id: 'ci',    label: 'CI/CD',       parent: 'devops', color: 'purple' },
  ],
  edges: [
    { from: 'root', to: 'fe' },
    { from: 'root', to: 'be' },
    { from: 'root', to: 'devops' },
    { from: 'fe',   to: 'react' },
    { from: 'fe',   to: 'vue' },
    { from: 'fe',   to: 'css' },
    { from: 'be',   to: 'node' },
    { from: 'be',   to: 'py' },
    { from: 'devops', to: 'docker' },
    { from: 'devops', to: 'k8s' },
    { from: 'devops', to: 'ci' },
  ],
  groups: [],
};

// ═══════════════════════════════════════════════════
// TR2: Deep Tree — treePlace 复杂场景
// 不平衡树：一侧深、一侧浅
// ═══════════════════════════════════════════════════
const tr2_config = {
  layout: {
    type: 'tree',
    levelGap: 120,
    siblingGap: 10,
    padX: 60,
    padY: 60,
    startY: 50,
    nodeH: 34,
  },
  nodes: [
    { id: 'arch',   label: 'System Architecture', color: 'blue', fontSize: 14 },
    // Presentation
    { id: 'pres',   label: 'Presentation',   parent: 'arch', color: 'teal' },
    { id: 'web',    label: 'Web UI',          parent: 'pres', color: 'teal' },
    { id: 'mobile', label: 'Mobile App',      parent: 'pres', color: 'teal' },
    // Business Logic (deeper)
    { id: 'biz',    label: 'Business Logic',  parent: 'arch', color: 'orange' },
    { id: 'auth',   label: 'Auth Service',    parent: 'biz',  color: 'orange' },
    { id: 'order',  label: 'Order Service',   parent: 'biz',  color: 'orange' },
    { id: 'pay',    label: 'Payment',         parent: 'biz',  color: 'orange' },
    { id: 'stripe', label: 'Stripe',          parent: 'pay',  color: 'red' },
    { id: 'paypal', label: 'PayPal',          parent: 'pay',  color: 'red' },
    // Data
    { id: 'data',   label: 'Data Layer',      parent: 'arch', color: 'purple' },
    { id: 'pg',     label: 'PostgreSQL',      parent: 'data', color: 'purple' },
    { id: 'redis',  label: 'Redis',           parent: 'data', color: 'purple' },
    { id: 'es',     label: 'ElasticSearch',   parent: 'data', color: 'purple' },
  ],
  edges: [
    { from: 'arch', to: 'pres' },
    { from: 'arch', to: 'biz' },
    { from: 'arch', to: 'data' },
    { from: 'pres', to: 'web' },
    { from: 'pres', to: 'mobile' },
    { from: 'biz',  to: 'auth' },
    { from: 'biz',  to: 'order' },
    { from: 'biz',  to: 'pay' },
    { from: 'pay',  to: 'stripe' },
    { from: 'pay',  to: 'paypal' },
    { from: 'data', to: 'pg' },
    { from: 'data', to: 'redis' },
    { from: 'data', to: 'es' },
  ],
  groups: [],
};

// ═══════════════════════════════════════════════════
// GANTT1: Product Launch Plan — 用 layout engine 重建 complex gantt
// 5 groups, tasks + subtasks, phases, columns, legend
// 对标 generators/gantt.js 的 complex-example 配置
// ═══════════════════════════════════════════════════
const gantt1_config = {
  layout: {
    type: 'time',
    pxPerDay: 11,        // 对标 replica: (2100-235)/162≈11.5px/day
    rowHeight: 48,       // 对标 replica MAIN_H=48
    rowGap: 34,          // rowH+rowGap=82，对标 replica MAIN_ROW=82
    subRowGap: 18,       // 对标 replica SUB_ROW=46 (28+18)，子任务行更紧凑
    groupGap: 20,        // 对标 replica SEP_GAP=20，组间额外间距
    groupGapRows: [4, 10, 11, 12], // 组边界行（自动从 _ganttGroups 推导亦可）
    padX: 60,
    padY: 170,           // 留空给 phase bars(52+18) + column area(64+20) + axis
    startY: 170,
    labelWidth: 220,     // 对标 replica LABEL_W=220
    barPad: 6,           // 对标 replica BAR_PAD=6，bar 不触碰虚线
  },
  nodes: [
    // ── CoreModule tasks (rows 0-1) ──
    { id: 'c_ui',    start: '2025-11-01', end: '2025-11-30', row: 0, label: '产品UI设计定稿', color: 'purple', fontSize: 14 },
    { id: 'c_qa',    start: '2026-01-04', end: '2026-01-31', row: 0, label: 'QA测试', color: 'orange', fontSize: 14 },
    { id: 'c_dev',   start: '2025-11-29', end: '2026-01-09', row: 1, label: '技术开发', color: 'blue', fontSize: 14 },
    { id: 'c_uiv',   start: '2026-01-31', end: '2026-02-15', row: 1, label: 'UI 设计验收', color: 'gray', fontSize: 14 },
    // ── CoreModule subtasks (rows 2-3) ──
    { id: 'cs_fe',   start: '2025-11-29', end: '2026-01-09', row: 2, label: '前端: 支付', color: 'blue', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'cs_be',   start: '2025-12-12', end: '2025-12-31', row: 3, label: '后端: 账户', color: 'orange', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'cs_pay',  start: '2026-01-02', end: '2026-01-30', row: 3, label: '支付', color: 'orange', h: 28, fontSize: 10, _isSubtask: true },
    // ── BizModule tasks (rows 4-5) ──
    { id: 'b_ui',    start: '2025-11-01', end: '2025-11-30', row: 4, label: '产品UI设计定稿', color: 'purple', fontSize: 14 },
    { id: 'b_qa',    start: '2026-02-06', end: '2026-02-27', row: 4, label: 'QA测试', color: 'orange', fontSize: 14 },
    { id: 'b_dev',   start: '2025-12-01', end: '2026-02-03', row: 5, label: '技术开发', color: 'blue', fontSize: 14 },
    // ── BizModule subtasks (rows 6-9) ──
    { id: 'bs_other', start: '2025-12-01', end: '2025-12-31', row: 6, label: '其他产品功能', color: 'blue', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'bs_otest', start: '2026-01-04', end: '2026-01-31', row: 6, label: '其他功能测试', color: 'orange', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'bs_asd',  start: '2025-12-20', end: '2026-01-08', row: 7, label: '资产设计', color: 'yellow', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'bs_adev', start: '2026-01-08', end: '2026-01-31', row: 7, label: '资产开发', color: 'blue', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'bs_atest',start: '2026-02-02', end: '2026-02-12', row: 7, label: '资产测试', color: 'orange', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'bs_fsd',  start: '2025-12-25', end: '2026-01-08', row: 8, label: '金融设计', color: 'yellow', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'bs_fdev', start: '2026-02-02', end: '2026-02-09', row: 8, label: '金融开发', color: 'blue', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'bs_ftest',start: '2026-02-06', end: '2026-02-27', row: 9, label: '金融测试', color: 'orange', h: 28, fontSize: 10, _isSubtask: true },
    // ── KLine (row 10) ──
    { id: 'k_dev',   start: '2025-11-24', end: '2025-12-29', row: 10, label: '前端K线组件', color: 'blue', fontSize: 14 },
    { id: 'k_test',  start: '2026-01-04', end: '2026-01-30', row: 10, label: '组件测试', color: 'orange', fontSize: 14 },
    // ── API (row 11) ──
    { id: 'api',     start: '2025-11-01', end: '2026-02-28', row: 11, label: '后端慢接口治理', color: 'red', fontSize: 14 },
    // ── UAT (row 12) ──
    { id: 'uat',     start: '2026-03-06', end: '2026-03-09', row: 12, label: 'UAT', color: 'green', fontSize: 14 },
    { id: 'uat_exp', start: '2026-03-10', end: '2026-03-30', row: 12, label: '销售与客服体验', color: 'green', fontSize: 14 },
    // ── Milestones ──
    { id: 'ms_design', start: '2025-11-30', row: 1, type: 'milestone', label: '设计确认', color: 'gray', fontSize: 10 },
    { id: 'ms_dev',    start: '2026-02-03', row: 5, type: 'milestone', label: '开发完成', color: 'blue', fontSize: 10 },
    { id: 'ms_qa',     start: '2026-02-28', row: 4, type: 'milestone', label: 'QA通过',  color: 'orange', fontSize: 10 },
    { id: 'ms_launch', start: '2026-03-30', row: 12, type: 'milestone', label: '上线',    color: 'green', fontSize: 10 },
  ],
  edges: [],
  groups: [],
  // ── 装饰层 metadata ──
  _phases: [
    { start: '2025-11-01', end: '2026-01-01', label: '技术开发', color: 'blue' },
    { start: '2026-01-01', end: '2026-03-01', label: 'QA测试', color: 'orange' },
    { start: '2026-03-01', end: '2026-04-01', label: '内部体验', color: 'green' },
  ],
  _columns: [
    { date: '2025-11-01', label: '202511', desc: '产品设计、方案搭建' },
    { date: '2025-12-01', label: '202512', desc: '功能开发实现' },
    { date: '2026-01-01', label: '202601', desc: '全场景测试覆盖' },
    { date: '2026-02-01', label: '202602', desc: '全场景测试覆盖' },
    { date: '2026-03-01', label: '202603', desc: 'UAT测试验证' },
    { date: '2026-04-01', label: '202604' },
  ],
  _ganttGroups: [
    { name: 'CoreModule', rows: [0, 3], mainRows: [0, 1], label: '开发 (11.29-1.09)\n测试 (1.06-1.31)', label2: '模块排期最长路径' },
    { name: 'BizModule', rows: [4, 9], mainRows: [4, 5], label: '开发 (11.29-2.09)\n测试 (1.04-2.27)\nUAT (2.28-3.13)', label2: '模块排期最长路径' },
    { name: 'KLine', rows: [10, 10], bg: false, label: 'K线开发 (11.24-12.29)\nK线测试 (1.04-1.30)' },
    { name: 'API', rows: [11, 11], bg: false, label: '慢接口治理持续进行' },
    { name: 'UAT', rows: [12, 12], bg: false, label: 'UAT & 上线' },
  ],
  _today: '2026-01-15',
  _legend: [
    { label: '开发', color: 'blue' },
    { label: '测试', color: 'orange' },
    { label: '设计', color: 'purple' },
    { label: 'UAT', color: 'green' },
    { label: '慢接口', color: 'red' },
  ],
};

// ═══════════════════════════════════════════════════
// FR1: Team Profile — freePlace 基本功能
// 3 个 section，每 section 3-5 节点，测试分区堆叠
// ═══════════════════════════════════════════════════
const fr1_config = {
  layout: {
    type: 'free',
    padX: 60,
    padY: 60,
    startY: 50,
    sectionGap: 50,
    sectionHeaderH: 40,
    nodeGapX: 16,
    nodeGapY: 12,
    maxWidth: 900,
  },
  nodes: [
    // Section: Languages & Frameworks
    { id: 'sk1', section: 'Languages & Frameworks',  order: 1,  type: 'pill', label: 'TypeScript',   color: 'blue' },
    { id: 'sk2', section: 'Languages & Frameworks',  order: 2,  type: 'pill', label: 'JavaScript',   color: 'blue' },
    { id: 'sk3', section: 'Languages & Frameworks',  order: 3,  type: 'pill', label: 'Python',       color: 'teal' },
    { id: 'sk4', section: 'Languages & Frameworks',  order: 4,  type: 'pill', label: 'Rust',         color: 'orange' },
    { id: 'sk5', section: 'Languages & Frameworks',  order: 5,  type: 'pill', label: 'React',        color: 'blue' },
    { id: 'sk6', section: 'Languages & Frameworks',  order: 6,  type: 'pill', label: 'Next.js',      color: 'purple' },
    { id: 'sk7', section: 'Languages & Frameworks',  order: 7,  type: 'pill', label: 'Node.js',      color: 'teal' },
    { id: 'sk8', section: 'Languages & Frameworks',  order: 8,  type: 'pill', label: 'FastAPI',      color: 'teal' },
    // Section: DevOps & Tools
    { id: 'dv1', section: 'DevOps & Tools',          order: 1,  type: 'pill', label: 'Docker',       color: 'blue' },
    { id: 'dv2', section: 'DevOps & Tools',          order: 2,  type: 'pill', label: 'Kubernetes',   color: 'blue' },
    { id: 'dv3', section: 'DevOps & Tools',          order: 3,  type: 'pill', label: 'Terraform',    color: 'purple' },
    { id: 'dv4', section: 'DevOps & Tools',          order: 4,  type: 'pill', label: 'GitHub Actions',color: 'gray' },
    { id: 'dv5', section: 'DevOps & Tools',          order: 5,  type: 'pill', label: 'PostgreSQL',   color: 'teal' },
    { id: 'dv6', section: 'DevOps & Tools',          order: 6,  type: 'pill', label: 'Redis',        color: 'red' },
    { id: 'dv7', section: 'DevOps & Tools',          order: 7,  type: 'pill', label: 'Grafana',      color: 'orange' },
    // Section: Experience
    { id: 'ex1', section: 'Experience',               order: 1,  type: 'rect', label: 'Tech Lead @ FinTech (2023-now)',      color: 'orange', w: 260 },
    { id: 'ex2', section: 'Experience',               order: 2,  type: 'rect', label: 'Senior FE @ E-Commerce (2021-2023)',  color: 'orange', w: 280 },
    { id: 'ex3', section: 'Experience',               order: 3,  type: 'rect', label: 'Full Stack @ Agency (2019-2021)',     color: 'orange', w: 260 },
    { id: 'ex4', section: 'Experience',               order: 4,  type: 'rect', label: 'Junior Dev @ Startup (2017-2019)',    color: 'orange', w: 260 },
    // Section: Key Projects
    { id: 'pj1', section: 'Key Projects',            order: 1,  type: 'rect', label: 'Wallet SDK (React Native)',    color: 'green', w: 220 },
    { id: 'pj2', section: 'Key Projects',            order: 2,  type: 'rect', label: 'Design System (50+ 组件)',    color: 'green', w: 220 },
    { id: 'pj3', section: 'Key Projects',            order: 3,  type: 'rect', label: 'Real-time Dashboard',          color: 'green', w: 200 },
    { id: 'pj4', section: 'Key Projects',            order: 4,  type: 'rect', label: 'CLI Scaffolding Tool',         color: 'green', w: 200 },
    { id: 'pj5', section: 'Key Projects',            order: 5,  type: 'rect', label: 'E-Commerce Platform',          color: 'green', w: 200 },
    // Section: Certifications & Education
    { id: 'ce1', section: 'Education & Certs',       order: 1,  type: 'rect', label: 'CS @ Tsinghua (2017)',          color: 'blue',  w: 200 },
    { id: 'ce2', section: 'Education & Certs',       order: 2,  type: 'pill', label: 'AWS Solutions Architect',       color: 'purple' },
    { id: 'ce3', section: 'Education & Certs',       order: 3,  type: 'pill', label: 'CKA (Kubernetes)',              color: 'blue' },
    { id: 'ce4', section: 'Education & Certs',       order: 4,  type: 'pill', label: 'PMP',                           color: 'gray' },
  ],
  edges: [],
  groups: [],
};

// ═══════════════════════════════════════════════════
// FR2: Product Overview — freePlace 复杂场景
// 5 sections，自动换行，节点宽度差异大
// ═══════════════════════════════════════════════════
const fr2_config = {
  layout: {
    type: 'free',
    padX: 60,
    padY: 60,
    startY: 50,
    sectionGap: 45,
    sectionHeaderH: 40,
    nodeGapX: 14,
    nodeGapY: 12,
    maxWidth: 750,
  },
  nodes: [
    // Section 1: Features (many items → should wrap)
    { id: 'ft1',  section: 'Features',        order: 1, type: 'rect', label: 'Authentication',  color: 'blue' },
    { id: 'ft2',  section: 'Features',        order: 2, type: 'rect', label: 'Authorization',   color: 'blue' },
    { id: 'ft3',  section: 'Features',        order: 3, type: 'rect', label: 'User Management',  color: 'blue', w: 160 },
    { id: 'ft4',  section: 'Features',        order: 4, type: 'rect', label: 'File Upload',      color: 'teal' },
    { id: 'ft5',  section: 'Features',        order: 5, type: 'rect', label: 'Search',           color: 'teal' },
    { id: 'ft6',  section: 'Features',        order: 6, type: 'rect', label: 'Notifications',    color: 'teal', w: 150 },
    { id: 'ft7',  section: 'Features',        order: 7, type: 'rect', label: 'Analytics',        color: 'orange' },
    { id: 'ft8',  section: 'Features',        order: 8, type: 'rect', label: 'Billing',          color: 'orange' },
    // Section 2: Tech Stack (short pills)
    { id: 'ts1',  section: 'Tech Stack',      order: 1, type: 'pill', label: 'React',     color: 'blue' },
    { id: 'ts2',  section: 'Tech Stack',      order: 2, type: 'pill', label: 'Next.js',   color: 'blue' },
    { id: 'ts3',  section: 'Tech Stack',      order: 3, type: 'pill', label: 'Tailwind',  color: 'teal' },
    { id: 'ts4',  section: 'Tech Stack',      order: 4, type: 'pill', label: 'Prisma',    color: 'purple' },
    { id: 'ts5',  section: 'Tech Stack',      order: 5, type: 'pill', label: 'PostgreSQL', color: 'purple' },
    { id: 'ts6',  section: 'Tech Stack',      order: 6, type: 'pill', label: 'Redis',     color: 'red' },
    { id: 'ts7',  section: 'Tech Stack',      order: 7, type: 'pill', label: 'Docker',    color: 'orange' },
    // Section 3: Metrics (big numbers)
    { id: 'mt1',  section: 'Key Metrics',     order: 1, type: 'rect', label: 'DAU: 50K',       color: 'green', w: 150, h: 50 },
    { id: 'mt2',  section: 'Key Metrics',     order: 2, type: 'rect', label: 'API: 99.9%',     color: 'green', w: 150, h: 50 },
    { id: 'mt3',  section: 'Key Metrics',     order: 3, type: 'rect', label: 'Latency: <50ms', color: 'green', w: 170, h: 50 },
    // Section 4: Team
    { id: 'tm1',  section: 'Team',            order: 1, type: 'rect', label: 'Frontend (3)',    color: 'blue' },
    { id: 'tm2',  section: 'Team',            order: 2, type: 'rect', label: 'Backend (2)',     color: 'teal' },
    { id: 'tm3',  section: 'Team',            order: 3, type: 'rect', label: 'DevOps (1)',      color: 'purple' },
    { id: 'tm4',  section: 'Team',            order: 4, type: 'rect', label: 'Design (1)',      color: 'orange' },
    // Section 5: Roadmap
    { id: 'rd1',  section: 'Roadmap Q2',      order: 1, type: 'rect', label: 'Mobile App',         color: 'red', w: 180 },
    { id: 'rd2',  section: 'Roadmap Q2',      order: 2, type: 'rect', label: 'GraphQL Migration',  color: 'red', w: 190 },
    { id: 'rd3',  section: 'Roadmap Q2',      order: 3, type: 'rect', label: 'Multi-tenant',       color: 'red', w: 160 },
  ],
  edges: [],
  groups: [],
};

// ═══════════════════════════════════════════════════
// GANTT2: X-Fund 项目排期 — 前置+一期+二期多阶段
// 真实金融项目排期，4组，含前置依赖和并行迭代
// ═══════════════════════════════════════════════════
const gantt2_config = {
  layout: {
    type: 'time',
    pxPerDay: 8,
    rowHeight: 48,
    rowGap: 34,
    subRowGap: 18,
    groupGap: 20,
    groupGapRows: [4, 7, 9],
    padX: 60,
    padY: 170,
    startY: 170,
    labelWidth: 200,
    barPad: 6,
  },
  nodes: [
    // ── 架构设计 (row 0) ──
    { id: 'arch', start: '2026-02-01', end: '2026-02-28', row: 0, label: '产品+技术架构设计', color: 'gray', fontSize: 14 },
    // ── 前置项目 (rows 1-3 main, row 4 sub) ──
    { id: 'p1_td', start: '2026-02-24', end: '2026-03-06', row: 1, label: '数币拆分-技术设计', color: 'purple', fontSize: 14 },
    { id: 'p1_dev', start: '2026-03-09', end: '2026-03-24', row: 1, label: '研发', color: 'blue', fontSize: 14 },
    { id: 'p1_test', start: '2026-03-25', end: '2026-04-29', row: 1, label: '联调+测试', color: 'orange', fontSize: 14 },
    { id: 'p2_td', start: '2026-02-24', end: '2026-03-06', row: 2, label: '资金中台-技术设计', color: 'purple', fontSize: 14 },
    { id: 'p2_dev', start: '2026-03-09', end: '2026-03-24', row: 2, label: '研发', color: 'blue', fontSize: 14 },
    { id: 'p2_test', start: '2026-03-25', end: '2026-04-20', row: 2, label: '联调+测试', color: 'orange', fontSize: 14 },
    { id: 'p3_td', start: '2026-02-24', end: '2026-03-06', row: 3, label: '幂等支持-技术设计', color: 'purple', fontSize: 14 },
    { id: 'p3_dev', start: '2026-03-09', end: '2026-03-24', row: 3, label: '研发', color: 'blue', fontSize: 14 },
    { id: 'p3_test', start: '2026-03-25', end: '2026-04-29', row: 3, label: '联调+测试', color: 'orange', fontSize: 14 },
    // subtask
    { id: 'p4_dev', start: '2026-03-09', end: '2026-03-24', row: 4, label: '划转独立-研发', color: 'blue', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'p4_test', start: '2026-03-25', end: '2026-04-29', row: 4, label: '测试', color: 'orange', h: 28, fontSize: 10, _isSubtask: true },
    // ── 一期 (rows 5-6 main, row 7 sub) ──
    { id: 's1_req', start: '2026-03-02', end: '2026-03-16', row: 5, label: '需求设计+内审', color: 'yellow', fontSize: 14 },
    { id: 's1_rev', start: '2026-03-17', end: '2026-03-31', row: 5, label: '需求评审', color: 'yellow', fontSize: 14 },
    { id: 's1_td', start: '2026-04-01', end: '2026-04-08', row: 6, label: '技术方案', color: 'purple', fontSize: 14 },
    { id: 's1_dev', start: '2026-04-09', end: '2026-04-30', row: 6, label: '研发+联调', color: 'blue', fontSize: 14 },
    { id: 's1_test', start: '2026-05-01', end: '2026-05-30', row: 6, label: '测试', color: 'orange', fontSize: 14 },
    // subtask
    { id: 's1_fw', start: '2026-03-13', end: '2026-03-24', row: 7, label: '技术框架搭建', color: 'purple', h: 28, fontSize: 10, _isSubtask: true },
    // ── 二期 (rows 8-10 main) ──
    { id: 's2_req', start: '2026-04-01', end: '2026-04-30', row: 8, label: '兑换-需求+评审', color: 'yellow', fontSize: 14 },
    { id: 's2_td', start: '2026-05-01', end: '2026-05-10', row: 8, label: '技术方案', color: 'purple', fontSize: 14 },
    { id: 's2_dev', start: '2026-05-11', end: '2026-06-10', row: 8, label: '研发+联调', color: 'blue', fontSize: 14 },
    { id: 's2_test', start: '2026-06-11', end: '2026-06-30', row: 8, label: '测试', color: 'orange', fontSize: 14 },
    { id: 's3_req', start: '2026-04-15', end: '2026-04-30', row: 9, label: '合约-需求+评审', color: 'yellow', fontSize: 14 },
    { id: 's3_dev', start: '2026-05-01', end: '2026-05-24', row: 9, label: '研发+联调', color: 'blue', fontSize: 14 },
    { id: 's3_test', start: '2026-05-25', end: '2026-06-10', row: 9, label: '测试', color: 'orange', fontSize: 14 },
    { id: 's4_req', start: '2026-05-10', end: '2026-05-31', row: 10, label: '对账-需求+评审', color: 'yellow', fontSize: 14 },
    { id: 's4_dev', start: '2026-06-01', end: '2026-06-20', row: 10, label: '研发+联调', color: 'blue', fontSize: 14 },
    { id: 's4_test', start: '2026-06-21', end: '2026-07-05', row: 10, label: '测试', color: 'orange', fontSize: 14 },
    // milestones
    { id: 'ms_p1', start: '2026-04-30', row: 1, type: 'milestone', label: '前置上线', color: 'orange', fontSize: 10 },
    { id: 'ms_s1', start: '2026-05-31', row: 6, type: 'milestone', label: '一期上线', color: 'blue', fontSize: 10 },
    { id: 'ms_s2', start: '2026-07-05', row: 10, type: 'milestone', label: '二期上线', color: 'green', fontSize: 10 },
  ],
  edges: [],
  groups: [],
  _phases: [
    { start: '2026-02-01', end: '2026-04-01', label: '架构 & 前置', color: 'purple' },
    { start: '2026-04-01', end: '2026-06-01', label: '一期交付', color: 'blue' },
    { start: '2026-06-01', end: '2026-07-15', label: '二期交付', color: 'orange' },
  ],
  _columns: [
    { date: '2026-02-01', label: '202602', desc: '架构设计' },
    { date: '2026-03-01', label: '202603', desc: '前置启动' },
    { date: '2026-04-01', label: '202604', desc: '一期启动' },
    { date: '2026-05-01', label: '202605', desc: '一期测试/二期启动' },
    { date: '2026-06-01', label: '202606', desc: '二期研发测试' },
    { date: '2026-07-01', label: '202607' },
  ],
  _ganttGroups: [
    { name: 'Arch', rows: [0, 0], bg: false, label: '产品+技术架构\n设计' },
    { name: 'Pre', rows: [1, 4], mainRows: [1, 3], label: '数币拆分\n资金中台\n幂等支持', label2: '划转独立' },
    { name: 'S1', rows: [5, 7], mainRows: [5, 6], label: '法币资金账户\n开户/出入金/转账', label2: '框架搭建' },
    { name: 'S2', rows: [8, 10], bg: false, label: '兑换/合约/对账' },
  ],
  _today: '2026-03-18',
  _legend: [
    { label: '需求/评审', color: 'yellow' },
    { label: '技术设计', color: 'purple' },
    { label: '研发', color: 'blue' },
    { label: '测试', color: 'orange' },
  ],
};

// ═══════════════════════════════════════════════════
// GANTT3: App 重构迁移 — 技术驱动项目
// 3 个 workstream 并行，有跨组依赖
// ═══════════════════════════════════════════════════
const gantt3_config = {
  layout: {
    type: 'time',
    pxPerDay: 10,
    rowHeight: 48,
    rowGap: 34,
    subRowGap: 18,
    groupGap: 20,
    groupGapRows: [5, 9],  // SDK→UI(row5), UI→Release(row9)
    padX: 60,
    padY: 170,
    startY: 170,
    labelWidth: 200,
    barPad: 6,
  },
  nodes: [
    // ── SDK 重构 ──
    // Row 0: SDK 架构设计 + Core 模块重写（无重叠 ✓）
    { id: 'sdk_design', start: '2026-01-06', end: '2026-01-20', row: 0, label: 'SDK 架构设计', color: 'purple', fontSize: 14 },
    { id: 'sdk_core',   start: '2026-01-21', end: '2026-02-28', row: 0, label: 'Core 模块重写', color: 'blue', fontSize: 14 },
    // Row 1: Auth 迁移（独行，避免与 Pay 在日期上重叠）
    { id: 'sdk_auth',   start: '2026-02-01', end: '2026-02-20', row: 1, label: 'Auth 模块迁移', color: 'blue', fontSize: 14 },
    // Row 2: Payment 迁移（独行）
    { id: 'sdk_pay',    start: '2026-02-10', end: '2026-03-15', row: 2, label: 'Payment 模块迁移', color: 'blue', fontSize: 14 },
    // Row 3: 集成测试 + Beta 验证（无重叠 ✓）
    { id: 'sdk_test',   start: '2026-03-01', end: '2026-03-20', row: 3, label: '集成测试', color: 'orange', fontSize: 14 },
    { id: 'sdk_beta',   start: '2026-03-21', end: '2026-04-05', row: 3, label: 'Beta 验证', color: 'green', fontSize: 14 },
    // Row 4 (subtask): CI/CD + 文档（color 改 blue 避免 gray 不可见问题）
    { id: 'sdk_ci',  start: '2026-01-21', end: '2026-02-05', row: 4, label: 'CI/CD Pipeline', color: 'blue', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'sdk_doc', start: '2026-02-10', end: '2026-03-10', row: 4, label: '接口文档+迁移指南', color: 'blue', h: 28, fontSize: 10, _isSubtask: true },
    // ── UI 组件库 ──
    // Row 5: 组件审计 + Design System v2（无重叠 ✓）
    { id: 'ui_audit',   start: '2026-01-06', end: '2026-01-15', row: 5, label: '组件审计', color: 'purple', fontSize: 14 },
    { id: 'ui_ds',      start: '2026-01-16', end: '2026-02-15', row: 5, label: 'Design System v2', color: 'blue', fontSize: 14 },
    // Row 6: 业务页面迁移（独行，与 Row7 日期有重叠故拆开）
    { id: 'ui_migrate', start: '2026-02-16', end: '2026-03-20', row: 6, label: '业务页面迁移', color: 'blue', fontSize: 14 },
    // Row 7: Visual Regression（独行）
    { id: 'ui_test',    start: '2026-03-10', end: '2026-03-31', row: 7, label: 'Visual Regression', color: 'orange', fontSize: 14 },
    // Row 8 (subtask): Tokens + A11y + Perf（无重叠 ✓）
    { id: 'ui_token', start: '2026-01-16', end: '2026-01-30', row: 8, label: 'Design Tokens', color: 'teal', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'ui_a11y',  start: '2026-02-01', end: '2026-02-20', row: 8, label: 'Accessibility',  color: 'teal', h: 28, fontSize: 10, _isSubtask: true },
    { id: 'ui_perf',  start: '2026-02-21', end: '2026-03-10', row: 8, label: 'Performance',    color: 'teal', h: 28, fontSize: 10, _isSubtask: true },
    // ── 灰度发布 ──
    // Row 9: 方案 + 1% + 10%（无重叠 ✓）
    { id: 'gray_plan', start: '2026-03-15', end: '2026-03-25', row: 9,  label: '灰度方案设计', color: 'purple', fontSize: 14 },
    { id: 'gray_1p',   start: '2026-03-26', end: '2026-04-05', row: 9,  label: '1% 灰度', color: 'green', fontSize: 14 },
    { id: 'gray_10p',  start: '2026-04-06', end: '2026-04-15', row: 9,  label: '10% 灰度', color: 'green', fontSize: 14 },
    // Row 10: 全量发布（独行，与监控日期重叠故拆开）
    { id: 'gray_full',    start: '2026-04-16', end: '2026-04-30', row: 10, label: '全量发布', color: 'green', fontSize: 14 },
    // Row 11: 监控保障（独行）
    { id: 'gray_monitor', start: '2026-04-16', end: '2026-05-15', row: 11, label: '监控 & 回滚保障', color: 'red', fontSize: 14 },
    // milestones
    { id: 'ms_sdk', start: '2026-03-01', row: 0, type: 'milestone', label: 'SDK v2 Release', color: 'blue', fontSize: 10 },
    { id: 'ms_ds',  start: '2026-02-15', row: 5, type: 'milestone', label: 'DS v2 发布', color: 'purple', fontSize: 10 },
    { id: 'ms_ga',  start: '2026-04-30', row: 10, type: 'milestone', label: 'GA', color: 'green', fontSize: 10 },
  ],
  edges: [],
  groups: [],
  _phases: [
    { start: '2026-01-01', end: '2026-03-01', label: '重构 & 开发', color: 'blue' },
    { start: '2026-03-01', end: '2026-04-01', label: '测试 & Beta', color: 'orange' },
    { start: '2026-04-01', end: '2026-05-15', label: '灰度 & GA', color: 'green' },
  ],
  _columns: [
    { date: '2026-01-01', label: '202601', desc: '架构+核心开发' },
    { date: '2026-02-01', label: '202602', desc: '模块迁移' },
    { date: '2026-03-01', label: '202603', desc: '集成测试' },
    { date: '2026-04-01', label: '202604', desc: '灰度发布' },
    { date: '2026-05-01', label: '202605' },
  ],
  _ganttGroups: [
    { name: 'SDK',     rows: [0, 4],  mainRows: [0, 3], label: 'SDK v2 重构\n(Core+Auth+Pay)', label2: 'CI/CD + 文档' },
    { name: 'UI',      rows: [5, 8],  mainRows: [5, 7], label: 'UI 组件库\nDesign System v2', label2: 'Tokens/A11y/Perf' },
    { name: 'Release', rows: [9, 11], bg: false,        label: '灰度发布\n1%→10%→全量' },
  ],
  _today: '2026-02-15',
  _legend: [
    { label: '设计', color: 'purple' },
    { label: '开发', color: 'blue' },
    { label: '测试', color: 'orange' },
    { label: '发布', color: 'green' },
    { label: '保障', color: 'red' },
  ],
};

// ═══════════════════════════════════════════════════
// Routing 分级验证 case（L1-L3：从简到繁）
// ═══════════════════════════════════════════════════

// L1: 2 节点 — 直线
const L1_straight = {
  layout: { colGap: 60, rowGap: 50, padX: 60, padY: 40, startY: 60 },
  nodes: [
    { id: 'a', col: 0, row: 0, type: 'rect', label: 'Start', color: 'blue' },
    { id: 'b', col: 1, row: 0, type: 'rect', label: 'End',   color: 'green' },
  ],
  edges: [{ from: 'a', to: 'b' }],
  groups: [],
};

// L1: 2 节点 — 垂直直线
const L1_vertical = {
  layout: { colGap: 60, rowGap: 50, padX: 60, padY: 40, startY: 60 },
  nodes: [
    { id: 'a', col: 0, row: 0, type: 'ellipse', label: 'Start', color: 'blue' },
    { id: 'b', col: 0, row: 1, type: 'ellipse', label: 'End',   color: 'green' },
  ],
  edges: [{ from: 'a', to: 'b' }],
  groups: [],
};

// L1: 2 节点 — 对角 L-bend
const L1_diagonal = {
  layout: { colGap: 60, rowGap: 50, padX: 60, padY: 40, startY: 60 },
  nodes: [
    { id: 'a', col: 0, row: 0, type: 'rect', label: 'A', color: 'blue' },
    { id: 'b', col: 1, row: 1, type: 'rect', label: 'B', color: 'orange' },
  ],
  edges: [{ from: 'a', to: 'b' }],
  groups: [],
};

// L2: 3 节点 — fan-out 2 路
const L2_fanout = {
  layout: { colGap: 60, rowGap: 50, padX: 60, padY: 40, startY: 60 },
  nodes: [
    { id: 'src',  col: 0, row: 1, type: 'rect',    label: 'Source',  color: 'blue' },
    { id: 'top',  col: 1, row: 0, type: 'rect',    label: 'Target A', color: 'teal' },
    { id: 'bot',  col: 1, row: 2, type: 'rect',    label: 'Target B', color: 'orange' },
  ],
  edges: [
    { from: 'src', to: 'top' },
    { from: 'src', to: 'bot' },
  ],
  groups: [],
};

// L2: 3 节点 — fan-in 2 路
const L2_fanin = {
  layout: { colGap: 60, rowGap: 50, padX: 60, padY: 40, startY: 60 },
  nodes: [
    { id: 'a',   col: 0, row: 0, type: 'rect', label: 'Input A', color: 'teal' },
    { id: 'b',   col: 0, row: 2, type: 'rect', label: 'Input B', color: 'orange' },
    { id: 'dst', col: 1, row: 1, type: 'rect', label: 'Merge',   color: 'green' },
  ],
  edges: [
    { from: 'a', to: 'dst' },
    { from: 'b', to: 'dst' },
  ],
  groups: [],
};

// L2: 4 节点 — diamond 分支
const L2_diamond = {
  layout: { colGap: 60, rowGap: 50, padX: 60, padY: 40, startY: 60 },
  nodes: [
    { id: 'start', col: 0, row: 1, type: 'rect',    label: 'Process',  color: 'blue' },
    { id: 'd',     col: 1, row: 1, type: 'diamond',  label: '?',        color: 'orange', fontSize: 10 },
    { id: 'yes',   col: 2, row: 0, type: 'rect',     label: 'Yes Path', color: 'green' },
    { id: 'no',    col: 2, row: 2, type: 'rect',     label: 'No Path',  color: 'red' },
  ],
  edges: [
    { from: 'start', to: 'd' },
    { from: 'd', to: 'yes', label: 'Yes', labelColor: 'green', fromPort: 'top' },
    { from: 'd', to: 'no',  label: 'No', labelColor: 'red',   fromPort: 'bottom' },
  ],
  groups: [],
};

// L3: 5 节点 — back-edge (回退)
const L3_backedge = {
  layout: { colGap: 60, rowGap: 50, padX: 60, padY: 40, startY: 60 },
  nodes: [
    { id: 's1', col: 0, row: 0, type: 'rect', label: 'Step 1', color: 'blue' },
    { id: 's2', col: 0, row: 1, type: 'rect', label: 'Step 2', color: 'teal' },
    { id: 's3', col: 0, row: 2, type: 'rect', label: 'Step 3', color: 'orange' },
    { id: 'd',  col: 0, row: 3, type: 'diamond', label: 'OK?', color: 'orange', fontSize: 10 },
    { id: 'end', col: 0, row: 4, type: 'ellipse', label: 'Done', color: 'green' },
  ],
  edges: [
    { from: 's1', to: 's2' },
    { from: 's2', to: 's3' },
    { from: 's3', to: 'd' },
    { from: 'd', to: 'end', label: 'Yes', labelColor: 'green', fromPort: 'bottom' },
    { from: 'd', to: 's1', label: 'No', labelColor: 'red', dashed: true, color: 'red', backEdge: true },
  ],
  groups: [],
};

// L3: 6 节点 — fan-out 3 + group
const L3_fanout3 = {
  layout: { colGap: 55, rowGap: 50, padX: 50, padY: 40, startY: 60 },
  nodes: [
    { id: 'src',  col: 0, row: 1, type: 'rect', label: 'Dispatch', color: 'blue' },
    { id: 't1',   col: 1, row: 0, type: 'rect', label: 'Worker A', color: 'teal' },
    { id: 't2',   col: 1, row: 1, type: 'rect', label: 'Worker B', color: 'teal' },
    { id: 't3',   col: 1, row: 2, type: 'rect', label: 'Worker C', color: 'teal' },
    { id: 'agg',  col: 2, row: 1, type: 'rect', label: 'Aggregate', color: 'green' },
    { id: 'done', col: 3, row: 1, type: 'ellipse', label: 'Done', color: 'green' },
  ],
  edges: [
    { from: 'src', to: 't1', fromPort: 'top' },
    { from: 'src', to: 't2', fromPort: 'right' },
    { from: 'src', to: 't3', fromPort: 'bottom' },
    { from: 't1', to: 'agg', toPort: 'top' },
    { from: 't2', to: 'agg', toPort: 'left' },
    { from: 't3', to: 'agg', toPort: 'bottom' },
    { from: 'agg', to: 'done' },
  ],
  groups: [
    { type: 'dashed', id: 'workers', cols: [1, 1], rows: [0, 2], label: 'Workers', color: 'teal', opacity: 20 },
  ],
};

// ═══════════════════════════════════════════════════
// P1: Wide Fan-out — 1→6 fan-out + 6→1 fan-in
// 压力测试：极端分散是否工作
// ═══════════════════════════════════════════════════
const p1_wide_fanout = {
  layout: { colGap: 50, rowGap: 65, padX: 50, padY: 40, startY: 60 },
  nodes: [
    { id: 'src',  col: 3, row: 0, type: 'rect', label: 'Dispatcher', color: 'blue', fontSize: 11 },
    { id: 'w1',   col: 0, row: 1, type: 'rect', label: 'Worker 1',  color: 'teal', fontSize: 11 },
    { id: 'w2',   col: 1, row: 1, type: 'rect', label: 'Worker 2',  color: 'teal', fontSize: 11 },
    { id: 'w3',   col: 2, row: 1, type: 'rect', label: 'Worker 3',  color: 'teal', fontSize: 11 },
    { id: 'w4',   col: 4, row: 1, type: 'rect', label: 'Worker 4',  color: 'orange', fontSize: 11 },
    { id: 'w5',   col: 5, row: 1, type: 'rect', label: 'Worker 5',  color: 'orange', fontSize: 11 },
    { id: 'w6',   col: 6, row: 1, type: 'rect', label: 'Worker 6',  color: 'orange', fontSize: 11 },
    { id: 'agg',  col: 3, row: 2, type: 'rect', label: 'Aggregator', color: 'green', fontSize: 11, w: 160 },
  ],
  edges: [
    { from: 'src', to: 'w1' },
    { from: 'src', to: 'w2' },
    { from: 'src', to: 'w3' },
    { from: 'src', to: 'w4' },
    { from: 'src', to: 'w5' },
    { from: 'src', to: 'w6' },
    { from: 'w1', to: 'agg' },
    { from: 'w2', to: 'agg' },
    { from: 'w3', to: 'agg' },
    { from: 'w4', to: 'agg' },
    { from: 'w5', to: 'agg' },
    { from: 'w6', to: 'agg' },
  ],
  groups: [
    { type: 'dashed', id: 'left_workers',  cols: [0, 2], rows: [1, 1], label: 'Group A', color: 'teal',   opacity: 20 },
    { type: 'dashed', id: 'right_workers', cols: [4, 6], rows: [1, 1], label: 'Group B', color: 'orange', opacity: 20 },
  ],
};

// ═══════════════════════════════════════════════════
// P2: Deep Chain — 8 级串行 + 2 条回退
// 压力测试：长链回退线路径
// ═══════════════════════════════════════════════════
const p2_deep_chain = {
  layout: { colGap: 50, rowGap: 45, padX: 50, padY: 40, startY: 60 },
  nodes: [
    { id: 's1', col: 0, row: 0, type: 'ellipse', label: 'Start',     color: 'blue' },
    { id: 's2', col: 0, row: 1, type: 'rect',    label: 'Validate',   color: 'teal' },
    { id: 's3', col: 0, row: 2, type: 'rect',    label: 'Transform',  color: 'teal' },
    { id: 'd1', col: 0, row: 3, type: 'diamond', label: 'OK?',        color: 'orange', fontSize: 10 },
    { id: 's4', col: 0, row: 4, type: 'rect',    label: 'Enrich',     color: 'purple' },
    { id: 's5', col: 0, row: 5, type: 'rect',    label: 'Aggregate',  color: 'purple' },
    { id: 'd2', col: 0, row: 6, type: 'diamond', label: 'Pass?',      color: 'orange', fontSize: 10 },
    { id: 's6', col: 0, row: 7, type: 'rect',    label: 'Load',       color: 'green' },
    { id: 'end', col: 0, row: 8, type: 'ellipse', label: 'Done',      color: 'green' },
    // Error handlers
    { id: 'err1', col: 1, row: 3, type: 'rect', label: 'Log Error',   color: 'red', fontSize: 10 },
    { id: 'err2', col: 1, row: 6, type: 'rect', label: 'Alert Team',  color: 'red', fontSize: 10 },
  ],
  edges: [
    { from: 's1', to: 's2' },
    { from: 's2', to: 's3' },
    { from: 's3', to: 'd1' },
    { from: 'd1', to: 's4', label: 'Yes', labelColor: 'green', fromPort: 'bottom' },
    { from: 'd1', to: 'err1', label: 'No', labelColor: 'red', fromPort: 'right' },
    { from: 's4', to: 's5' },
    { from: 's5', to: 'd2' },
    { from: 'd2', to: 's6', label: 'Yes', labelColor: 'green', fromPort: 'bottom' },
    { from: 'd2', to: 'err2', label: 'No', labelColor: 'red', fromPort: 'right' },
    { from: 's6', to: 'end' },
    // 回退：err1 → s2 (短回退)
    { from: 'err1', to: 's2', dashed: true, color: 'red', backEdge: true },
    // 回退：err2 → s3 (长回退，跨 4 行)
    { from: 'err2', to: 's3', dashed: true, color: 'red', backEdge: true },
  ],
  groups: [
    { type: 'dashed', id: 'extract', cols: [0, 0], rows: [1, 3], label: 'Extract', color: 'teal', opacity: 20 },
    { type: 'dashed', id: 'process', cols: [0, 0], rows: [4, 6], label: 'Process', color: 'purple', opacity: 20 },
  ],
};

// ═══════════════════════════════════════════════════
// P3: Cross-Group — 3 个 group + 跨组对角连线
// 压力测试：跨组路由不穿标签
// ═══════════════════════════════════════════════════
const p3_cross_group = {
  layout: { colGap: 60, rowGap: 55, padX: 50, padY: 40, startY: 100 },
  nodes: [
    // Group A (左上)
    { id: 'a1', col: 0, row: 0, type: 'rect', label: 'Auth',    color: 'blue' },
    { id: 'a2', col: 0, row: 1, type: 'rect', label: 'Session', color: 'blue' },
    // Group B (中间)
    { id: 'b1', col: 1, row: 0, type: 'rect', label: 'API',     color: 'teal' },
    { id: 'b2', col: 1, row: 1, type: 'rect', label: 'Cache',   color: 'teal' },
    { id: 'b3', col: 1, row: 2, type: 'rect', label: 'Queue',   color: 'teal' },
    // Group C (右下)
    { id: 'c1', col: 2, row: 1, type: 'rect', label: 'Worker',  color: 'orange' },
    { id: 'c2', col: 2, row: 2, type: 'rect', label: 'Storage', color: 'orange' },
  ],
  edges: [
    // 组内直连
    { from: 'a1', to: 'a2' },
    { from: 'b1', to: 'b2' },
    { from: 'b2', to: 'b3' },
    { from: 'c1', to: 'c2' },
    // 跨组直连（同行/相邻行）
    { from: 'a1', to: 'b1' },
    { from: 'b2', to: 'c1' },
    // 跨组对角（关键测试 — 不应穿过 group 标签）
    { from: 'a2', to: 'b3', dashed: true, color: 'purple' },     // 左下 → 中下
    { from: 'b1', to: 'c2', dashed: true, color: 'red' },        // 中上 → 右下
    { from: 'a1', to: 'c2', dashed: true, color: 'gray' },       // 左上 → 右下（最长对角）
  ],
  groups: [
    { type: 'nodeGroup', id: 'grp_a', cols: [0, 0], rows: [0, 1], label: 'Auth Service', color: 'blue' },
    { type: 'nodeGroup', id: 'grp_b', cols: [1, 1], rows: [0, 2], label: 'Core Service', color: 'teal' },
    { type: 'nodeGroup', id: 'grp_c', cols: [2, 2], rows: [1, 2], label: 'Worker Pool',  color: 'orange' },
  ],
};

// ═══════════════════════════════════════════════════
// P4: Dense Gantt — 20+ bar 同行密排
// 压力测试：日期标签碰撞去重
// ═══════════════════════════════════════════════════
const p4_dense_gantt = {
  layout: {
    type: 'time',
    pxPerDay: 10,
    rowHeight: 30,
    rowGap: 20,
    padX: 60,
    padY: 70,
    startY: 60,
    labelWidth: 100,
  },
  nodes: [
    // Row 0: 5 个短任务密排
    { id: 'd1',  start: '2026-03-01', end: '2026-03-05', row: 0, label: 'Init',    color: 'blue', fontSize: 10 },
    { id: 'd2',  start: '2026-03-05', end: '2026-03-09', row: 0, label: 'Config',  color: 'blue', fontSize: 10 },
    { id: 'd3',  start: '2026-03-09', end: '2026-03-13', row: 0, label: 'Scaffold',color: 'teal', fontSize: 10 },
    { id: 'd4',  start: '2026-03-13', end: '2026-03-17', row: 0, label: 'Auth',    color: 'teal', fontSize: 10 },
    { id: 'd5',  start: '2026-03-17', end: '2026-03-21', row: 0, label: 'API',     color: 'teal', fontSize: 10 },
    // Row 1: 6 个更短任务（3 天一个）
    { id: 'd6',  start: '2026-03-01', end: '2026-03-04', row: 1, label: 'Task A',  color: 'orange', fontSize: 10 },
    { id: 'd7',  start: '2026-03-04', end: '2026-03-07', row: 1, label: 'Task B',  color: 'orange', fontSize: 10 },
    { id: 'd8',  start: '2026-03-07', end: '2026-03-10', row: 1, label: 'Task C',  color: 'orange', fontSize: 10 },
    { id: 'd9',  start: '2026-03-10', end: '2026-03-13', row: 1, label: 'Task D',  color: 'purple', fontSize: 10 },
    { id: 'd10', start: '2026-03-13', end: '2026-03-16', row: 1, label: 'Task E',  color: 'purple', fontSize: 10 },
    { id: 'd11', start: '2026-03-16', end: '2026-03-19', row: 1, label: 'Task F',  color: 'purple', fontSize: 10 },
    // Row 2: 3 个较长任务 + 2 个 milestone
    { id: 'd12', start: '2026-03-01', end: '2026-03-10', row: 2, label: 'Phase 1', color: 'green', fontSize: 10 },
    { id: 'd13', start: '2026-03-10', end: '2026-03-18', row: 2, label: 'Phase 2', color: 'green', fontSize: 10 },
    { id: 'd14', start: '2026-03-18', end: '2026-03-25', row: 2, label: 'Phase 3', color: 'green', fontSize: 10 },
    // Row 3: 更多密排
    { id: 'd15', start: '2026-03-02', end: '2026-03-05', row: 3, label: 'Bug 1',  color: 'red', fontSize: 10 },
    { id: 'd16', start: '2026-03-05', end: '2026-03-08', row: 3, label: 'Bug 2',  color: 'red', fontSize: 10 },
    { id: 'd17', start: '2026-03-08', end: '2026-03-11', row: 3, label: 'Bug 3',  color: 'red', fontSize: 10 },
    { id: 'd18', start: '2026-03-11', end: '2026-03-14', row: 3, label: 'Bug 4',  color: 'red', fontSize: 10 },
    { id: 'd19', start: '2026-03-14', end: '2026-03-17', row: 3, label: 'Bug 5',  color: 'red', fontSize: 10 },
    { id: 'd20', start: '2026-03-17', end: '2026-03-20', row: 3, label: 'Bug 6',  color: 'red', fontSize: 10 },
    { id: 'd21', start: '2026-03-20', end: '2026-03-23', row: 3, label: 'Bug 7',  color: 'red', fontSize: 10 },
    // Milestones
    { id: 'ms1', start: '2026-03-10', row: 4, type: 'milestone', label: 'Alpha', color: 'red',    fontSize: 10 },
    { id: 'ms2', start: '2026-03-18', row: 4, type: 'milestone', label: 'Beta',  color: 'purple', fontSize: 10 },
    { id: 'ms3', start: '2026-03-25', row: 4, type: 'milestone', label: 'RC',    color: 'green',  fontSize: 10 },
  ],
  edges: [],
  groups: [],
  _rowLabels: ['Setup', 'Features', 'Phases', 'Bugs', 'Milestones'],
  _today: '2026-03-18',
  _legend: [
    { label: 'Setup', color: 'blue' },
    { label: 'Feature', color: 'orange' },
    { label: 'Phase', color: 'green' },
    { label: 'Bug', color: 'red' },
  ],
};

// ═══════════════════════════════════════════════════
// P5: Mixed Gantt — 主任务+子任务+milestone 混合
// 压力测试：可变行高 + milestone 新渲染
// ═══════════════════════════════════════════════════
const p5_mixed_gantt = {
  layout: {
    type: 'time',
    pxPerDay: 14,
    rowHeight: 34,
    rowGap: 28,
    subRowGap: 18,
    groupGap: 20,
    groupGapRows: [3, 7],
    padX: 100,
    padY: 70,
    startY: 60,
    labelWidth: 130,
  },
  nodes: [
    // Group 1: Design (rows 0-3, with subtasks)
    { id: 'm1', start: '2026-03-01', end: '2026-03-20', row: 0, label: 'UX Research',   color: 'purple', fontSize: 12 },
    { id: 'm1s1', start: '2026-03-01', end: '2026-03-08', row: 1, label: '用户访谈',    color: 'purple', fontSize: 10, _isSubtask: true },
    { id: 'm1s2', start: '2026-03-08', end: '2026-03-15', row: 2, label: '竞品分析',    color: 'purple', fontSize: 10, _isSubtask: true },
    { id: 'm1s3', start: '2026-03-15', end: '2026-03-20', row: 3, label: '原型设计',    color: 'purple', fontSize: 10, _isSubtask: true },
    // Group 2: Development (rows 4-7, with subtasks)
    { id: 'm2', start: '2026-03-15', end: '2026-04-10', row: 4, label: 'Frontend Dev',  color: 'blue', fontSize: 12 },
    { id: 'm2s1', start: '2026-03-15', end: '2026-03-25', row: 5, label: '组件开发',    color: 'blue', fontSize: 10, _isSubtask: true },
    { id: 'm2s2', start: '2026-03-25', end: '2026-04-05', row: 6, label: '页面集成',    color: 'blue', fontSize: 10, _isSubtask: true },
    { id: 'm2s3', start: '2026-04-05', end: '2026-04-10', row: 7, label: 'E2E 测试',    color: 'blue', fontSize: 10, _isSubtask: true },
    // Group 3: Release (rows 8-9)
    { id: 'm3', start: '2026-04-10', end: '2026-04-20', row: 8, label: 'Release Prep',  color: 'green', fontSize: 12 },
    { id: 'm3s1', start: '2026-04-15', end: '2026-04-20', row: 9, label: 'Production',  color: 'green', fontSize: 10, _isSubtask: true },
    // Milestones
    { id: 'ms_design', start: '2026-03-20', row: 0, type: 'milestone', label: 'Design Complete', color: 'red', fontSize: 9 },
    { id: 'ms_dev',    start: '2026-04-10', row: 4, type: 'milestone', label: 'Code Freeze',     color: 'red', fontSize: 9 },
    { id: 'ms_launch', start: '2026-04-20', row: 8, type: 'milestone', label: 'Launch!',          color: 'red', fontSize: 9 },
  ],
  edges: [],
  groups: [],
  _rowLabels: ['UX Research', '  用户访谈', '  竞品分析', '  原型设计', 'Frontend', '  组件开发', '  页面集成', '  E2E 测试', 'Release', '  Production'],
  _today: '2026-03-18',
  _ganttGroups: [
    { name: 'Design',      label: 'Design',      rows: [0, 3], color: 'purple', mainRows: [0, 0], label2: '子任务' },
    { name: 'Development', label: 'Development',  rows: [4, 7], color: 'blue',   mainRows: [4, 4], label2: '子任务' },
    { name: 'Release',     label: 'Release',      rows: [8, 9], color: 'green',  mainRows: [8, 8], label2: '部署', bg: false },
  ],
  _legend: [
    { label: 'Design', color: 'purple' },
    { label: 'Dev', color: 'blue' },
    { label: 'Release', color: 'green' },
    { label: 'Milestone', color: 'red' },
  ],
};

// ═══════════════════════════════════════════════════
// R1: State Machine — 多状态 + 双向转换 + 自循环
// 随机生成：测试同行同列双向边 + diamond 密集区域
// ═══════════════════════════════════════════════════
const r1_state_machine = {
  layout: { colGap: 60, rowGap: 60, padX: 60, padY: 40, startY: 100 },
  nodes: [
    { id: 'idle',     col: 0, row: 0, type: 'ellipse', label: 'Idle',       color: 'gray' },
    { id: 'loading',  col: 1, row: 0, type: 'rect',    label: 'Loading',    color: 'blue' },
    { id: 'ready',    col: 2, row: 0, type: 'rect',    label: 'Ready',      color: 'green' },
    { id: 'error',    col: 1, row: 1, type: 'rect',    label: 'Error',      color: 'red' },
    { id: 'd_retry',  col: 2, row: 1, type: 'diamond', label: 'Retry?',     color: 'orange', fontSize: 9 },
    { id: 'done',     col: 3, row: 0, type: 'ellipse', label: 'Done',       color: 'green' },
  ],
  edges: [
    { from: 'idle',    to: 'loading' },
    { from: 'loading', to: 'ready', label: 'ok', labelColor: 'green' },
    { from: 'loading', to: 'error', label: 'fail', labelColor: 'red' },
    { from: 'error',   to: 'd_retry' },
    { from: 'd_retry', to: 'loading', label: 'Yes', labelColor: 'green', dashed: true, backEdge: true, backEdgeSide: 'left' },
    { from: 'd_retry', to: 'done',    label: 'No', labelColor: 'red', fromPort: 'right' },
    { from: 'ready',   to: 'done' },
  ],
  groups: [
    { type: 'dashed', id: 'retry_zone', cols: [1, 2], rows: [0, 1], label: 'Retry Loop', color: 'orange', opacity: 20 },
  ],
};

// ═══════════════════════════════════════════════════
// R2: Nested Groups — group 套 group 模拟
// 随机生成：两层 group 嵌套（outer 包 inner）
// ═══════════════════════════════════════════════════
const r2_nested_groups = {
  layout: { colGap: 55, rowGap: 55, padX: 50, padY: 40, startY: 100 },
  nodes: [
    { id: 'client',  col: 0, row: 0, type: 'rect', label: 'Client',     color: 'blue' },
    // Inner group: Auth
    { id: 'gw',      col: 1, row: 0, type: 'rect', label: 'Gateway',    color: 'orange' },
    { id: 'auth',    col: 1, row: 1, type: 'rect', label: 'Auth',       color: 'orange' },
    // Inner group: Core
    { id: 'api',     col: 2, row: 0, type: 'rect', label: 'API',        color: 'teal' },
    { id: 'worker',  col: 2, row: 1, type: 'rect', label: 'Worker',     color: 'teal' },
    { id: 'queue',   col: 2, row: 2, type: 'pill', label: 'Queue',      color: 'red', fontSize: 11 },
    // DB
    { id: 'db',      col: 3, row: 1, type: 'cylinder', label: 'Database', color: 'purple' },
  ],
  edges: [
    { from: 'client', to: 'gw' },
    { from: 'gw',     to: 'auth' },
    { from: 'gw',     to: 'api' },
    { from: 'auth',   to: 'api', dashed: true, color: 'gray' },
    { from: 'api',    to: 'worker' },
    { from: 'worker', to: 'queue' },
    { from: 'worker', to: 'db' },
    { from: 'queue',  to: 'api', dashed: true, color: 'red', backEdge: true, backEdgeSide: 'right' },
  ],
  groups: [
    // Inner groups
    { type: 'nodeGroup', id: 'inner_auth', cols: [1, 1], rows: [0, 1], label: 'Auth Module', color: 'orange' },
    { type: 'nodeGroup', id: 'inner_core', cols: [2, 2], rows: [0, 2], label: 'Core Module', color: 'teal' },
    // Outer group wrapping both (标签放右上角避免和 inner 重叠)
    { type: 'dashed',    id: 'outer_backend', cols: [1, 3], rows: [-1, 2], label: 'Backend Services', color: 'gray', opacity: 15 },
  ],
};

// ═══════════════════════════════════════════════════
// R3: Horizontal Pipeline — 纯横向 7 节点 + 多种形状混合
// 随机生成：测试横向长链 + hexagon/parallelogram/pill 混合
// ═══════════════════════════════════════════════════
const r3_horizontal = {
  layout: { colGap: 40, rowGap: 50, padX: 40, padY: 40, startY: 80 },
  nodes: [
    { id: 'input',   col: 0, row: 0, type: 'parallelogram', label: 'Input',     color: 'blue' },
    { id: 'parse',   col: 1, row: 0, type: 'rect',          label: 'Parse',     color: 'teal' },
    { id: 'valid',   col: 2, row: 0, type: 'hexagon',       label: 'Validate',  color: 'orange' },
    { id: 'd_ok',    col: 3, row: 0, type: 'diamond',       label: '?',         color: 'orange', fontSize: 10, w: 36, h: 36 },
    { id: 'enrich',  col: 4, row: 0, type: 'rect',          label: 'Enrich',    color: 'purple' },
    { id: 'output',  col: 5, row: 0, type: 'parallelogram', label: 'Output',    color: 'green' },
    { id: 'log',     col: 6, row: 0, type: 'pill',          label: 'Log',       color: 'gray', fontSize: 11 },
    // Error branch
    { id: 'err',     col: 3, row: 1, type: 'rect',          label: 'Error Queue', color: 'red', fontSize: 11 },
  ],
  edges: [
    { from: 'input',  to: 'parse' },
    { from: 'parse',  to: 'valid' },
    { from: 'valid',  to: 'd_ok' },
    { from: 'd_ok',   to: 'enrich', fromPort: 'right', label: 'Yes', labelColor: 'green' },
    { from: 'd_ok',   to: 'err',    fromPort: 'bottom', label: 'No', labelColor: 'red' },
    { from: 'enrich', to: 'output' },
    { from: 'output', to: 'log' },
  ],
  groups: [],
};

// ═══════════════════════════════════════════════════
// R4: Sprint Gantt with Overlap — 重叠 bar + 密集 milestone
// 随机生成：测试时间重叠 bar 的渲染 + 3 个紧密 milestone
// ═══════════════════════════════════════════════════
const r4_gantt_overlap = {
  layout: {
    type: 'time',
    pxPerDay: 20,
    rowHeight: 40,
    rowGap: 42,
    padX: 60,
    padY: 70,
    startY: 60,
    labelWidth: 120,
  },
  nodes: [
    // Row 0: 重叠 bar
    { id: 'design',  start: '2026-03-01', end: '2026-03-20', row: 0, label: 'UI Design',   color: 'purple', fontSize: 12 },
    { id: 'proto',   start: '2026-03-10', end: '2026-03-25', row: 0, label: 'Prototype',    color: 'blue',   fontSize: 12 },
    // Row 1: 正常
    { id: 'dev1',    start: '2026-03-15', end: '2026-04-01', row: 1, label: 'Module A',     color: 'teal',   fontSize: 12 },
    { id: 'dev2',    start: '2026-04-01', end: '2026-04-15', row: 1, label: 'Module B',     color: 'teal',   fontSize: 12 },
    // Row 2: 短 bar
    { id: 'qa1',     start: '2026-03-25', end: '2026-04-05', row: 2, label: 'QA Round 1',   color: 'orange', fontSize: 12 },
    { id: 'qa2',     start: '2026-04-10', end: '2026-04-18', row: 2, label: 'QA Round 2',   color: 'orange', fontSize: 12 },
    // Row 3: 密集 milestone
    { id: 'ms1', start: '2026-03-20', row: 3, type: 'milestone', label: 'Design Done', color: 'purple', fontSize: 9 },
    { id: 'ms2', start: '2026-04-01', row: 3, type: 'milestone', label: 'Alpha',       color: 'red',    fontSize: 9 },
    { id: 'ms3', start: '2026-04-15', row: 3, type: 'milestone', label: 'Beta',        color: 'green',  fontSize: 9 },
  ],
  edges: [],
  groups: [],
  _rowLabels: ['Design', 'Development', 'QA', 'Milestones'],
  _today: '2026-03-18',
  _legend: [
    { label: 'Design', color: 'purple' },
    { label: 'Dev', color: 'teal' },
    { label: 'QA', color: 'orange' },
  ],
};

// ═══════════════════════════════════════════════════
// R5: OAuth2 认证流程 — 多角色 + 跨泳道 + token 刷新回环
// ═══════════════════════════════════════════════════
const r5_oauth = {
  layout: { colGap: 55, rowGap: 65, padX: 60, padY: 40, startY: 100 },
  nodes: [
    { id: 'user',     col: 0, row: 0, type: 'rect',    label: 'User',           color: 'blue',   fontSize: 13 },
    { id: 'app',      col: 1, row: 0, type: 'rect',    label: 'Client App',     color: 'teal',   fontSize: 13 },
    { id: 'auth',     col: 2, row: 0, type: 'hexagon', label: 'Auth Server',    color: 'orange', fontSize: 11 },
    { id: 'consent',  col: 2, row: 1, type: 'diamond', label: '同意?',           color: 'orange', fontSize: 11 },
    { id: 'code',     col: 1, row: 1, type: 'pill',    label: 'Auth Code',      color: 'purple', fontSize: 10 },
    { id: 'token',    col: 1, row: 2, type: 'pill',    label: 'Access Token',   color: 'green',  fontSize: 10 },
    { id: 'api',      col: 0, row: 2, type: 'rect',    label: 'Resource API',   color: 'green',  fontSize: 13 },
    { id: 'denied',   col: 3, row: 1, type: 'rect',    label: '拒绝访问',        color: 'red',    fontSize: 13 },
    { id: 'refresh',  col: 2, row: 2, type: 'rect',    label: 'Refresh Token',  color: 'yellow', fontSize: 11 },
  ],
  edges: [
    { from: 'user',    to: 'app',     label: '登录' },
    { from: 'app',     to: 'auth',    label: '请求授权' },
    { from: 'auth',    to: 'consent' },
    { from: 'consent', to: 'code',    label: 'Yes', labelColor: 'green', fromPort: 'left' },
    { from: 'consent', to: 'denied',  label: 'No', labelColor: 'red',   fromPort: 'right' },
    { from: 'code',    to: 'token',   label: '换 token' },
    { from: 'token',   to: 'api',     label: '调用 API' },
    { from: 'token',   to: 'refresh', label: '过期', dashed: true, color: 'yellow' },
    { from: 'refresh', to: 'token',   dashed: true, color: 'green', backEdge: true, backEdgeSide: 'right', label: '刷新', labelFontSize: 9 },
  ],
  groups: [
    { type: 'dashed', id: 'auth_zone', cols: [1, 2], rows: [0, 1], label: 'Authorization', color: 'orange', opacity: 15 },
  ],
};

// ═══════════════════════════════════════════════════
// R6: Hexagonal Architecture — 六角架构 (ports & adapters)
// ═══════════════════════════════════════════════════
const r6_hexagonal = {
  layout: { colGap: 60, rowGap: 60, padX: 60, padY: 40, startY: 100 },
  nodes: [
    // Left adapters
    { id: 'rest',  col: 0, row: 0, type: 'rect', label: 'REST API',     color: 'blue',   fontSize: 11 },
    { id: 'grpc',  col: 0, row: 1, type: 'rect', label: 'gRPC',         color: 'blue',   fontSize: 11 },
    { id: 'mq_in', col: 0, row: 2, type: 'rect', label: 'MQ Consumer',  color: 'blue',   fontSize: 11 },
    // Core
    { id: 'port_in',  col: 1, row: 1, type: 'hexagon', label: 'Input Port',  color: 'orange', fontSize: 11 },
    { id: 'domain',   col: 2, row: 1, type: 'hexagon', label: 'Domain',      color: 'green',  fontSize: 13 },
    { id: 'port_out', col: 3, row: 1, type: 'hexagon', label: 'Output Port', color: 'orange', fontSize: 11 },
    // Right adapters
    { id: 'pg',     col: 4, row: 0, type: 'cylinder', label: 'PostgreSQL',   color: 'purple' },
    { id: 'redis',  col: 4, row: 1, type: 'cylinder', label: 'Redis',        color: 'red' },
    { id: 'mq_out', col: 4, row: 2, type: 'rect',     label: 'MQ Producer',  color: 'purple', fontSize: 11 },
  ],
  edges: [
    { from: 'rest',  to: 'port_in' },
    { from: 'grpc',  to: 'port_in' },
    { from: 'mq_in', to: 'port_in' },
    { from: 'port_in',  to: 'domain' },
    { from: 'domain',   to: 'port_out' },
    { from: 'port_out', to: 'pg' },
    { from: 'port_out', to: 'redis' },
    { from: 'port_out', to: 'mq_out' },
  ],
  groups: [
    { type: 'dashed', id: 'adapters_in',  cols: [0, 0], rows: [0, 2], label: 'Driving Adapters',  color: 'blue',   opacity: 15 },
    { type: 'nodeGroup', id: 'core',      cols: [1, 3], rows: [1, 1], label: 'Application Core',  color: 'green' },
    { type: 'dashed', id: 'adapters_out', cols: [4, 4], rows: [0, 2], label: 'Driven Adapters',   color: 'purple', opacity: 15 },
  ],
};

// ═══════════════════════════════════════════════════
// R7: Error Handling Cascade — 错误处理级联 (retry → circuit breaker → fallback)
// ═══════════════════════════════════════════════════
const r7_error_cascade = {
  layout: { colGap: 60, rowGap: 55, padX: 60, padY: 40, startY: 100 },
  nodes: [
    { id: 'req',     col: 1, row: 0, type: 'rect',    label: 'Request',        color: 'blue',   fontSize: 13 },
    { id: 'retry',   col: 1, row: 1, type: 'rect',    label: 'Retry (3x)',     color: 'teal',   fontSize: 13 },
    { id: 'd_retry', col: 1, row: 2, type: 'diamond', label: '成功?',           color: 'orange', fontSize: 11 },
    { id: 'cb',      col: 1, row: 3, type: 'rect',    label: 'Circuit Breaker', color: 'orange', fontSize: 11 },
    { id: 'd_cb',    col: 1, row: 4, type: 'diamond', label: 'Open?',          color: 'orange', fontSize: 11 },
    { id: 'fb',      col: 1, row: 5, type: 'rect',    label: 'Fallback',       color: 'red',    fontSize: 13 },
    { id: 'ok',      col: 2, row: 2, type: 'ellipse', label: 'Success',        color: 'green',  fontSize: 13 },
    { id: 'half',    col: 2, row: 3, type: 'rect',    label: 'Half-Open Try',  color: 'yellow', fontSize: 11 },
    { id: 'log',     col: 0, row: 5, type: 'rect',    label: 'Log & Alert',    color: 'red',    fontSize: 11 },
    { id: 'resp',    col: 2, row: 5, type: 'ellipse', label: 'Response',       color: 'green',  fontSize: 13 },
  ],
  edges: [
    { from: 'req',     to: 'retry' },
    { from: 'retry',   to: 'd_retry' },
    { from: 'd_retry', to: 'ok',    label: 'Yes', labelColor: 'green', fromPort: 'right' },
    { from: 'd_retry', to: 'cb',    label: 'No', labelColor: 'red',   fromPort: 'bottom' },
    { from: 'cb',      to: 'd_cb' },
    { from: 'd_cb',    to: 'fb',    label: 'Yes', labelColor: 'red',   fromPort: 'bottom' },
    { from: 'd_cb',    to: 'half',  label: 'No', labelColor: 'green', fromPort: 'right' },
    { from: 'half',    to: 'ok',    dashed: true, color: 'green', backEdge: true, backEdgeSide: 'right' },
    { from: 'fb',      to: 'log' },
    { from: 'fb',      to: 'resp' },
    { from: 'ok',      to: 'resp' },
    { from: 'retry',   to: 'retry', backEdge: true, backEdgeSide: 'left', dashed: true, color: 'gray', label: 'retry', labelFontSize: 9 },
  ],
  groups: [
    { type: 'dashed', id: 'resilience', cols: [1, 1], rows: [1, 4], label: 'Resilience Layer', color: 'orange', opacity: 15 },
  ],
};

// ═══════════════════════════════════════════════════
// R8: Team Skill Matrix — grid 类型：人员×技能矩阵
// ═══════════════════════════════════════════════════
const r8_skill_matrix = {
  layout: { colGap: 30, rowGap: 30, padX: 40, padY: 40, startY: 60 },
  nodes: [
    // Header row
    { id: 'h0', col: 0, row: 0, type: 'rect', label: '',           color: 'gray',   fontSize: 10, w: 90 },
    { id: 'h1', col: 1, row: 0, type: 'rect', label: 'React',     color: 'blue',   fontSize: 11 },
    { id: 'h2', col: 2, row: 0, type: 'rect', label: 'Node.js',   color: 'green',  fontSize: 11 },
    { id: 'h3', col: 3, row: 0, type: 'rect', label: 'Python',    color: 'yellow', fontSize: 11 },
    { id: 'h4', col: 4, row: 0, type: 'rect', label: 'DevOps',    color: 'orange', fontSize: 11 },
    { id: 'h5', col: 5, row: 0, type: 'rect', label: 'Design',    color: 'purple', fontSize: 11 },
    // Alice
    { id: 'a0', col: 0, row: 1, type: 'rect', label: 'Alice',     color: 'gray',   fontSize: 11, w: 90 },
    { id: 'a1', col: 1, row: 1, type: 'ellipse', label: 'Expert',  color: 'green',  fontSize: 9 },
    { id: 'a2', col: 2, row: 1, type: 'ellipse', label: 'Senior',  color: 'teal',   fontSize: 9 },
    { id: 'a3', col: 3, row: 1, type: 'ellipse', label: 'Junior',  color: 'yellow', fontSize: 9 },
    { id: 'a4', col: 4, row: 1, type: 'ellipse', label: '',        color: 'gray',   fontSize: 9 },
    { id: 'a5', col: 5, row: 1, type: 'ellipse', label: 'Mid',     color: 'blue',   fontSize: 9 },
    // Bob
    { id: 'b0', col: 0, row: 2, type: 'rect', label: 'Bob',       color: 'gray',   fontSize: 11, w: 90 },
    { id: 'b1', col: 1, row: 2, type: 'ellipse', label: 'Mid',     color: 'blue',   fontSize: 9 },
    { id: 'b2', col: 2, row: 2, type: 'ellipse', label: 'Expert',  color: 'green',  fontSize: 9 },
    { id: 'b3', col: 3, row: 2, type: 'ellipse', label: 'Expert',  color: 'green',  fontSize: 9 },
    { id: 'b4', col: 4, row: 2, type: 'ellipse', label: 'Senior',  color: 'teal',   fontSize: 9 },
    { id: 'b5', col: 5, row: 2, type: 'ellipse', label: '',        color: 'gray',   fontSize: 9 },
    // Carol
    { id: 'c0', col: 0, row: 3, type: 'rect', label: 'Carol',     color: 'gray',   fontSize: 11, w: 90 },
    { id: 'c1', col: 3, row: 3, type: 'ellipse', label: 'Senior',  color: 'teal',   fontSize: 9 },
    { id: 'c2', col: 4, row: 3, type: 'ellipse', label: 'Expert',  color: 'green',  fontSize: 9 },
    { id: 'c3', col: 5, row: 3, type: 'ellipse', label: 'Expert',  color: 'green',  fontSize: 9 },
    // Dave
    { id: 'd0', col: 0, row: 4, type: 'rect', label: 'Dave',      color: 'gray',   fontSize: 11, w: 90 },
    { id: 'd1', col: 1, row: 4, type: 'ellipse', label: 'Senior',  color: 'teal',   fontSize: 9 },
    { id: 'd2', col: 2, row: 4, type: 'ellipse', label: 'Mid',     color: 'blue',   fontSize: 9 },
    { id: 'd3', col: 4, row: 4, type: 'ellipse', label: 'Mid',     color: 'blue',   fontSize: 9 },
    { id: 'd4', col: 5, row: 4, type: 'ellipse', label: 'Senior',  color: 'teal',   fontSize: 9 },
  ],
  edges: [],
  groups: [],
};

// ═══════════════════════════════════════════════════
// R9: Design System Tree — 设计系统组件树
// ═══════════════════════════════════════════════════
const r9_design_tree = {
  layout: {
    type: 'tree',
    levelGap: 160,
    siblingGap: 8,
    padX: 40,
    padY: 40,
    startY: 60,
  },
  nodes: [
    { id: 'root', label: 'Design System', color: 'blue', fontSize: 14 },
    { id: 'token', parent: 'root', label: 'Tokens', color: 'purple' },
    { id: 'atom',  parent: 'root', label: 'Atoms', color: 'teal' },
    { id: 'mol',   parent: 'root', label: 'Molecules', color: 'orange' },
    { id: 'org',   parent: 'root', label: 'Organisms', color: 'green' },
    // Tokens
    { id: 'color',  parent: 'token', label: 'Colors',    color: 'purple', fontSize: 10 },
    { id: 'typo',   parent: 'token', label: 'Typography', color: 'purple', fontSize: 10 },
    { id: 'space',  parent: 'token', label: 'Spacing',   color: 'purple', fontSize: 10 },
    // Atoms
    { id: 'btn',    parent: 'atom', label: 'Button',     color: 'teal', fontSize: 10 },
    { id: 'input',  parent: 'atom', label: 'Input',      color: 'teal', fontSize: 10 },
    { id: 'icon',   parent: 'atom', label: 'Icon',       color: 'teal', fontSize: 10 },
    { id: 'badge',  parent: 'atom', label: 'Badge',      color: 'teal', fontSize: 10 },
    // Molecules
    { id: 'form',   parent: 'mol', label: 'FormField',  color: 'orange', fontSize: 10 },
    { id: 'card_m', parent: 'mol', label: 'Card',       color: 'orange', fontSize: 10 },
    { id: 'nav',    parent: 'mol', label: 'NavItem',    color: 'orange', fontSize: 10 },
    // Organisms
    { id: 'header', parent: 'org', label: 'Header',     color: 'green', fontSize: 10 },
    { id: 'sidebar',parent: 'org', label: 'Sidebar',    color: 'green', fontSize: 10 },
    { id: 'table_o',parent: 'org', label: 'DataTable',  color: 'green', fontSize: 10 },
  ],
  edges: [],
  groups: [],
};

// ═══════════════════════════════════════════════════
// R10: API Latency Bar Chart — 各服务 P99 延迟对比
// ═══════════════════════════════════════════════════
const r10_latency_bar = {
  layout: {
    type: 'bar',
    barGap: 30,
    chartHeight: 350,
    padX: 60,
    padY: 100,
    startY: 60,
    yMax: 500,
    barWidth: 90,
  },
  nodes: [
    { id: 'auth_api',  label: 'Auth',      value: 45,  color: 'green' },
    { id: 'user_api',  label: 'User',      value: 120, color: 'teal' },
    { id: 'order_api', label: 'Order',     value: 230, color: 'blue' },
    { id: 'pay_api',   label: 'Payment',   value: 480, color: 'red' },
    { id: 'search_api',label: 'Search',    value: 350, color: 'orange' },
    { id: 'notify_api',label: 'Notify',    value: 85,  color: 'purple' },
    { id: 'file_api',  label: 'File Upload', value: 420, color: 'yellow' },
  ],
  edges: [],
  groups: [],
};

// ═══════════════════════════════════════════════════
// R11: Saga Pattern — 分布式事务编排 (Order Saga)
// ═══════════════════════════════════════════════════
const r11_saga = {
  layout: { colGap: 50, rowGap: 55, padX: 60, padY: 40, startY: 100 },
  nodes: [
    { id: 'start',   col: 0, row: 0, type: 'ellipse', label: 'Start',       color: 'blue',   fontSize: 13 },
    { id: 'create',  col: 1, row: 0, type: 'rect',    label: '创建订单',     color: 'blue',   fontSize: 13 },
    { id: 'reserve', col: 2, row: 0, type: 'rect',    label: '预扣库存',     color: 'teal',   fontSize: 13 },
    { id: 'pay',     col: 3, row: 0, type: 'rect',    label: '扣款',        color: 'green',  fontSize: 13 },
    { id: 'ship',    col: 4, row: 0, type: 'rect',    label: '发货',        color: 'purple', fontSize: 13 },
    { id: 'done',    col: 5, row: 0, type: 'ellipse', label: 'Done',        color: 'green',  fontSize: 13 },
    // Compensations
    { id: 'c_order',   col: 1, row: 1, type: 'rect', label: '取消订单',     color: 'red', fontSize: 11 },
    { id: 'c_reserve', col: 2, row: 1, type: 'rect', label: '释放库存',     color: 'red', fontSize: 11 },
    { id: 'c_pay',     col: 3, row: 1, type: 'rect', label: '退款',        color: 'red', fontSize: 11 },
    { id: 'fail',      col: 5, row: 1, type: 'ellipse', label: 'Failed',   color: 'red', fontSize: 13 },
  ],
  edges: [
    { from: 'start',   to: 'create' },
    { from: 'create',  to: 'reserve' },
    { from: 'reserve', to: 'pay' },
    { from: 'pay',     to: 'ship' },
    { from: 'ship',    to: 'done' },
    // Compensation chain
    { from: 'pay',     to: 'c_pay',     dashed: true, color: 'red', label: 'fail', labelFontSize: 9, labelColor: 'red' },
    { from: 'c_pay',   to: 'c_reserve', dashed: true, color: 'red' },
    { from: 'c_reserve', to: 'c_order', dashed: true, color: 'red' },
    { from: 'c_order', to: 'fail',      dashed: true, color: 'red' },
    { from: 'reserve', to: 'c_reserve', dashed: true, color: 'red', label: 'fail', labelFontSize: 9, labelColor: 'red' },
  ],
  groups: [
    { type: 'dashed', id: 'saga_main', cols: [1, 4], rows: [0, 0], label: 'Saga Steps',        color: 'green',  opacity: 15 },
    { type: 'dashed', id: 'saga_comp', cols: [1, 3], rows: [1, 1], label: 'Compensations',     color: 'red',    opacity: 15 },
  ],
};

// ═══════════════════════════════════════════════════
// R12: Database Migration Timeline — 数据库迁移甘特图
// ═══════════════════════════════════════════════════
const r12_db_migration = {
  layout: {
    type: 'time',
    pxPerDay: 12,
    rowHeight: 40,
    rowGap: 42,
    padX: 80,
    padY: 70,
    startY: 60,
    labelWidth: 140,
  },
  nodes: [
    // Row 0: 准备
    { id: 'audit',   start: '2026-04-01', end: '2026-04-15', row: 0, label: 'Schema Audit',     color: 'purple', fontSize: 11 },
    { id: 'plan',    start: '2026-04-10', end: '2026-04-25', row: 0, label: 'Migration Plan',   color: 'purple', fontSize: 11 },
    // Row 1: 双写
    { id: 'dual',    start: '2026-04-20', end: '2026-05-20', row: 1, label: 'Dual Write',       color: 'blue',   fontSize: 12 },
    { id: 'sync',    start: '2026-05-01', end: '2026-05-25', row: 1, label: 'Data Sync',        color: 'teal',   fontSize: 12 },
    // Row 2: 验证
    { id: 'verify',  start: '2026-05-15', end: '2026-06-01', row: 2, label: 'Data Verification', color: 'orange', fontSize: 11 },
    { id: 'shadow',  start: '2026-05-25', end: '2026-06-10', row: 2, label: 'Shadow Traffic',    color: 'orange', fontSize: 11 },
    // Row 3: 切换
    { id: 'cut',     start: '2026-06-08', end: '2026-06-15', row: 3, label: 'Cutover',          color: 'green',  fontSize: 12 },
    { id: 'rollback',start: '2026-06-15', end: '2026-06-22', row: 3, label: 'Rollback Window',  color: 'red',    fontSize: 11 },
    // Milestones
    { id: 'ms_ready', start: '2026-04-25', row: 4, type: 'milestone', label: 'Ready',      color: 'purple', fontSize: 9 },
    { id: 'ms_sync',  start: '2026-05-25', row: 4, type: 'milestone', label: 'Sync Done',  color: 'teal',   fontSize: 9 },
    { id: 'ms_go',    start: '2026-06-10', row: 4, type: 'milestone', label: 'Go Live',    color: 'green',  fontSize: 9 },
  ],
  edges: [],
  groups: [],
  _rowLabels: ['Preparation', 'Dual Write', 'Verification', 'Cutover', 'Milestones'],
  _today: '2026-04-05',
  _legend: [
    { label: 'Prep', color: 'purple' },
    { label: 'Migration', color: 'blue' },
    { label: 'Verify', color: 'orange' },
    { label: 'Release', color: 'green' },
  ],
};

// ═══════════════════════════════════════════════════
// R13: Blue-Green Deployment — 蓝绿部署切换流程
// ═══════════════════════════════════════════════════
const r13_bluegreen = {
  layout: { colGap: 70, rowGap: 60, padX: 60, padY: 40, startY: 100 },
  nodes: [
    { id: 'lb',       col: 1, row: 0, type: 'hexagon',  label: 'Load Balancer', color: 'orange', fontSize: 11 },
    { id: 'blue',     col: 0, row: 1, type: 'rect',     label: 'Blue (v1.0)',   color: 'blue',   fontSize: 13 },
    { id: 'green',    col: 2, row: 1, type: 'rect',     label: 'Green (v2.0)',  color: 'green',  fontSize: 13 },
    { id: 'db',       col: 1, row: 2, type: 'cylinder',  label: 'Shared DB',    color: 'purple' },
    { id: 'deploy',   col: 2, row: 0, type: 'rect',     label: 'Deploy v2.0',  color: 'teal',   fontSize: 11 },
    { id: 'test',     col: 2, row: 2, type: 'diamond',  label: 'Health?',      color: 'orange', fontSize: 11 },
    { id: 'switch',   col: 1, row: 3, type: 'rect',     label: 'Switch Traffic', color: 'green', fontSize: 13 },
    { id: 'rollback', col: 0, row: 3, type: 'rect',     label: 'Rollback',     color: 'red',    fontSize: 13 },
    { id: 'done',     col: 1, row: 4, type: 'ellipse',  label: 'Done',         color: 'green',  fontSize: 13 },
  ],
  edges: [
    { from: 'lb',     to: 'blue',   label: '100%', labelColor: 'blue' },
    { from: 'lb',     to: 'green',  dashed: true, color: 'green', label: '0%', labelColor: 'green' },
    { from: 'blue',   to: 'db' },
    { from: 'green',  to: 'db' },
    { from: 'deploy', to: 'green' },
    { from: 'green',  to: 'test' },
    { from: 'test',   to: 'switch', label: 'Yes', labelColor: 'green', fromPort: 'bottom' },
    { from: 'test',   to: 'rollback', label: 'No', labelColor: 'red', fromPort: 'left' },
    { from: 'switch', to: 'done' },
    { from: 'rollback', to: 'lb',   dashed: true, color: 'red', backEdge: true, backEdgeSide: 'left' },
  ],
  groups: [
    { type: 'dashed', id: 'env_blue',  cols: [0, 0], rows: [1, 1], label: 'Blue Env',  color: 'blue',  opacity: 15 },
    { type: 'dashed', id: 'env_green', cols: [2, 2], rows: [0, 2], label: 'Green Env', color: 'green', opacity: 15 },
  ],
};

// ═══════════════════════════════════════════════════
// R14: Project Overview Profile — 项目概况卡 (freePlace)
// ═══════════════════════════════════════════════════
const r14_project_profile = {
  layout: {
    type: 'free',
    padX: 30,
    padY: 30,
    startY: 60,
    sectionGap: 30,
    itemGap: 12,
    itemH: 34,
    maxWidth: 700,
  },
  nodes: [
    { id: 'pn',  section: 'Project Info', label: 'wallet-sdk v2',       color: 'blue' },
    { id: 'pt',  section: 'Project Info', label: 'React Native + TS',   color: 'teal' },
    { id: 'ps',  section: 'Project Info', label: 'In Progress',         color: 'green' },
    { id: 'pd',  section: 'Project Info', label: '2026 Q1-Q2',          color: 'orange' },
    { id: 'ts1', section: 'Tech Stack',   label: 'React Native 0.76',   color: 'blue' },
    { id: 'ts2', section: 'Tech Stack',   label: 'TypeScript 5.x',      color: 'teal' },
    { id: 'ts3', section: 'Tech Stack',   label: 'Zustand',             color: 'purple' },
    { id: 'ts4', section: 'Tech Stack',   label: 'React Query',         color: 'red' },
    { id: 'ts5', section: 'Tech Stack',   label: 'Detox E2E',           color: 'orange' },
    { id: 'md1', section: 'Modules',      label: 'Core SDK',            color: 'green' },
    { id: 'md2', section: 'Modules',      label: 'Auth Module',         color: 'orange' },
    { id: 'md3', section: 'Modules',      label: 'Payment Module',      color: 'red' },
    { id: 'md4', section: 'Modules',      label: 'Analytics',           color: 'purple' },
    { id: 'tm1', section: 'Team',         label: 'FE Lead × 1',         color: 'blue' },
    { id: 'tm2', section: 'Team',         label: 'FE Dev × 3',          color: 'teal' },
    { id: 'tm3', section: 'Team',         label: 'QA × 1',              color: 'orange' },
    { id: 'tm4', section: 'Team',         label: 'Designer × 1',        color: 'purple' },
    { id: 'ml1', section: 'Milestones',   label: 'Alpha (3/15)',        color: 'green' },
    { id: 'ml2', section: 'Milestones',   label: 'Beta (4/10)',         color: 'yellow' },
    { id: 'ml3', section: 'Milestones',   label: 'RC (5/01)',           color: 'orange' },
    { id: 'ml4', section: 'Milestones',   label: 'GA (5/15)',           color: 'red' },
  ],
  edges: [],
  groups: [],
};

// ═══════════════════════════════════════════════════
// GG1: Gantt Group 模式验证 — X-Fund 简化版
// ═══════════════════════════════════════════════════
const gg1_xfund = {
  layout: {
    type: 'time',
    pxPerDay: 8,
    rowHeight: 38,       // 对齐 generator: barHeight=38
    barHeight: 38,
    rowGap: 44,          // 对齐 generator: 82 - 38 = 44（float label 间距由引擎自动算）
    overlapSubGap: 6,
    padX: 60,
    padY: 170,
    startY: 170,
    labelWidth: 160,
    barPad: 4,
  },
  groups: [
    {
      id: 'arch', label: '产品架构/技术架构\n设计',
      tasks: [
        { id: 'a1', start: '2026-02-01', end: '2026-02-28', label: '产品+技术架构 讨论与设计', color: 'gray', fontSize: 13 },
      ],
    },
    {
      id: 'pre1', label: '前置：数币服务拆分', color: 'blue',
      tasks: [
        { id: 'p1_tech', start: '2026-02-24', end: '2026-02-28', label: '技术设计', color: 'purple', fontSize: 11 },
        { id: 'p1_dev',  start: '2026-03-02', end: '2026-03-24', label: '研发',     color: 'blue',   fontSize: 13 },
        { id: 'p1_qa',   start: '2026-03-25', end: '2026-03-31', label: '联调',     color: 'teal',   fontSize: 11 },
        { id: 'p1_test', start: '2026-04-01', end: '2026-04-30', label: '测试',     color: 'orange', fontSize: 13 },
      ],
    },
    {
      id: 'pre2', label: '前置：资金中台建设', color: 'blue',
      tasks: [
        { id: 'p2_tech', start: '2026-02-24', end: '2026-02-28', label: '技术设计', color: 'purple', fontSize: 11 },
        { id: 'p2_dev',  start: '2026-03-02', end: '2026-03-24', label: '研发',     color: 'blue',   fontSize: 13 },
        { id: 'p2_qa',   start: '2026-03-25', end: '2026-03-31', label: '联调',     color: 'teal',   fontSize: 11 },
        { id: 'p2_test', start: '2026-04-01', end: '2026-04-20', label: '原子层测试', color: 'orange', fontSize: 11 },
      ],
    },
    {
      id: 'phase1', label: '一期：法币资金账户\n开户/出入金流程',
      tasks: [
        { id: 'f1_req',  start: '2026-03-02', end: '2026-03-16', label: '需求设计+内审', color: 'yellow', fontSize: 11 },
        { id: 'f1_rv',   start: '2026-03-17', end: '2026-03-31', label: '需求评审',     color: 'purple', fontSize: 11 },
        { id: 'f1_arch', start: '2026-04-01', end: '2026-04-08', label: '技术方案',     color: 'blue',   fontSize: 11 },
        { id: 'f1_dev',  start: '2026-04-08', end: '2026-04-30', label: '研发+联调',    color: 'blue',   fontSize: 13 },
        { id: 'f1_test', start: '2026-05-01', end: '2026-05-31', label: '测试',         color: 'orange', fontSize: 13 },
      ],
    },
  ],
  nodes: [
    { id: 'ms1', start: '2026-04-30', type: 'milestone', label: '一期上线', color: 'green', fontSize: 10 },
  ],
  edges: [],
  _phases: [
    { start: '2026-02-01', end: '2026-04-01', label: '架构 & 前置', color: 'purple' },
    { start: '2026-04-01', end: '2026-06-01', label: '一期交付', color: 'blue' },
  ],
  _columns: [
    { date: '2026-02-01', label: '202602' },
    { date: '2026-03-01', label: '202603' },
    { date: '2026-04-01', label: '202604' },
    { date: '2026-05-01', label: '202605' },
    { date: '2026-06-01', label: '202606' },
  ],
  _today: '2026-03-19',
  _legend: [
    { label: '需求/评审', color: 'yellow' },
    { label: '技术设计', color: 'purple' },
    { label: '研发', color: 'blue' },
    { label: '联调', color: 'teal' },
    { label: '测试', color: 'orange' },
  ],
};

// ═══════════════════════════════════════════════════
// GG2: Gantt Group 简单版 — 对标 Frontend Redesign 风格
// ═══════════════════════════════════════════════════
const gg2_frontend = {
  layout: {
    type: 'time',
    pxPerDay: 18,
    rowHeight: 38,       // 与原始 generator 一致（barHeight=38）
    barHeight: 38,
    rowGap: 44,          // 原始 rowHeight(82) - barHeight(38) = 44
    overlapSubGap: 6,
    padX: 60,
    padY: 80,
    startY: 80,
    labelWidth: 120,
    barPad: 4,
  },
  groups: [
    {
      id: 'design', label: 'Design',
      tasks: [
        { id: 'd1', start: '2026-04-01', end: '2026-04-08', label: 'Design System', color: 'done', fontSize: 14 },
        { id: 'd2', start: '2026-04-08', end: '2026-04-15', label: 'Page Mockups', color: 'done', fontSize: 14 },
      ],
    },
    {
      id: 'core', label: 'Core',
      tasks: [
        { id: 'c1', start: '2026-04-08', end: '2026-04-18', label: 'Router Refactor', color: 'active', fontSize: 14 },
        { id: 'c2', start: '2026-04-18', end: '2026-04-28', label: 'State Migration', color: 'pending', fontSize: 14 },
      ],
    },
    {
      id: 'pages', label: 'Pages',
      tasks: [
        { id: 'p1', start: '2026-04-20', end: '2026-04-30', label: 'Dashboard', color: 'blue', fontSize: 14 },
        { id: 'p2', start: '2026-04-30', end: '2026-05-05', label: 'Settings', color: 'blue', fontSize: 14 },
        { id: 'p3', start: '2026-05-05', end: '2026-05-12', label: 'Profile', color: 'blue', fontSize: 14 },
      ],
    },
  ],
  nodes: [],
  edges: [],
  _today: '2026-04-10',
  _legend: [
    { label: 'Done', color: 'done' },
    { label: 'Active', color: 'active' },
    { label: 'Pending', color: 'pending' },
    { label: 'Upcoming', color: 'blue' },
  ],
};

// ═══════════════════════════════════════════════════
// GG3: App Launch — group 模式（4 group, 10 tasks, milestone）
// 转自 configs/gantt/app-launch.json
// ═══════════════════════════════════════════════════
const gg3_app_launch = {
  layout: {
    type: 'time', pxPerDay: 14, rowHeight: 38, barHeight: 38,
    rowGap: 44, padX: 60, padY: 80, startY: 80, labelWidth: 120, barPad: 4,
  },
  groups: [
    {
      id: 'backend', label: 'Backend',
      tasks: [
        { id: 'be1', start: '2026-03-10', end: '2026-03-20', label: 'Auth API', color: 'done', fontSize: 14 },
        { id: 'be2', start: '2026-03-20', end: '2026-04-03', label: 'Payment API', color: 'active', fontSize: 14 },
        { id: 'be3', start: '2026-04-03', end: '2026-04-12', label: 'Notification', color: 'pending', fontSize: 14 },
      ],
    },
    {
      id: 'mobile', label: 'Mobile',
      tasks: [
        { id: 'mb1', start: '2026-03-15', end: '2026-03-28', label: 'UI Shell', color: 'active', fontSize: 14 },
        { id: 'mb2', start: '2026-03-28', end: '2026-04-15', label: 'Core Features', color: 'blue', fontSize: 14 },
        { id: 'mb3', start: '2026-04-15', end: '2026-04-25', label: 'Polish & A11y', color: 'blue', fontSize: 14 },
      ],
    },
    {
      id: 'qa', label: 'QA',
      tasks: [
        { id: 'qa1', start: '2026-03-25', end: '2026-04-08', label: 'Unit Tests', color: 'teal', fontSize: 14 },
        { id: 'qa2', start: '2026-04-08', end: '2026-04-22', label: 'E2E & Perf', color: 'teal', fontSize: 14 },
      ],
    },
    {
      id: 'launch', label: 'Launch',
      tasks: [
        { id: 'la1', start: '2026-04-22', end: '2026-04-30', label: 'Beta', color: 'yellow', fontSize: 14 },
        { id: 'la2', start: '2026-04-30', end: '2026-05-05', label: 'GA Release', color: 'red', fontSize: 14 },
      ],
    },
  ],
  nodes: [],
  edges: [],
  _today: '2026-03-20',
  _legend: [
    { label: 'Done', color: 'done' },
    { label: 'In Progress', color: 'active' },
    { label: 'Dev', color: 'blue' },
    { label: 'Launch', color: 'red' },
  ],
};

// ═══════════════════════════════════════════════════
// GG4: Data Pipeline Migration — group 模式（5 group, 10 tasks）
// 转自 configs/gantt/data-pipeline.json
// ═══════════════════════════════════════════════════
const gg4_data_pipeline = {
  layout: {
    type: 'time', pxPerDay: 10, rowHeight: 38, barHeight: 38,
    rowGap: 44, padX: 60, padY: 80, startY: 80, labelWidth: 130, barPad: 4,
  },
  groups: [
    {
      id: 'infra', label: 'Infra',
      tasks: [
        { id: 'in1', start: '2026-03-03', end: '2026-03-17', label: 'Flink Cluster', color: 'done', fontSize: 14 },
        { id: 'in2', start: '2026-03-17', end: '2026-03-28', label: 'Monitoring', color: 'done', fontSize: 14 },
      ],
    },
    {
      id: 'ingestion', label: 'Ingestion',
      tasks: [
        { id: 'ig1', start: '2026-03-10', end: '2026-03-24', label: 'Kafka Connect', color: 'done', fontSize: 14 },
        { id: 'ig2', start: '2026-03-24', end: '2026-04-07', label: 'Schema Registry', color: 'active', fontSize: 14 },
      ],
    },
    {
      id: 'processing', label: 'Processing',
      tasks: [
        { id: 'pr1', start: '2026-04-01', end: '2026-04-21', label: 'Stream Jobs', color: 'active', fontSize: 14 },
        { id: 'pr2', start: '2026-04-21', end: '2026-05-05', label: 'Batch Backfill', color: 'pending', fontSize: 14 },
      ],
    },
    {
      id: 'validation', label: 'Validation',
      tasks: [
        { id: 'va1', start: '2026-04-14', end: '2026-04-28', label: 'Data Quality', color: 'red', fontSize: 14 },
        { id: 'va2', start: '2026-04-28', end: '2026-05-12', label: 'Reconciliation', color: 'pending', fontSize: 14 },
      ],
    },
    {
      id: 'cutover', label: 'Cutover',
      tasks: [
        { id: 'co1', start: '2026-05-05', end: '2026-05-16', label: 'Shadow Mode', color: 'pending', fontSize: 14 },
        { id: 'co2', start: '2026-05-16', end: '2026-05-23', label: 'Full Switch', color: 'pending', fontSize: 14 },
      ],
    },
  ],
  nodes: [],
  edges: [],
  _today: '2026-04-01',
  _legend: [
    { label: 'Done', color: 'done' },
    { label: 'Active', color: 'active' },
    { label: 'Blocked', color: 'red' },
    { label: 'Pending', color: 'pending' },
  ],
};

// ═══════════════════════════════════════════════════
// GG5: Wallet SDK Migration — group 模式（7 group, 10 tasks）
// 短 bar 拆独立 group：group label = task name，不需要 float label
// ═══════════════════════════════════════════════════
const gg5_wallet_sdk = {
  layout: {
    type: 'time', pxPerDay: 14, rowHeight: 38, barHeight: 38,
    rowGap: 44, padX: 60, padY: 80, startY: 80, labelWidth: 140, barPad: 4,
  },
  groups: [
    {
      id: 'pv1', label: 'createProvider',
      tasks: [
        { id: 'pv1', start: '2026-03-01', end: '2026-03-06', label: 'createProvider', color: 'done', fontSize: 14 },
      ],
    },
    {
      id: 'pv2', label: 'Config Injection',
      tasks: [
        { id: 'pv2', start: '2026-03-06', end: '2026-03-09', label: 'Config Injection', color: 'done', fontSize: 14 },
      ],
    },
    {
      id: 'manager', label: 'Manager',
      tasks: [
        { id: 'mg1', start: '2026-03-09', end: '2026-03-16', label: 'WalletManager', color: 'active', fontSize: 14 },
        { id: 'mg2', start: '2026-03-16', end: '2026-03-21', label: 'KYC Manager', color: 'active', fontSize: 14 },
      ],
    },
    {
      id: 'store', label: 'Store',
      tasks: [
        { id: 'st1', start: '2026-03-21', end: '2026-03-27', label: 'Base Store', color: 'pending', fontSize: 14 },
        { id: 'st2', start: '2026-03-27', end: '2026-04-04', label: 'Biz Store', color: 'pending', fontSize: 14 },
      ],
    },
    {
      id: 'hk1', label: 'useWalletSDK',
      tasks: [
        { id: 'hk1', start: '2026-04-04', end: '2026-04-08', label: 'useWalletSDK', color: 'blue', fontSize: 14 },
      ],
    },
    {
      id: 'hk2', label: 'useAssets/useTx',
      tasks: [
        { id: 'hk2', start: '2026-04-08', end: '2026-04-13', label: 'useAssets/useTx', color: 'blue', fontSize: 14 },
      ],
    },
    {
      id: 'ui', label: 'UI',
      tasks: [
        { id: 'ui1', start: '2026-04-13', end: '2026-04-23', label: 'H5 Pages', color: 'purple', fontSize: 14 },
        { id: 'ui2', start: '2026-04-23', end: '2026-04-30', label: 'Web Components', color: 'purple', fontSize: 14 },
      ],
    },
  ],
  nodes: [],
  edges: [],
  _today: '2026-03-16',
  _legend: [
    { label: 'Done', color: 'done' },
    { label: 'Active', color: 'active' },
    { label: 'Pending', color: 'pending' },
    { label: 'Upcoming', color: 'blue' },
    { label: 'UI', color: 'purple' },
  ],
};

// ═══════════════════════════════════════════════════
// GG6: Sprint with Overlap — group 模式（4 group + milestones）
// 验证 group 模式的碰撞拆行 + milestone
// ═══════════════════════════════════════════════════
const gg6_sprint_overlap = {
  layout: {
    type: 'time', pxPerDay: 18, rowHeight: 38, barHeight: 38,
    rowGap: 44, padX: 60, padY: 80, startY: 80, labelWidth: 120, barPad: 4,
  },
  groups: [
    {
      id: 'design', label: 'Design',
      tasks: [
        { id: 'ds1', start: '2026-03-03', end: '2026-03-18', label: 'UI Design', color: 'blue', fontSize: 14 },
        { id: 'ds2', start: '2026-03-12', end: '2026-03-22', label: 'Prototype', color: 'purple', fontSize: 14 },
      ],
    },
    {
      id: 'dev', label: 'Development',
      tasks: [
        { id: 'dv1', start: '2026-03-15', end: '2026-03-30', label: 'Module A', color: 'green', fontSize: 14 },
        { id: 'dv2', start: '2026-03-25', end: '2026-04-10', label: 'Module B', color: 'green', fontSize: 14 },
      ],
    },
    {
      id: 'qa', label: 'QA',
      tasks: [
        { id: 'qa1', start: '2026-03-28', end: '2026-04-08', label: 'QA Round 1', color: 'orange', fontSize: 14 },
        { id: 'qa2', start: '2026-04-10', end: '2026-04-18', label: 'QA Round 2', color: 'orange', fontSize: 14 },
      ],
    },
  ],
  nodes: [
    { id: 'ms_dd', start: '2026-03-20', type: 'milestone', label: 'Design Done', color: 'purple', fontSize: 10 },
    { id: 'ms_al', start: '2026-04-01', type: 'milestone', label: 'Alpha', color: 'red', fontSize: 10 },
    { id: 'ms_bt', start: '2026-04-15', type: 'milestone', label: 'Beta', color: 'green', fontSize: 10 },
  ],
  edges: [],
  _today: '2026-03-20',
  _legend: [
    { label: 'Design', color: 'blue' },
    { label: 'Dev', color: 'green' },
    { label: 'QA', color: 'orange' },
  ],
};

// ═══════════════════════════════════════════════════
// GG7: Project Timeline — group 模式（转自 t1）
// ═══════════════════════════════════════════════════
const gg7_timeline = {
  layout: {
    type: 'time', pxPerDay: 16, rowHeight: 38, barHeight: 38,
    rowGap: 44, padX: 60, padY: 80, startY: 80, labelWidth: 120, barPad: 4,
  },
  groups: [
    {
      id: 'design', label: 'Design',
      tasks: [
        { id: 'g_design', start: '2026-03-01', end: '2026-03-15', label: 'Design', color: 'purple', fontSize: 14 },
      ],
    },
    {
      id: 'frontend', label: 'Frontend',
      tasks: [
        { id: 'g_frontend', start: '2026-03-10', end: '2026-04-05', label: 'Frontend', color: 'blue', fontSize: 14 },
      ],
    },
    {
      id: 'backend', label: 'Backend',
      tasks: [
        { id: 'g_backend', start: '2026-03-12', end: '2026-04-10', label: 'Backend', color: 'teal', fontSize: 14 },
      ],
    },
    {
      id: 'qa', label: 'QA & Deploy',
      tasks: [
        { id: 'g_testing', start: '2026-04-01', end: '2026-04-15', label: 'Testing', color: 'orange', fontSize: 14 },
        { id: 'g_deploy', start: '2026-04-15', end: '2026-04-18', label: 'Deploy', color: 'green', fontSize: 14 },
      ],
    },
  ],
  nodes: [
    { id: 'ms_review', start: '2026-03-15', type: 'milestone', label: 'Review', color: 'red', fontSize: 10 },
  ],
  edges: [],
  _today: '2026-03-18',
  _legend: [
    { label: 'Design', color: 'purple' },
    { label: 'Dev', color: 'blue' },
    { label: 'QA', color: 'orange' },
    { label: 'Deploy', color: 'green' },
  ],
};

// ═══════════════════════════════════════════════════
// GG8: Sprint Planning — group 模式（转自 t2）
// ═══════════════════════════════════════════════════
const gg8_sprint = {
  layout: {
    type: 'time', pxPerDay: 22, rowHeight: 38, barHeight: 38,
    rowGap: 44, padX: 60, padY: 80, startY: 80, labelWidth: 120, barPad: 4,
  },
  groups: [
    {
      id: 'sprint1', label: 'Sprint 1',
      tasks: [
        { id: 'gs1_plan', start: '2026-03-01', end: '2026-03-03', label: 'Plan', color: 'blue', fontSize: 14 },
        { id: 'gs1_dev', start: '2026-03-03', end: '2026-03-12', label: 'Dev', color: 'teal', fontSize: 14 },
        { id: 'gs1_review', start: '2026-03-12', end: '2026-03-14', label: 'Review', color: 'orange', fontSize: 14 },
      ],
    },
    {
      id: 'sprint2', label: 'Sprint 2',
      tasks: [
        { id: 'gs2_plan', start: '2026-03-14', end: '2026-03-16', label: 'Plan', color: 'blue', fontSize: 14 },
        { id: 'gs2_dev', start: '2026-03-16', end: '2026-03-25', label: 'Dev', color: 'teal', fontSize: 14 },
        { id: 'gs2_review', start: '2026-03-25', end: '2026-03-27', label: 'Review', color: 'orange', fontSize: 14 },
      ],
    },
    {
      id: 'qa', label: 'QA',
      tasks: [
        { id: 'gqa1', start: '2026-03-10', end: '2026-03-16', label: 'QA S1', color: 'green', fontSize: 14 },
        { id: 'gqa2', start: '2026-03-23', end: '2026-03-29', label: 'QA S2', color: 'green', fontSize: 14 },
      ],
    },
  ],
  nodes: [
    { id: 'gms_alpha', start: '2026-03-14', type: 'milestone', label: 'Alpha', color: 'red', fontSize: 10 },
    { id: 'gms_beta', start: '2026-03-27', type: 'milestone', label: 'Beta', color: 'purple', fontSize: 10 },
  ],
  edges: [],
  _today: '2026-03-18',
};

// ═══════════════════════════════════════════════════
// GG9: App Refactor — group 模式 complex（转自 gantt3，subtask 展平）
// ═══════════════════════════════════════════════════
const gg9_app_refactor = {
  layout: {
    type: 'time', pxPerDay: 14, rowHeight: 38, barHeight: 38,
    rowGap: 60, padX: 60, padY: 170, startY: 170, labelWidth: 140, barPad: 4,
  },
  groups: [
    {
      id: 'sdk_core', label: 'SDK Core',
      tasks: [
        { id: 'gs_design', start: '2026-01-06', end: '2026-01-20', label: 'SDK 架构设计', color: 'purple', fontSize: 13 },
        { id: 'gs_core', start: '2026-01-21', end: '2026-02-28', label: 'Core 模块重写', color: 'blue', fontSize: 13 },
        { id: 'gs_test', start: '2026-03-01', end: '2026-03-20', label: '集成测试', color: 'orange', fontSize: 13 },
        { id: 'gs_beta', start: '2026-03-21', end: '2026-04-05', label: 'Beta 验证', color: 'green', fontSize: 13 },
      ],
    },
    {
      id: 'sdk_migrate', label: 'SDK 迁移',
      tasks: [
        { id: 'gs_ci', start: '2026-01-21', end: '2026-02-05', label: 'CI/CD', color: 'teal', fontSize: 13 },
        { id: 'gs_auth', start: '2026-02-01', end: '2026-02-20', label: 'Auth 迁移', color: 'blue', fontSize: 13 },
        { id: 'gs_pay', start: '2026-02-10', end: '2026-03-15', label: 'Payment 迁移', color: 'blue', fontSize: 13 },
        { id: 'gs_doc', start: '2026-02-10', end: '2026-03-10', label: '文档+迁移指南', color: 'teal', fontSize: 13 },
      ],
    },
    {
      id: 'ui_core', label: 'UI 组件库',
      tasks: [
        { id: 'gu_audit', start: '2026-01-06', end: '2026-01-15', label: '组件审计', color: 'purple', fontSize: 13 },
        { id: 'gu_ds', start: '2026-01-16', end: '2026-02-15', label: 'Design System v2', color: 'blue', fontSize: 13 },
        { id: 'gu_migrate', start: '2026-02-16', end: '2026-03-20', label: '业务页面迁移', color: 'blue', fontSize: 13 },
        { id: 'gu_test', start: '2026-03-10', end: '2026-03-31', label: 'Visual Regression', color: 'orange', fontSize: 13 },
      ],
    },
    {
      id: 'ui_sub', label: 'UI 子项',
      tasks: [
        { id: 'gu_token', start: '2026-01-16', end: '2026-01-30', label: 'Tokens', color: 'teal', fontSize: 13 },
        { id: 'gu_a11y', start: '2026-02-01', end: '2026-02-20', label: 'A11y', color: 'teal', fontSize: 13 },
        { id: 'gu_perf', start: '2026-02-21', end: '2026-03-10', label: 'Performance', color: 'teal', fontSize: 13 },
      ],
    },
    {
      id: 'release', label: '灰度发布',
      tasks: [
        { id: 'gr_plan', start: '2026-03-15', end: '2026-03-25', label: '灰度方案设计', color: 'purple', fontSize: 13 },
        { id: 'gr_1p', start: '2026-03-26', end: '2026-04-05', label: '1% 灰度', color: 'green', fontSize: 13 },
        { id: 'gr_10p', start: '2026-04-06', end: '2026-04-15', label: '10% 灰度', color: 'green', fontSize: 13 },
        { id: 'gr_full', start: '2026-04-16', end: '2026-04-30', label: '全量发布', color: 'green', fontSize: 13 },
        { id: 'gr_monitor', start: '2026-04-16', end: '2026-05-15', label: '监控 & 回滚保障', color: 'red', fontSize: 13 },
      ],
    },
  ],
  nodes: [
    { id: 'gms_sdk', start: '2026-03-01', type: 'milestone', label: 'SDK v2 Release', color: 'blue', fontSize: 10 },
    { id: 'gms_ds', start: '2026-02-15', type: 'milestone', label: 'DS v2 发布', color: 'purple', fontSize: 10 },
    { id: 'gms_ga', start: '2026-04-30', type: 'milestone', label: 'GA', color: 'green', fontSize: 10 },
  ],
  edges: [],
  _phases: [
    { start: '2026-01-01', end: '2026-03-01', label: '重构 & 开发', color: 'blue' },
    { start: '2026-03-01', end: '2026-04-01', label: '测试 & Beta', color: 'orange' },
    { start: '2026-04-01', end: '2026-05-15', label: '灰度 & GA', color: 'green' },
  ],
  _columns: [
    { date: '2026-01-01', label: '202601', desc: '架构+核心开发' },
    { date: '2026-02-01', label: '202602', desc: '模块迁移' },
    { date: '2026-03-01', label: '202603', desc: '集成测试' },
    { date: '2026-04-01', label: '202604', desc: '灰度发布' },
    { date: '2026-05-01', label: '202605' },
  ],
  _today: '2026-02-15',
  _legend: [
    { label: '设计', color: 'purple' },
    { label: '开发', color: 'blue' },
    { label: '测试', color: 'orange' },
    { label: '发布', color: 'green' },
    { label: '保障', color: 'red' },
  ],
};

// ═══════════════════════════════════════════════════
// GG10: DB Migration — group 模式（转自 r12）
// ═══════════════════════════════════════════════════
const gg10_db_migration = {
  layout: {
    type: 'time', pxPerDay: 12, rowHeight: 38, barHeight: 38,
    rowGap: 44, padX: 60, padY: 80, startY: 80, labelWidth: 130, barPad: 4,
  },
  groups: [
    {
      id: 'prep', label: 'Preparation',
      tasks: [
        { id: 'gd_audit', start: '2026-04-01', end: '2026-04-15', label: 'Schema Audit', color: 'purple', fontSize: 14 },
        { id: 'gd_plan', start: '2026-04-10', end: '2026-04-25', label: 'Migration Plan', color: 'purple', fontSize: 14 },
      ],
    },
    {
      id: 'dual', label: 'Dual Write',
      tasks: [
        { id: 'gd_dual', start: '2026-04-20', end: '2026-05-20', label: 'Dual Write', color: 'blue', fontSize: 14 },
        { id: 'gd_sync', start: '2026-05-01', end: '2026-05-25', label: 'Data Sync', color: 'teal', fontSize: 14 },
      ],
    },
    {
      id: 'verify', label: 'Verification',
      tasks: [
        { id: 'gd_verify', start: '2026-05-15', end: '2026-06-01', label: 'Data Verification', color: 'orange', fontSize: 13 },
        { id: 'gd_shadow', start: '2026-05-25', end: '2026-06-10', label: 'Shadow Traffic', color: 'orange', fontSize: 13 },
      ],
    },
    {
      id: 'cutover', label: 'Cutover',
      tasks: [
        { id: 'gd_cut', start: '2026-06-08', end: '2026-06-15', label: 'Cutover', color: 'green', fontSize: 14 },
        { id: 'gd_rollback', start: '2026-06-15', end: '2026-06-22', label: 'Rollback Window', color: 'red', fontSize: 13 },
      ],
    },
  ],
  nodes: [
    { id: 'gms_ready', start: '2026-04-25', type: 'milestone', label: 'Ready', color: 'purple', fontSize: 10 },
    { id: 'gms_sync', start: '2026-05-25', type: 'milestone', label: 'Sync Done', color: 'teal', fontSize: 10 },
    { id: 'gms_go', start: '2026-06-10', type: 'milestone', label: 'Go Live', color: 'green', fontSize: 10 },
  ],
  edges: [],
  _today: '2026-04-05',
  _legend: [
    { label: 'Prep', color: 'purple' },
    { label: 'Migration', color: 'blue' },
    { label: 'Verify', color: 'orange' },
    { label: 'Release', color: 'green' },
  ],
};

// ═══════════════════════════════════════════════════
// 新增 Flow Case：填补功能清单缺口
// ═══════════════════════════════════════════════════

// ── 用户注册旅程（hexagon + parallelogram 节点）──
const flow_user_journey = {
  layout: { colGap: 55, rowGap: 60, padX: 50, padY: 40, startY: 60 },
  nodes: [
    { id: 'start',   col: 0, row: 0, type: 'ellipse',        label: 'Start',         color: 'green',  fontSize: 11 },
    { id: 'input',   col: 1, row: 0, type: 'parallelogram',  label: 'User Input',    color: 'blue',   fontSize: 11 },
    { id: 'valid',   col: 2, row: 0, type: 'diamond',        label: 'Valid?',         color: 'orange', fontSize: 10 },
    { id: 'prep',    col: 3, row: 0, type: 'hexagon',        label: 'Prepare Data',  color: 'teal',   fontSize: 11 },
    { id: 'create',  col: 4, row: 0, type: 'rect',           label: 'Create Account', color: 'blue',  fontSize: 11 },
    { id: 'verify',  col: 5, row: 0, type: 'diamond',        label: 'Verify?',       color: 'orange', fontSize: 10 },
    { id: 'welcome', col: 6, row: 0, type: 'rect',           label: 'Welcome Page',  color: 'green',  fontSize: 11 },
    { id: 'end',     col: 7, row: 0, type: 'ellipse',        label: 'Done',          color: 'green',  fontSize: 11 },
    // Error paths
    { id: 'err_input', col: 2, row: 1, type: 'parallelogram', label: 'Show Error',   color: 'red',    fontSize: 11 },
    { id: 'retry',     col: 5, row: 1, type: 'rect',          label: 'Resend Code',  color: 'yellow', fontSize: 11 },
  ],
  edges: [
    { from: 'start', to: 'input' },
    { from: 'input', to: 'valid' },
    { from: 'valid', to: 'prep', label: 'Yes', color: 'green' },
    { from: 'valid', to: 'err_input', label: 'No', color: 'red', fromPort: 'bottom' },
    { from: 'err_input', to: 'input', dashed: true, color: 'red', backEdge: false, fromPort: 'left', toPort: 'bottom' },
    { from: 'prep', to: 'create' },
    { from: 'create', to: 'verify' },
    { from: 'verify', to: 'welcome', label: 'Yes', color: 'green' },
    { from: 'verify', to: 'retry', label: 'No', color: 'orange', fromPort: 'bottom' },
    { from: 'retry', to: 'verify', dashed: true, color: 'orange', backEdge: false, fromPort: 'top', toPort: 'bottom' },
    { from: 'welcome', to: 'end' },
  ],
};

// ── API 调用序列（垂直调用链）──
const flow_api_sequence = {
  layout: { colGap: 70, rowGap: 50, padX: 60, padY: 40, startY: 60 },
  nodes: [
    { id: 'client',   col: 0, row: 0, type: 'rect',     label: 'Client App',   color: 'blue',   fontSize: 12 },
    { id: 'gateway',  col: 0, row: 1, type: 'rect',     label: 'API Gateway',  color: 'orange', fontSize: 12 },
    { id: 'auth',     col: 0, row: 2, type: 'hexagon',  label: 'Auth Check',   color: 'purple', fontSize: 11 },
    { id: 'bff',      col: 0, row: 3, type: 'rect',     label: 'BFF Service',  color: 'teal',   fontSize: 12 },
    { id: 'svc_a',    col: 0, row: 4, type: 'rect',     label: 'Order Service', color: 'blue',  fontSize: 11 },
    { id: 'db',       col: 0, row: 5, type: 'cylinder',  label: 'PostgreSQL',   color: 'gray' },
    // Side services
    { id: 'cache',    col: 1, row: 2, type: 'cylinder',  label: 'Redis Cache',  color: 'red' },
    { id: 'mq',       col: 1, row: 4, type: 'pill',      label: 'order.event',  color: 'red',    fontSize: 10 },
    { id: 'svc_b',    col: 2, row: 4, type: 'rect',      label: 'Notify Service', color: 'yellow', fontSize: 11 },
    { id: 'ext',      col: 1, row: 5, type: 'cloud',     label: 'Payment API',  color: 'orange' },
  ],
  edges: [
    // Main vertical chain
    { from: 'client',  to: 'gateway' },
    { from: 'gateway', to: 'auth' },
    { from: 'auth',    to: 'bff' },
    { from: 'bff',     to: 'svc_a' },
    { from: 'svc_a',   to: 'db' },
    // Side connections
    { from: 'auth',    to: 'cache', dashed: true, color: 'red' },
    { from: 'svc_a',   to: 'mq', color: 'red' },
    { from: 'mq',      to: 'svc_b', color: 'red' },
    { from: 'svc_a',   to: 'ext', dashed: true, color: 'orange' },
  ],
  groups: [
    { type: 'dashed', id: 'infra', cols: [0, 0], rows: [1, 2], label: 'Infrastructure', color: 'orange', opacity: 15 },
    { type: 'dashed', id: 'domain', cols: [0, 2], rows: [4, 5], label: 'Domain Layer', color: 'blue', opacity: 15 },
  ],
};

// ── 客服工单流程（泳道风格 — 客户/客服/系统 三行）──
const flow_ticket_swimlane = {
  layout: { colGap: 55, rowGap: 80, padX: 50, padY: 120, startY: 100 },
  nodes: [
    // Customer lane (row 0)
    { id: 'submit',   col: 0, row: 0, type: 'rect',    label: 'Submit Ticket', color: 'blue',   fontSize: 11 },
    { id: 'wait',     col: 2, row: 0, type: 'rect',    label: 'Wait Reply',    color: 'gray',   fontSize: 11 },
    { id: 'confirm',  col: 4, row: 0, type: 'diamond', label: 'Resolved?',     color: 'orange', fontSize: 10 },
    { id: 'close',    col: 5, row: 0, type: 'ellipse', label: 'Close',         color: 'green',  fontSize: 11 },
    // Agent lane (row 1)
    { id: 'assign',   col: 1, row: 1, type: 'rect',    label: 'Auto Assign',   color: 'purple', fontSize: 11 },
    { id: 'review',   col: 2, row: 1, type: 'rect',    label: 'Review Issue',  color: 'purple', fontSize: 11 },
    { id: 'reply',    col: 3, row: 1, type: 'rect',    label: 'Reply',         color: 'purple', fontSize: 11 },
    { id: 'escalate', col: 4, row: 1, type: 'rect',    label: 'Escalate',      color: 'red',    fontSize: 11 },
    // System lane (row 2)
    { id: 'classify', col: 1, row: 2, type: 'hexagon', label: 'AI Classify',   color: 'teal',   fontSize: 11 },
    { id: 'log',      col: 3, row: 2, type: 'cylinder', label: 'Ticket DB',    color: 'gray' },
    { id: 'notify',   col: 5, row: 2, type: 'rect',    label: 'Send Survey',   color: 'yellow', fontSize: 11 },
  ],
  edges: [
    { from: 'submit',  to: 'assign' },
    { from: 'assign',  to: 'classify', color: 'teal' },
    { from: 'classify', to: 'review', color: 'teal' },
    { from: 'review',  to: 'reply' },
    { from: 'reply',   to: 'wait', fromPort: 'top', toPort: 'bottom' },
    { from: 'reply',   to: 'log', dashed: true, color: 'gray' },
    { from: 'wait',    to: 'confirm' },
    { from: 'confirm', to: 'close', label: 'Yes', color: 'green' },
    { from: 'confirm', to: 'escalate', label: 'No', color: 'red', fromPort: 'bottom' },
    { from: 'escalate', to: 'review', dashed: true, color: 'red', backEdge: false, fromPort: 'bottom', toPort: 'bottom' },
    { from: 'close',   to: 'notify' },
  ],
  groups: [
    { type: 'nodeGroup', id: 'customer', cols: [0, 5], rows: [0, 0], label: 'Customer', color: 'blue' },
    { type: 'nodeGroup', id: 'agent',    cols: [1, 4], rows: [1, 1], label: 'Agent',    color: 'purple' },
    { type: 'nodeGroup', id: 'system',   cols: [1, 5], rows: [2, 2], label: 'System',   color: 'teal' },
  ],
};

// ── 数据处理管道（parallelogram I/O + hexagon 处理）──
const flow_data_pipeline = {
  layout: { colGap: 55, rowGap: 55, padX: 50, padY: 40, startY: 60 },
  nodes: [
    { id: 'input_csv',  col: 0, row: 0, type: 'parallelogram', label: 'CSV Upload',   color: 'blue',   fontSize: 11 },
    { id: 'input_api',  col: 0, row: 1, type: 'parallelogram', label: 'API Fetch',    color: 'blue',   fontSize: 11 },
    { id: 'input_db',   col: 0, row: 2, type: 'parallelogram', label: 'DB Query',     color: 'blue',   fontSize: 11 },
    { id: 'merge',      col: 1, row: 1, type: 'hexagon',       label: 'Merge',        color: 'teal',   fontSize: 12 },
    { id: 'clean',      col: 2, row: 1, type: 'hexagon',       label: 'Clean',        color: 'orange', fontSize: 12 },
    { id: 'validate',   col: 3, row: 1, type: 'diamond',       label: 'Valid?',       color: 'orange', fontSize: 10 },
    { id: 'transform',  col: 4, row: 1, type: 'hexagon',       label: 'Transform',    color: 'green',  fontSize: 12 },
    { id: 'output_dw',  col: 5, row: 0, type: 'cylinder',      label: 'Data Warehouse', color: 'purple' },
    { id: 'output_rpt', col: 5, row: 1, type: 'parallelogram', label: 'Report',       color: 'green',  fontSize: 11 },
    { id: 'output_api', col: 5, row: 2, type: 'parallelogram', label: 'API Output',   color: 'green',  fontSize: 11 },
    { id: 'reject',     col: 3, row: 2, type: 'rect',          label: 'Reject Log',   color: 'red',    fontSize: 11 },
  ],
  edges: [
    { from: 'input_csv', to: 'merge' },
    { from: 'input_api', to: 'merge' },
    { from: 'input_db',  to: 'merge' },
    { from: 'merge',     to: 'clean' },
    { from: 'clean',     to: 'validate' },
    { from: 'validate',  to: 'transform', label: 'Yes', color: 'green' },
    { from: 'validate',  to: 'reject', label: 'No', color: 'red', fromPort: 'bottom' },
    { from: 'transform', to: 'output_dw' },
    { from: 'transform', to: 'output_rpt' },
    { from: 'transform', to: 'output_api' },
  ],
  groups: [
    { type: 'dashed', id: 'inputs',  cols: [0, 0], rows: [0, 2], label: 'Data Sources',  color: 'blue', opacity: 15 },
    { type: 'dashed', id: 'process', cols: [1, 4], rows: [1, 2], label: 'Processing',     color: 'orange', opacity: 15 },
    { type: 'dashed', id: 'outputs', cols: [5, 5], rows: [0, 2], label: 'Outputs',        color: 'green', opacity: 15 },
  ],
};

// ═══════════════════════════════════════════════════
// 输出 + 验证
// ═══════════════════════════════════════════════════

const tests = [
  // ── L1: 基础直线 ──
  { name: 'route-L1-straight',  title: 'L1: Straight', subtitle: '2 nodes horizontal', config: L1_straight },
  { name: 'route-L1-vertical',  title: 'L1: Vertical', subtitle: '2 nodes vertical', config: L1_vertical },
  { name: 'route-L1-diagonal',  title: 'L1: Diagonal', subtitle: '2 nodes L-bend', config: L1_diagonal },
  // ── L2: 分支/汇合 ──
  { name: 'route-L2-fanout',    title: 'L2: Fan-out', subtitle: '1→2 split', config: L2_fanout },
  { name: 'route-L2-fanin',     title: 'L2: Fan-in',  subtitle: '2→1 merge', config: L2_fanin },
  { name: 'route-L2-diamond',   title: 'L2: Diamond',  subtitle: 'decision branch', config: L2_diamond },
  // ── L3: 回退/复杂分支 ──
  { name: 'route-L3-backedge',  title: 'L3: Back-edge', subtitle: 'retry loop', config: L3_backedge },
  { name: 'route-L3-fanout3',   title: 'L3: Fan-out 3', subtitle: '1→3 + group + merge', config: L3_fanout3 },
  // Flow
  { name: 'flow-payment',       title: 'Payment Flow',               subtitle: 'auto-layout', config: f1_config },
  { name: 'flow-cicd',          title: 'CI/CD Pipeline',             subtitle: 'auto-layout', config: f2_config },
  { name: 'flow-ecommerce',     title: 'E-Commerce Order Lifecycle', subtitle: 'auto-layout', config: f4_config },
  { name: 'flow-microservice',  title: 'Microservice Architecture',  subtitle: 'auto-layout', config: f5_config },
  { name: 'flow-approval',      title: 'Approval Workflow',          subtitle: 'auto-layout', config: f7_config, spec: f7_spec },
  { name: 'flow-etl',           title: 'ETL Data Pipeline',          subtitle: 'auto-layout', config: f8_config },
  { name: 'flow-event-driven',  title: 'Event-Driven Architecture',  subtitle: 'auto-layout', config: f9_config },
  { name: 'flow-release',       title: 'Release Pipeline',           subtitle: 'auto-layout', config: f10_config },
  // Grid
  { name: 'grid-roadmap',       title: 'Product Roadmap',            subtitle: 'grid matrix', config: g1_config },
  { name: 'arch-layered',       title: 'Layered Architecture',       subtitle: 'place() + route()', config: g3_config },
  // Gantt
  { name: 'gantt-timeline',     title: 'Project Timeline',           subtitle: 'simple gantt', config: t1_config },
  { name: 'gantt-sprint',       title: 'Sprint Planning',            subtitle: 'simple gantt + milestones', config: t2_config },
  { name: 'gantt-product-launch', title: 'Product Launch Plan',      subtitle: 'complex gantt', config: gantt1_config },
  { name: 'gantt-xfund',        title: 'X-Fund 项目排期',            subtitle: '前置→一期→二期', config: gantt2_config },
  { name: 'gantt-app-refactor', title: 'App Refactor Migration',     subtitle: 'SDK+UI+Release', config: gantt3_config },
  { name: 'gantt-app-refactor-dark', title: 'App Refactor Migration', subtitle: 'SDK+UI+Release (dark)', config: { ...gantt3_config, _theme: 'dark' } },
  // Bar
  { name: 'bar-framework',      title: 'Framework Popularity',       subtitle: 'barPlace', config: b1_config },
  // Tree
  { name: 'tree-webdev',        title: 'Web Development',            subtitle: 'treePlace', config: tr1_config },
  // Free
  { name: 'profile-developer',  title: 'Developer Profile',          subtitle: 'freePlace + 5 sections', config: fr1_config },
  // ── 压力测试 ──
  { name: 'flow-wide-fanout',   title: 'Wide Fan-out (1→6→1)',       subtitle: 'pressure test', config: p1_wide_fanout },
  { name: 'flow-deep-chain',    title: 'Deep Chain (8-level + retry)', subtitle: 'pressure test', config: p2_deep_chain },
  { name: 'flow-cross-group',   title: 'Cross-Group Routing',        subtitle: 'pressure test', config: p3_cross_group },
  { name: 'gantt-dense',        title: 'Dense Timeline (23 bars)',   subtitle: 'pressure test', config: p4_dense_gantt },
  { name: 'gantt-mixed',        title: 'Mixed Gantt (sub+ms)',       subtitle: 'pressure test', config: p5_mixed_gantt },
  // ── 随机生成 ──
  { name: 'flow-state-machine', title: 'State Machine',              subtitle: 'random gen', config: r1_state_machine },
  { name: 'flow-nested-groups', title: 'Nested Groups',              subtitle: 'random gen', config: r2_nested_groups },
  { name: 'flow-horizontal',    title: 'Horizontal Pipeline',        subtitle: 'random gen', config: r3_horizontal },
  { name: 'gantt-overlap',      title: 'Sprint with Overlap',        subtitle: 'random gen', config: r4_gantt_overlap },
  // ── 新增 10 个随机 case ──
  { name: 'flow-oauth',         title: 'OAuth2 Authentication',      subtitle: 'random gen', config: r5_oauth },
  { name: 'arch-hexagonal',     title: 'Hexagonal Architecture',     subtitle: 'random gen', config: r6_hexagonal },
  { name: 'bar-api-latency',    title: 'API P99 Latency (ms)',       subtitle: 'random gen', config: r10_latency_bar },
  { name: 'flow-saga',          title: 'Order Saga Pattern',         subtitle: 'random gen', config: r11_saga },
  { name: 'gantt-db-migration', title: 'Database Migration',         subtitle: 'random gen', config: r12_db_migration },
  { name: 'flow-bluegreen',     title: 'Blue-Green Deployment',      subtitle: 'random gen', config: r13_bluegreen },
  // ── Gantt Group 模式 ──
  { name: 'gantt-group-xfund', title: 'X-Fund 项目排期',             subtitle: 'group mode', config: gg1_xfund },
  { name: 'gantt-group-frontend', title: 'Frontend Redesign',       subtitle: 'group mode simple', config: gg2_frontend },
  { name: 'gantt-group-app-launch', title: 'App Launch Plan',       subtitle: 'group mode (4 groups)', config: gg3_app_launch },
  { name: 'gantt-group-data-pipeline', title: 'Data Pipeline Migration', subtitle: 'group mode (5 groups)', config: gg4_data_pipeline },
  { name: 'gantt-group-wallet-sdk', title: 'Wallet SDK Migration',  subtitle: 'group mode (7 groups)', config: gg5_wallet_sdk },
  { name: 'gantt-group-sprint-overlap', title: 'Sprint with Overlap', subtitle: 'group mode (collision test)', config: gg6_sprint_overlap },
  { name: 'gantt-group-timeline', title: 'Project Timeline',        subtitle: 'group mode (simple)', config: gg7_timeline },
  { name: 'gantt-group-sprint', title: 'Sprint Planning',           subtitle: 'group mode + milestones', config: gg8_sprint },
  { name: 'gantt-group-app-refactor', title: 'App Refactor Migration', subtitle: 'group mode complex (5 groups)', config: gg9_app_refactor },
  { name: 'gantt-group-db-migration', title: 'Database Migration',  subtitle: 'group mode + milestones', config: gg10_db_migration },
  { name: 'flow-error-cascade', title: 'Error Handling Cascade',     subtitle: 'random gen', config: r7_error_cascade },
  // ── 新增 Flow Case（填补功能清单缺口） ──
  { name: 'flow-user-journey',    title: 'User Registration Journey',  subtitle: 'hexagon + parallelogram', config: flow_user_journey },
  { name: 'flow-api-sequence',    title: 'API Call Sequence',          subtitle: 'vertical chain + side services', config: flow_api_sequence },
  { name: 'flow-ticket-swimlane', title: 'Support Ticket Swimlane',   subtitle: 'customer / agent / system', config: flow_ticket_swimlane },
  { name: 'flow-data-pipeline',   title: 'Data Processing Pipeline',  subtitle: 'parallelogram I/O + hexagon', config: flow_data_pipeline },
  { name: 'grid-skill-matrix',  title: 'Team Skill Matrix',          subtitle: 'random gen', config: r8_skill_matrix },
  { name: 'tree-design-system', title: 'Design System',              subtitle: 'random gen', config: r9_design_tree },
  { name: 'profile-project',    title: 'Project Overview',           subtitle: 'random gen', config: r14_project_profile },
  // ── Color Theme 展示（layout engine × 配色主题）──
  { name: 'theme-flow-gruvbox',     title: 'Payment Flow',            subtitle: 'colorTheme: gruvbox',     config: { ...f1_config, _colorTheme: 'gruvbox' } },
  { name: 'theme-flow-tokyo-night', title: 'Payment Flow',            subtitle: 'colorTheme: tokyo-night', config: { ...f1_config, _colorTheme: 'tokyo-night' } },
  { name: 'theme-flow-okabe-ito',   title: 'Payment Flow',            subtitle: 'colorTheme: okabe-ito',   config: { ...f1_config, _colorTheme: 'okabe-ito' } },
  { name: 'theme-flow-dracula',     title: 'Payment Flow',            subtitle: 'colorTheme: dracula',     config: { ...f1_config, _colorTheme: 'dracula' } },
  { name: 'theme-flow-nord',        title: 'Payment Flow',            subtitle: 'colorTheme: nord',        config: { ...f1_config, _colorTheme: 'nord' } },
  { name: 'theme-flow-catppuccin',  title: 'Payment Flow',            subtitle: 'colorTheme: catppuccin',  config: { ...f1_config, _colorTheme: 'catppuccin' } },
  { name: 'theme-flow-pastel',      title: 'Payment Flow',            subtitle: 'colorTheme: pastel',      config: { ...f1_config, _colorTheme: 'pastel' } },
  { name: 'theme-flow-solarized',   title: 'Payment Flow',            subtitle: 'colorTheme: solarized',   config: { ...f1_config, _colorTheme: 'solarized' } },
  { name: 'theme-flow-flexoki',     title: 'Payment Flow',            subtitle: 'colorTheme: flexoki',     config: { ...f1_config, _colorTheme: 'flexoki' } },
  { name: 'theme-flow-earth',       title: 'Payment Flow',            subtitle: 'colorTheme: earth',       config: { ...f1_config, _colorTheme: 'earth' } },
  { name: 'theme-micro-tokyo-night', title: 'Microservice Architecture', subtitle: 'colorTheme: tokyo-night', config: { ...f5_config, _colorTheme: 'tokyo-night' } },
  { name: 'theme-gantt-gruvbox',    title: 'Product Launch Plan',     subtitle: 'colorTheme: gruvbox',     config: { ...gantt1_config, _colorTheme: 'gruvbox' } },
  { name: 'theme-bar-okabe-ito',    title: 'Framework Popularity',    subtitle: 'colorTheme: okabe-ito',   config: { ...b1_config, _colorTheme: 'okabe-ito' } },
  { name: 'theme-tree-nord',        title: 'Web Development',         subtitle: 'colorTheme: nord',        config: { ...tr1_config, _colorTheme: 'nord' } },
  { name: 'theme-profile-catppuccin', title: 'Developer Profile',     subtitle: 'colorTheme: catppuccin',  config: { ...fr1_config, _colorTheme: 'catppuccin' } },
];

let totalIssues = 0;

tests.forEach(({ name, title, subtitle, config, spec }) => {
  // ── Config 约束验证（生成前拦截）──
  const configIssues = validateConfig(config);
  if (configIssues.length > 0) {
    console.error(`  ⚠️  ${name}: ${configIssues.length} config issues`);
    configIssues.forEach(ci => console.error(`     [${ci.rule}] ${ci.message} → ${ci.fix}`));
    totalIssues += configIssues.length;
  }

  // ── Routing spec 验证 ──
  if (spec) {
    const result = layout(config);
    const issues = validateRouting(result, spec);
    if (issues.length > 0) {
      console.error(`  ❌ ${name}: ${issues.length} routing issues`);
      issues.forEach(iss => console.error(`     - ${iss}`));
      totalIssues += issues.length;
    } else {
      console.log(`  ✅ ${name}: routing OK`);
    }
  }

  // ── 生成 .excalidraw（即使有 config issue 也生成，方便调试）──
  const data = buildFromLayout(name, title, subtitle, config);
  const outPath = path.join(OUTDIR, `${name}.excalidraw`);
  fs.writeFileSync(outPath, JSON.stringify(data, null, 2));
  console.log(`  ${name}: ${data.elements.length} elements`);
});

if (totalIssues > 0) {
  console.error(`\n⚠️  Total routing issues: ${totalIssues}`);
} else {
  console.log(`\n✅ All routing specs passed`);
}
