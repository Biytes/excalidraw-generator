/**
 * Node Type Registry — 节点类型注册表
 *
 * 每个 type 文件包含：
 *   measure(node)              → { w, h }           布局阶段
 *   render(node)               → [elements]          渲染阶段
 *   getPort(node, side, gap)   → { x, y }            路由端口（可选）
 *   portSides                  → ['top',...]          可用端口方向（可选）
 *   portSpreadRange(node,side) → number               fan-out 分散范围（可选）
 *   obstaclePad                → number               A* 避障距离（可选）
 */

const types = {
  rect:          require('./rect'),
  diamond:       require('./diamond'),
  ellipse:       require('./ellipse'),
  hexagon:       require('./hexagon'),
  parallelogram: require('./parallelogram'),
  pill:          require('./pill'),
  milestone:     require('./milestone'),
  cylinder:      require('./cylinder'),
  cloud:         require('./cloud'),
  card:          require('./card'),
};

// ── 默认实现 ──

const DEFAULT_PORT_SIDES = ['top', 'bottom', 'left', 'right'];
const DEFAULT_OBSTACLE_PAD = 10;

function defaultGetPort(node, side, gap = 8) {
  const { x, y, w, h } = node;
  switch (side) {
    case 'top':    return { x: x + w / 2, y: y - gap };
    case 'bottom': return { x: x + w / 2, y: y + h + gap };
    case 'left':   return { x: x - gap,         y: y + h / 2 };
    case 'right':  return { x: x + w + gap,     y: y + h / 2 };
    default:       return { x: x + w / 2, y: y + h + gap };
  }
}

// ── 统一分发 ──

function getNodeType(name) {
  return types[name] || types.rect;
}

function measure(node) {
  const t = getNodeType(node.type);
  const { w, h } = t.measure(node);
  const isDiamond = node.type === 'diamond' || node.type === 'milestone';
  const minW = isDiamond ? 90 : 80;
  const minH = isDiamond ? 60 : 36;
  return {
    w: node.w || Math.max(Math.round(w), minW),
    h: node.h || Math.max(Math.round(h), minH),
  };
}

function render(node) {
  return getNodeType(node.type).render(node);
}

function getPort(node, side, gap) {
  const t = getNodeType(node.type);
  return (t.getPort || defaultGetPort)(node, side, gap);
}

function getPortSides(node) {
  const t = getNodeType(node.type);
  return t.portSides || DEFAULT_PORT_SIDES;
}

function getPortSpreadRange(node, side) {
  const t = getNodeType(node.type);
  if (t.portSpreadRange) return t.portSpreadRange(node, side);
  return (side === 'top' || side === 'bottom') ? node.w : node.h;
}

function getObstaclePad(node) {
  const t = getNodeType(node.type);
  return t.obstaclePad ?? DEFAULT_OBSTACLE_PAD;
}

module.exports = {
  measure,
  render,
  getPort,
  getPortSides,
  getPortSpreadRange,
  getObstaclePad,
  getNodeType,
  // 暴露默认实现，方便 type 复用
  defaultGetPort,
  DEFAULT_OBSTACLE_PAD,
};
