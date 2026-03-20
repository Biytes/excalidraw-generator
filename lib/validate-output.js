/**
 * 输出质量校验 — Fidelity（忠实度）+ Quality（美学过滤器）
 *
 * Fidelity: config 说了什么，输出有没有（DiagramEval 思路）
 * Quality:  Purchase 2002 经典美学指标做过滤器
 *
 * 用法：
 *   const { checkFidelity, checkQuality } = require('./validate-output');
 *   const fErrors = checkFidelity('gantt', config, elements);
 *   const qIssues = checkQuality(elements);
 */

// ─── Quality Filter（美学指标过滤器）───

function checkQuality(elements) {
  const errors = [];
  const warnings = [];

  // 1. NaN / Infinity 检测
  elements.forEach(el => {
    ['x', 'y', 'width', 'height'].forEach(key => {
      const v = el[key];
      if (v !== undefined && (typeof v !== 'number' || isNaN(v) || !isFinite(v))) {
        errors.push(`元素 ${el.id}: ${key} 值异常 (${v})`);
      }
    });
    if (el.points) {
      el.points.forEach((pt, pi) => {
        pt.forEach((v, vi) => {
          if (typeof v !== 'number' || isNaN(v) || !isFinite(v)) {
            errors.push(`元素 ${el.id}: points[${pi}][${vi}] 值异常 (${v})`);
          }
        });
      });
    }
  });

  // 2. 零尺寸检测（排除 line/arrow，它们用 points 定义尺寸）
  elements.forEach(el => {
    if (['rectangle', 'ellipse', 'diamond'].includes(el.type)) {
      if (el.width === 0 || el.height === 0) {
        errors.push(`元素 ${el.id}: 尺寸为零 (${el.width}×${el.height})`);
      }
    }
  });

  // 3. Arrow points 检测
  elements.filter(el => el.type === 'arrow').forEach(el => {
    if (!el.points || el.points.length < 2) {
      errors.push(`箭头 ${el.id}: points 长度不足 (${el.points ? el.points.length : 0})`);
    }
  });

  // 4. ContainerId 引用检测
  const ids = new Set(elements.map(el => el.id));
  elements.filter(el => el.containerId).forEach(el => {
    if (!ids.has(el.containerId)) {
      errors.push(`文本 ${el.id}: containerId "${el.containerId}" 引用了不存在的容器`);
    }
  });

  // 5. 元素越界检测
  elements.forEach(el => {
    if (el.type === 'text' && el.containerId) return; // 跳过容器内文本
    if (el.x !== undefined && el.x < -200) {
      warnings.push(`元素 ${el.id}: x=${el.x.toFixed(0)} 远在画布左侧`);
    }
    if (el.y !== undefined && el.y < -200) {
      warnings.push(`元素 ${el.id}: y=${el.y.toFixed(0)} 远在画布上方`);
    }
  });

  // 6. Bounding box 合理性
  const visibleEls = elements.filter(el => !el.isDeleted && el.x !== undefined);
  if (visibleEls.length > 0) {
    const maxX = Math.max(...visibleEls.map(el => (el.x || 0) + (el.width || 0)));
    const maxY = Math.max(...visibleEls.map(el => (el.y || 0) + (el.height || 0)));
    if (maxX > 5000) warnings.push(`总图宽度 ${maxX.toFixed(0)}px 过大 (>5000)`);
    if (maxY > 5000) warnings.push(`总图高度 ${maxY.toFixed(0)}px 过大 (>5000)`);
  }

  // 7. 元素数量检测
  if (elements.length === 0) errors.push('输出元素为空');
  if (elements.length > 2000) warnings.push(`元素数量 ${elements.length} 过多 (>2000)`);

  // 8. 节点重叠检测（矩形类）
  const skipPrefixes = ['leg_', 'phasebg_', 'groupbg_', 'phase_'];
  const rects = elements.filter(el =>
    ['rectangle', 'ellipse', 'diamond'].includes(el.type) &&
    !skipPrefixes.some(p => el.id && el.id.startsWith(p))
  );
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], b = rects[j];
      // 跳过大容器（group 框跟内部节点必然重叠）
      if (a.width > 500 || b.width > 500) continue;
      const overlap = rectOverlap(a, b);
      // 只报面积 > 100 的重叠（小重叠可能是边框相邻）
      if (overlap > 100) {
        warnings.push(`节点重叠: ${a.id} 与 ${b.id} 重叠面积 ${overlap.toFixed(0)}px²`);
      }
    }
  }

  // 9. 文字溢出检测
  elements.filter(el => el.type === 'text' && el.containerId).forEach(textEl => {
    const container = elements.find(c => c.id === textEl.containerId);
    if (!container) return;
    const fontSize = textEl.fontSize || 14;
    const text = textEl.text || '';
    const lines = text.split('\n');
    const maxLineLen = Math.max(...lines.map(l => l.length));
    const estWidth = maxLineLen * fontSize * 0.62;
    const containerWidth = container.width || 100;
    if (estWidth > containerWidth * 1.3) {
      warnings.push(`文字溢出: ${textEl.id} 预估宽度 ${estWidth.toFixed(0)}px > 容器宽度 ${containerWidth.toFixed(0)}px`);
    }
  });

  return { errors, warnings };
}

