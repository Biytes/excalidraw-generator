/**
 * Excalidraw Organic Engine — 自然化处理层
 *
 * 让程序化生成的图表有"手画的自然感"。
 * 所有函数都是纯函数（输入 → 输出），不修改原始元素。
 *
 * 通过 config.organic 启用：
 *   { "organic": { "jitter": 4, "sizeJitter": 0.1, "roughnessVar": 0.3, "angleJitter": 2 } }
 *
 * 用法：
 *   const { applyOrganic } = require('./organic');
 *   const elements = [...]; // 程序化生成的元素
 *   const naturalElements = applyOrganic(elements, config.organic);
 */

// 可复现的随机数生成器（基于 seed，确保同一 config 生成一致结果）
function seededRandom(seed) {
  let s = seed;
  return function () {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * 位置偏移 — 每个元素的 x/y 加一点随机偏移
 *
 * @param {number} value - 原始值
 * @param {number} amount - 最大偏移量（±amount px）
 * @param {Function} rng - 随机数生成器
 * @returns {number}
 */
function jitter(value, amount, rng) {
  if (!amount) return value;
  return value + (rng() - 0.5) * amount * 2;
}

/**
 * 尺寸微变 — 宽高加一点随机缩放
 *
 * @param {number} value - 原始尺寸
 * @param {number} ratio - 最大变化比例（如 0.1 = ±10%）
 * @param {Function} rng - 随机数生成器
 * @returns {number}
 */
function sizeJitter(value, ratio, rng) {
  if (!ratio) return value;
  const factor = 1 + (rng() - 0.5) * ratio * 2;
  return Math.round(value * factor);
}

/**
 * 粗糙度微变 — roughness 在基础值上加随机偏移
 *
 * @param {number} base - 基础 roughness
 * @param {number} range - 偏移范围
 * @param {Function} rng - 随机数生成器
 * @returns {number}
 */
function roughnessVar(base, range, rng) {
  if (!range) return base;
  return Math.max(0, base + (rng() - 0.5) * range * 2);
}

/**
 * 角度微转 — 给元素加一点随机旋转角度
 *
 * @param {number} amount - 最大角度（度）
 * @param {Function} rng - 随机数生成器
 * @returns {number} 弧度值
 */
function angleJitter(amount, rng) {
  if (!amount) return 0;
  const degrees = (rng() - 0.5) * amount * 2;
  return (degrees * Math.PI) / 180;
}

/**
 * 对一组 Excalidraw 元素应用自然化处理
 *
 * @param {Array} elements - Excalidraw 元素数组
 * @param {object} organic - 自然化配置
 * @param {number} [organic.jitter=0] - 位置偏移量（px）
 * @param {number} [organic.sizeJitter=0] - 尺寸变化比例（0-1）
 * @param {number} [organic.roughnessVar=0] - roughness 偏移范围
 * @param {number} [organic.angleJitter=0] - 最大旋转角度（度）
 * @param {number} [organic.seed=42] - 随机种子（确保可复现）
 * @param {string[]} [organic.exclude=[]] - 排除的元素类型（如 ['text'] 不抖文字）
 * @returns {Array} 新的元素数组（不修改原数组）
 */
function applyOrganic(elements, organic) {
  if (!organic) return elements;

  const opts = {
    jitter: organic.jitter || 0,
    sizeJitter: organic.sizeJitter || 0,
    roughnessVar: organic.roughnessVar || 0,
    angleJitter: organic.angleJitter || 0,
    seed: organic.seed || 42,
    exclude: new Set(organic.exclude || []),
  };

  // 没有任何效果时直接返回
  if (!opts.jitter && !opts.sizeJitter && !opts.roughnessVar && !opts.angleJitter) {
    return elements;
  }

  const rng = seededRandom(opts.seed);

  return elements.map(el => {
    // 排除指定类型
    if (opts.exclude.has(el.type)) return el;

    const patched = { ...el };

    // 位置偏移（所有元素）
    if (opts.jitter) {
      patched.x = jitter(el.x, opts.jitter, rng);
      patched.y = jitter(el.y, opts.jitter, rng);
    }

    // 尺寸微变（只对有 width/height 的形状）
    if (opts.sizeJitter && el.width !== undefined && el.type !== 'text') {
      patched.width = sizeJitter(el.width, opts.sizeJitter, rng);
      patched.height = sizeJitter(el.height, opts.sizeJitter, rng);
    }

    // 粗糙度微变（只对有 roughness 的形状）
    if (opts.roughnessVar && el.roughness !== undefined && el.roughness > 0) {
      patched.roughness = roughnessVar(el.roughness, opts.roughnessVar, rng);
    }

    // 角度微转（只对形状，不对线条和箭头）
    if (opts.angleJitter && !['line', 'arrow', 'text'].includes(el.type)) {
      patched.angle = (el.angle || 0) + angleJitter(opts.angleJitter, rng);
    }

    return patched;
  });
}

module.exports = {
  applyOrganic,
  // 底层工具也导出，供高级用法
  seededRandom,
  jitter,
  sizeJitter,
  roughnessVar,
  angleJitter,
};
