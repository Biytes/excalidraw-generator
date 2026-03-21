/**
 * Config 入口校验 — 每个 generator 的必填字段 + 值域规则
 *
 * 用法：
 *   const { validateConfig } = require('./validate');
 *   const errors = validateConfig('gantt', config);
 *   if (errors.length) throw new Error(errors.join('\n'));
 */

// ─── 预设值域 ───
const VALID_COLORS = ['blue','green','orange','purple','teal','red','yellow','gray','done','active','pending'];
const VALID_STYLES = ['sketch', 'formal'];
const VALID_THEMES = ['light', 'dark'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// 配色主题名（延迟加载避免循环依赖）
let _paletteNames = null;
function getPaletteNames() {
  if (!_paletteNames) {
    _paletteNames = require('./palettes').PALETTE_NAMES;
  }
  return _paletteNames;
}

// ─── 工具函数 ───
function fuzzyMatch(input, list) {
  if (!input || typeof input !== 'string') return null;
  const lower = input.toLowerCase();
  // 精确匹配
  if (list.includes(lower)) return null;
  // 编辑距离 1 的建议
  for (const item of list) {
    if (Math.abs(item.length - lower.length) > 2) continue;
    let diff = 0;
    for (let i = 0; i < Math.max(item.length, lower.length); i++) {
      if (item[i] !== lower[i]) diff++;
    }
    if (diff <= 2) return item;
  }
  return null;
}

function checkColor(value, path, errors) {
  if (value === undefined) return;
  if (typeof value !== 'string') { errors.push(`${path}: color 必须是字符串`); return; }
  if (!VALID_COLORS.includes(value)) {
    const suggest = fuzzyMatch(value, VALID_COLORS);
    errors.push(`${path}: color "${value}" 不在预设列表中${suggest ? ` (是不是 "${suggest}"?)` : `，可选: ${VALID_COLORS.join(', ')}`}`);
  }
}

function checkDate(value, path, errors) {
  if (value === undefined) return;
  if (typeof value !== 'string') { errors.push(`${path}: 日期必须是字符串`); return; }
  if (!DATE_RE.test(value)) {
    errors.push(`${path}: 日期格式应为 YYYY-MM-DD，当前值 "${value}"`);
  }
}

function required(obj, field, path, errors, type) {
  if (obj[field] === undefined || obj[field] === null) {
    errors.push(`${path} 缺少必填字段 "${field}"`);
    return false;
  }
  if (type === 'array' && !Array.isArray(obj[field])) {
    errors.push(`${path}.${field} 应为数组`);
    return false;
  }
  if (type === 'string' && typeof obj[field] !== 'string') {
    errors.push(`${path}.${field} 应为字符串`);
    return false;
  }
  if (type === 'number' && typeof obj[field] !== 'number') {
    errors.push(`${path}.${field} 应为数字`);
    return false;
  }
  if (type === 'object' && typeof obj[field] !== 'object') {
    errors.push(`${path}.${field} 应为对象`);
    return false;
  }
  return true;
}

// ─── 通用校验 ───
function validateCommon(config, errors) {
  if (config.style !== undefined && !VALID_STYLES.includes(config.style)) {
    const suggest = fuzzyMatch(config.style, VALID_STYLES);
    errors.push(`style "${config.style}" 无效${suggest ? ` (是不是 "${suggest}"?)` : `，可选: ${VALID_STYLES.join(', ')}`}`);
  }
  if (config.theme !== undefined && !VALID_THEMES.includes(config.theme)) {
    errors.push(`theme "${config.theme}" 无效，可选: ${VALID_THEMES.join(', ')}`);
  }
  if (config.layout !== undefined && typeof config.layout !== 'object') {
    errors.push(`layout 应为对象`);
  }
  if (config.colorTheme !== undefined) {
    const names = getPaletteNames();
    if (!names.includes(config.colorTheme)) {
      const suggest = fuzzyMatch(config.colorTheme, names);
      errors.push(`colorTheme "${config.colorTheme}" 无效${suggest ? ` (是不是 "${suggest}"?)` : `，可选: ${names.join(', ')}`}`);
    }
  }
}

// ─── 各 generator 校验规则 ───

const RULES = {
  gantt(config, errors) {
    if (!required(config, 'groups', 'config', errors, 'array')) return;
    if (config.groups.length === 0) errors.push('config.groups 不能为空数组');
    config.groups.forEach((g, gi) => {
      const gp = `groups[${gi}]`;
      if (!required(g, 'tasks', gp, errors, 'array')) return;
      if (g.tasks.length === 0) errors.push(`${gp}.tasks 不能为空数组`);
      g.tasks.forEach((t, ti) => {
        const tp = `${gp}.tasks[${ti}]`;
        required(t, 'name', tp, errors, 'string');
        if (required(t, 'start', tp, errors, 'string')) checkDate(t.start, `${tp}.start`, errors);
        if (required(t, 'end', tp, errors, 'string')) checkDate(t.end, `${tp}.end`, errors);
        checkColor(t.status, `${tp}.status`, errors);
        checkColor(t.color, `${tp}.color`, errors);
      });
      if (g.subtasks) {
        g.subtasks.forEach((t, ti) => {
          const tp = `${gp}.subtasks[${ti}]`;
          required(t, 'name', tp, errors, 'string');
          if (required(t, 'start', tp, errors, 'string')) checkDate(t.start, `${tp}.start`, errors);
          if (required(t, 'end', tp, errors, 'string')) checkDate(t.end, `${tp}.end`, errors);
        });
      }
    });
    if (config.dependencies) {
      config.dependencies.forEach((d, di) => {
        const dp = `dependencies[${di}]`;
        required(d, 'from', dp, errors, 'string');
        required(d, 'to', dp, errors, 'string');
      });
    }
    if (config.today) checkDate(config.today, 'today', errors);
    if (config.timeRange) {
      if (!Array.isArray(config.timeRange) || config.timeRange.length !== 2) {
        errors.push('timeRange 应为 [start, end] 格式的数组');
      } else {
        checkDate(config.timeRange[0], 'timeRange[0]', errors);
        checkDate(config.timeRange[1], 'timeRange[1]', errors);
      }
    }
    if (config.phases) {
      config.phases.forEach((p, i) => {
        required(p, 'name', `phases[${i}]`, errors, 'string');
        checkColor(p.color, `phases[${i}].color`, errors);
      });
    }
  },

  flowchart(config, errors) {
    if (!required(config, 'nodes', 'config', errors, 'array')) return;
    if (!required(config, 'edges', 'config', errors, 'array')) return;
    const ids = new Set();
    config.nodes.forEach((n, ni) => {
      const np = `nodes[${ni}]`;
      if (required(n, 'id', np, errors, 'string')) {
        if (ids.has(n.id)) errors.push(`${np}.id "${n.id}" 重复，id 必须唯一`);
        ids.add(n.id);
      }
      if (!n.label && !n.text) errors.push(`${np} 缺少 label 或 text`);
      checkColor(n.color, `${np}.color`, errors);
    });
    config.edges.forEach((e, ei) => {
      const ep = `edges[${ei}]`;
      if (required(e, 'from', ep, errors, 'string')) {
        if (!ids.has(e.from)) errors.push(`${ep}.from "${e.from}" 引用了不存在的 node id`);
      }
      if (required(e, 'to', ep, errors, 'string')) {
        if (!ids.has(e.to)) errors.push(`${ep}.to "${e.to}" 引用了不存在的 node id`);
      }
    });
  },

  barchart(config, errors) {
    if (!required(config, 'data', 'config', errors, 'array')) return;
    if (config.data.length === 0) errors.push('config.data 不能为空数组');
    config.data.forEach((d, di) => {
      const dp = `data[${di}]`;
      required(d, 'label', dp, errors, 'string');
      if (required(d, 'value', dp, errors, 'number')) {
        if (isNaN(d.value) || !isFinite(d.value)) errors.push(`${dp}.value 必须是有限数字`);
      }
      checkColor(d.color, `${dp}.color`, errors);
    });
    checkColor(config.barColor, 'barColor', errors);
  },

  mindmap(config, errors) {
    if (!required(config, 'root', 'config', errors, 'object')) return;
    required(config.root, 'text', 'root', errors, 'string');
    function checkNode(node, path) {
      if (node.children !== undefined) {
        if (!Array.isArray(node.children)) {
          errors.push(`${path}.children 应为数组`);
        } else {
          node.children.forEach((c, ci) => {
            required(c, 'text', `${path}.children[${ci}]`, errors, 'string');
            checkNode(c, `${path}.children[${ci}]`);
          });
        }
      }
    }
    checkNode(config.root, 'root');
  },

  timeline(config, errors) {
    if (!required(config, 'phases', 'config', errors, 'array')) return;
    if (config.phases.length === 0) errors.push('config.phases 不能为空数组');
    config.phases.forEach((p, i) => {
      required(p, 'name', `phases[${i}]`, errors, 'string');
      checkColor(p.color, `phases[${i}].color`, errors);
      if (p.side !== undefined && !['top', 'bottom'].includes(p.side)) {
        errors.push(`phases[${i}].side 应为 "top" 或 "bottom"`);
      }
    });
  },

  layered(config, errors) {
    if (!required(config, 'layers', 'config', errors, 'array')) return;
    if (config.layers.length === 0) errors.push('config.layers 不能为空数组');
    config.layers.forEach((l, li) => {
      const lp = `layers[${li}]`;
      required(l, 'name', lp, errors, 'string');
      if (!l.items && !l.sublayers) errors.push(`${lp} 需要 items 或 sublayers`);
      checkColor(l.color, `${lp}.color`, errors);
    });
  },

  milestone(config, errors) {
    if (!required(config, 'items', 'config', errors, 'array')) return;
    if (config.items.length === 0) errors.push('config.items 不能为空数组');
    config.items.forEach((item, i) => {
      const ip = `items[${i}]`;
      if (!item.label && !item.name) errors.push(`${ip} 缺少 label 或 name`);
      checkColor(item.color, `${ip}.color`, errors);
    });
  },

  stepper(config, errors) {
    if (!required(config, 'steps', 'config', errors, 'array')) return;
    if (config.steps.length === 0) errors.push('config.steps 不能为空数组');
    config.steps.forEach((s, i) => {
      const sp = `steps[${i}]`;
      if (!s.label && !s.title) errors.push(`${sp} 缺少 label 或 title`);
      checkColor(s.color, `${sp}.color`, errors);
    });
  },

  cardgrid(config, errors) {
    if (!required(config, 'cards', 'config', errors, 'array')) return;
    if (config.cards.length === 0) errors.push('config.cards 不能为空数组');
    config.cards.forEach((c, i) => {
      required(c, 'title', `cards[${i}]`, errors, 'string');
      checkColor(c.color, `cards[${i}].color`, errors);
    });
    if (config.columns !== undefined && typeof config.columns !== 'number') {
      errors.push('columns 应为数字');
    }
  },

  matrix(config, errors) {
    if (!required(config, 'quadrants', 'config', errors, 'array')) return;
    if (config.quadrants.length !== 4) {
      errors.push(`quadrants 应为 4 个象限，当前 ${config.quadrants.length} 个`);
    }
    config.quadrants.forEach((q, i) => {
      required(q, 'title', `quadrants[${i}]`, errors, 'string');
      checkColor(q.color, `quadrants[${i}].color`, errors);
    });
  },

  table(config, errors) {
    if (!required(config, 'headers', 'config', errors, 'array')) return;
    if (!required(config, 'rows', 'config', errors, 'array')) return;
    const colCount = config.headers.length;
    config.rows.forEach((row, ri) => {
      if (!Array.isArray(row)) {
        errors.push(`rows[${ri}] 应为数组`);
      } else if (row.length !== colCount) {
        errors.push(`rows[${ri}] 有 ${row.length} 列，但 headers 有 ${colCount} 列，列数必须一致`);
      }
    });
    if (config.columnWidths && config.columnWidths.length !== colCount) {
      errors.push(`columnWidths 有 ${config.columnWidths.length} 项，但 headers 有 ${colCount} 列`);
    }
  },

  profile(config, errors) {
    if (!required(config, 'sections', 'config', errors, 'array')) return;
    const validTypes = ['stepper', 'cardgrid', 'bullets'];
    config.sections.forEach((s, i) => {
      const sp = `sections[${i}]`;
      if (required(s, 'type', sp, errors, 'string')) {
        if (!validTypes.includes(s.type)) {
          errors.push(`${sp}.type "${s.type}" 无效，可选: ${validTypes.join(', ')}`);
        }
      }
    });
  },
};

// ─── 主函数 ───
function validateConfig(type, config) {
  const errors = [];
  validateCommon(config, errors);
  const rule = RULES[type];
  if (!rule) {
    errors.push(`未知 generator 类型 "${type}"，可选: ${Object.keys(RULES).join(', ')}`);
    return errors;
  }
  rule(config, errors);
  return errors;
}

// ─── 最佳实践建议 ───

const SUGGESTIONS = {
  gantt(config, tips) {
    // today 不强制建议 — 图是静态的，today 线只在展示当前进度时有意义
    if (!config.timeRange) {
      tips.push('建议添加 timeRange（如 ["2026-03-01","2026-04-15"]），否则时间轴自动推断，可能显示不理想');
    }
    if (!config.months) {
      tips.push('建议添加 months（如 [{"label":"Apr","date":"2026-04-01"}]），否则时间轴没有月份刻度');
    }
    // 检查是否所有 group 和 task 都没有颜色区分
    const groups = config.groups || [];
    const hasGroupColor = groups.some(g => g.color);
    const hasTaskColor = groups.some(g => (g.tasks || []).some(t => t.color || t.status));
    if (!hasGroupColor && !hasTaskColor && !config.legend) {
      tips.push('建议给 groups 添加 color（如 "blue"/"green"/"orange"），否则所有任务条颜色相同');
    }
  },

  flowchart(config, tips) {
    const nodes = config.nodes || [];
    const colors = new Set(nodes.map(n => n.color).filter(Boolean));
    if (colors.size > 1 && !config.legend) {
      tips.push('使用了多种颜色但没有 legend 图例，建议添加 legend 提高可读性');
    }
  },

  mindmap(config, tips) {
    // 检查叶子节点是否有高亮色
    function hasLeafColor(node) {
      if (!node.children || node.children.length === 0) return !!node.color;
      return node.children.some(c => hasLeafColor(c));
    }
    if (config.root && !hasLeafColor(config.root)) {
      tips.push('叶子节点支持 color 属性高亮重点（如结论/关键数据），例如 { "text": "复用率 70%", "color": "green" }');
    }
    // 一级分支自动分配独立颜色，不需要手动指定（但指定了也不报错）
  },
};

function suggestImprovements(type, config) {
  const tips = [];
  // 通用建议
  if (!config.title) {
    tips.push('建议添加 title');
  }
  if (config.style === 'formal') {
    tips.push('默认 sketch 风格更好看，只有正式汇报/PPT 才需要 formal。不写 style 即可');
  }
  if (!config.colorTheme) {
    tips.push('支持 colorTheme 配色主题（21 套），如 "pastel"（柔和）、"nord"（冷调）、"okabe-ito"（色盲安全）。不写默认 default');
  }
  // 类型专属建议
  const rule = SUGGESTIONS[type];
  if (rule) rule(config, tips);
  return tips;
}

// 返回已注册的 generator 类型列表（供 guard-check 使用）
function getRegisteredTypes() {
  return Object.keys(RULES);
}

module.exports = { validateConfig, suggestImprovements, getRegisteredTypes, VALID_COLORS };