// AABB 矩形重叠面积
function rectOverlap(a, b) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  if (x2 <= x1 || y2 <= y1) return 0;
  return (x2 - x1) * (y2 - y1);
}

// 线段相交检测（用于边交叉）
function segmentsIntersect(p1, p2, p3, p4) {
  const d1 = cross(p3, p4, p1);
  const d2 = cross(p3, p4, p2);
  const d3 = cross(p1, p2, p3);
  const d4 = cross(p1, p2, p4);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
      ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  return false;
}

function cross(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

// ─── Fidelity Check（忠实度检查）───

const FIDELITY_RULES = {
  gantt(config, elements) {
    const errors = [];
    const rects = elements.filter(el => el.type === 'rectangle');
    const texts = elements.filter(el => el.type === 'text');

    // 检查 groups 数量
    const rowLabels = texts.filter(el => el.id && el.id.startsWith('row_'));
    if (rowLabels.length !== config.groups.length) {
      errors.push(`config 有 ${config.groups.length} 个 group，但输出只有 ${rowLabels.length} 个行标签`);
    }

    // 检查每组 tasks 数量
    config.groups.forEach((g, gi) => {
      const groupBars = rects.filter(el => el.id && el.id.startsWith(`bar_${gi}_`));
      const expectedCount = (g.tasks || []).length;
      if (groupBars.length !== expectedCount) {
        errors.push(`groups[${gi}] "${g.name}" config 有 ${expectedCount} 个 task，但输出有 ${groupBars.length} 个 bar`);
      }

      // 检查 task name 是否在输出文本中
      (g.tasks || []).forEach((t, ti) => {
        const barTexts = texts.filter(el => el.containerId && el.containerId.startsWith(`bar_${gi}_`));
        const found = barTexts.some(el => el.text && el.text.includes(t.name));
        if (!found && t.name) {
          // 可能用了 shortName，也检查
          const hasShort = t.shortName && barTexts.some(el => el.text && el.text.includes(t.shortName));
          if (!hasShort) {
            errors.push(`groups[${gi}].tasks[${ti}] "${t.name}" 在输出中找不到对应文本`);
          }
        }
      });
    });

    // 检查 dependencies 数量
    if (config.dependencies) {
      const depArrows = elements.filter(el => el.type === 'arrow' && el.id && el.id.startsWith('dep_'));
      if (depArrows.length !== config.dependencies.length) {
        errors.push(`config 有 ${config.dependencies.length} 条依赖，但输出有 ${depArrows.length} 条依赖箭头`);
      }
    }

    return errors;
  },

  flowchart(config, elements) {
    const errors = [];
    const arrows = elements.filter(el => el.type === 'arrow');
    const texts = elements.filter(el => el.type === 'text');

    // 检查 nodes 数量（排除 group 框和标题等）
    // flowchart 节点 text 的 containerId 对应节点元素
    const nodeTexts = texts.filter(el => el.containerId && !el.containerId.startsWith('phase_'));
    const configNodeCount = (config.nodes || []).length;

    // 检查 node label/text 存在
    (config.nodes || []).forEach((n, ni) => {
      const label = n.label || n.text;
      if (label) {
        const found = texts.some(el => el.text && el.text.includes(label));
        if (!found) {
          errors.push(`nodes[${ni}] "${label}" 在输出中找不到对应文本`);
        }
      }
    });

    // 检查 edges 数量
    if (arrows.length !== (config.edges || []).length) {
      errors.push(`config 有 ${(config.edges || []).length} 条边，但输出有 ${arrows.length} 条箭头`);
    }

    return errors;
  },

  barchart(config, elements) {
    const errors = [];
    const texts = elements.filter(el => el.type === 'text');

    (config.data || []).forEach((d, di) => {
      if (d.label) {
        const found = texts.some(el => el.text && el.text.includes(d.label));
        if (!found) errors.push(`data[${di}] "${d.label}" 在输出中找不到对应文本`);
      }
    });

    return errors;
  },

  mindmap(config, elements) {
    const errors = [];
    const texts = elements.filter(el => el.type === 'text');

    function checkNode(node, path) {
      if (node.text) {
        const found = texts.some(el => el.text && el.text.includes(node.text));
        if (!found) errors.push(`${path} "${node.text}" 在输出中找不到对应文本`);
      }
      if (node.children) {
        node.children.forEach((c, ci) => checkNode(c, `${path}.children[${ci}]`));
      }
    }
    if (config.root) checkNode(config.root, 'root');

    return errors;
  },

  timeline(config, elements) {
    const errors = [];
    const texts = elements.filter(el => el.type === 'text');

    (config.phases || []).forEach((p, i) => {
      if (p.name) {
        const found = texts.some(el => el.text && el.text.includes(p.name));
        if (!found) errors.push(`phases[${i}] "${p.name}" 在输出中找不到对应文本`);
      }
    });

    return errors;
  },

  layered(config, elements) {
    const errors = [];
    const texts = elements.filter(el => el.type === 'text');

    (config.layers || []).forEach((l, li) => {
      if (l.name) {
        const found = texts.some(el => el.text && el.text.includes(l.name));
        if (!found) errors.push(`layers[${li}] "${l.name}" 在输出中找不到对应文本`);
      }
    });

    return errors;
  },

  milestone(config, elements) {
    const errors = [];
    const texts = elements.filter(el => el.type === 'text');

    (config.items || []).forEach((item, i) => {
      const label = item.label || item.name;
      if (label) {
        const found = texts.some(el => el.text && el.text.includes(label));
        if (!found) errors.push(`items[${i}] "${label}" 在输出中找不到对应文本`);
      }
    });

    return errors;
  },

  stepper(config, elements) {
    const errors = [];
    const texts = elements.filter(el => el.type === 'text');

    (config.steps || []).forEach((s, i) => {
      const label = s.label || s.title;
      if (label) {
        const found = texts.some(el => el.text && el.text.includes(label));
        if (!found) errors.push(`steps[${i}] "${label}" 在输出中找不到对应文本`);
      }
    });

    return errors;
  },

  cardgrid(config, elements) {
    const errors = [];
    const texts = elements.filter(el => el.type === 'text');

    (config.cards || []).forEach((c, i) => {
      if (c.title) {
        const found = texts.some(el => el.text && el.text.includes(c.title));
        if (!found) errors.push(`cards[${i}] "${c.title}" 在输出中找不到对应文本`);
      }
    });

    return errors;
  },

  matrix(config, elements) {
    const errors = [];
    const texts = elements.filter(el => el.type === 'text');

    (config.quadrants || []).forEach((q, i) => {
      if (q.title) {
        const found = texts.some(el => el.text && el.text.includes(q.title));
        if (!found) errors.push(`quadrants[${i}] "${q.title}" 在输出中找不到对应文本`);
      }
    });

    return errors;
  },

  table(config, elements) {
    const errors = [];
    const texts = elements.filter(el => el.type === 'text');

    (config.headers || []).forEach((h, i) => {
      const found = texts.some(el => el.text && el.text.includes(h));
      if (!found) errors.push(`headers[${i}] "${h}" 在输出中找不到对应文本`);
    });

    return errors;
  },

  profile(config, elements) {
    const errors = [];
    const texts = elements.filter(el => el.type === 'text');

    (config.sections || []).forEach((s, i) => {
      if (s.title) {
        const found = texts.some(el => el.text && el.text.includes(s.title));
        if (!found) errors.push(`sections[${i}] "${s.title}" 在输出中找不到对应文本`);
      }
    });

    return errors;
  },
};

function checkFidelity(type, config, elements) {
  const rule = FIDELITY_RULES[type];
  if (!rule) return [`未知 generator 类型 "${type}"`];
  return rule(config, elements);
}

// 返回已注册的 fidelity 类型列表（供 guard-check 使用）
function getRegisteredFidelityTypes() {
  return Object.keys(FIDELITY_RULES);
}

module.exports = { checkFidelity, checkQuality, getRegisteredFidelityTypes };
