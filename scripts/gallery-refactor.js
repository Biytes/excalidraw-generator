#!/usr/bin/env node
/**
 * Gallery Refactor — 用纯 lib 层重现 generator 的效果
 *
 * 验证目标：position.js + topology.js + elements + components
 * 能否替代 generators/*.js，让 generator 变成可选 backup
 *
 * 每个 case 生成 .excalidraw + 渲染 PNG + 收录到 gallery HTML
 */

const fs = require('fs');
const path = require('path');
const {
  resetSeed, getColor, setStyle, setTheme, themeColor,
  text, line, rect, arrow, wrapExcalidraw, estimateTextWidth, labeledRect,
} = require('../lib/elements');
const { titleBlock, stepCircle, tagBadge, card, dashedBoundary } = require('../lib/components');
const {
  below, rightOf, centerX, centerY, anchor, anchorOffset,
  distributePoints, distributeBlocks, stackY, stackX, grid,
  bounds, expand, offset, boundingBox, alignCenterX,
} = require('../lib/position');
const { fanOut, fanIn, chain, bus, tree, bidir } = require('../lib/topology');

const OUT_DIR = path.join(__dirname, '..', 'output', 'excalidraw');

function save(name, elements) {
  const data = wrapExcalidraw(elements);
  const outPath = path.join(OUT_DIR, `refactor-${name}.excalidraw`);
  fs.writeFileSync(outPath, JSON.stringify(data, null, 2));
  console.log(`  ✓ refactor-${name}.excalidraw (${elements.length} elements)`);
  return outPath;
}


// ═══════════════════════════════════════════════
// Case 1: Stepper — 纯 lib 重现
// ═══════════════════════════════════════════════
function caseStepper() {
  resetSeed();
  const els = [];

  // 配置（直接内联，不走 generator config 格式）
  const steps = [
    { icon: '1', title: '注册账号', tag: '入口', color: 'blue', desc: '手机号/邮箱注册\n第三方 OAuth 登录' },
    { icon: '2', title: '身份验证', tag: 'KYC', color: 'orange', desc: '实名认证\n人脸识别校验' },
    { icon: '3', title: '完善资料', tag: '个性化', color: 'teal', desc: '基本信息填写\n偏好设置' },
    { icon: '4', title: '开始使用', tag: '完成', color: 'green', desc: '引导教程\n首次体验核心功能' },
  ];

  const canvasW = 1100;
  const r = 36;

  // 标题 — titleBlock 组件
  const tb = titleBlock('st', canvasW / 2, 20, 'User Onboarding Flow', '新用户注册到使用的完整路径');
  els.push(...tb.elements);

  // 步骤位置 — position.distributePoints
  const xs = distributePoints(steps.length, 110, canvasW - 110);
  const circleY = 155;

  // 连接线段 — 先画（z-order 在底层）
  for (let i = 0; i < steps.length - 1; i++) {
    const x1 = xs[i] + r;
    const x2 = xs[i + 1] - r;
    if (x2 - x1 <= 0) continue;
    const c = getColor(steps[i].color);
    els.push(line(`seg_${i}`, x1, circleY, [[0, 0], [x2 - x1, 0]], {
      stroke: c.stroke, strokeWidth: 4, roughness: 0,
    }));
  }

  // 固定行 Y 坐标 — 所有步骤共享，保证水平对齐
  const titleY = circleY + r + 18;
  const tagY = titleY + 28;
  const descY = tagY + 30;

  // tag 统一宽度 — 取最宽的 tag，所有 tag 用同一宽度
  const tagMinW = 70;
  const maxTagW = Math.max(tagMinW, ...steps.map(s => s.tag ? estimateTextWidth(s.tag, 11) + 22 : 0));

  // 每个步骤
  steps.forEach((step, i) => {
    const cx = xs[i];

    // 圆圈
    const sc = stepCircle(`sc${i}`, cx, circleY, r, step.icon, { color: step.color, fontSize: 24 });
    els.push(...sc.elements);

    // 标题 — 固定 Y
    if (step.title) {
      const tw = estimateTextWidth(step.title, 17);
      els.push(text(`st_${i}`, cx - tw / 2 - 5, titleY, tw + 10, 24, step.title, {
        fontSize: 17, fontFamily: 1, color: themeColor('title'), textAlign: 'center',
      }));
    }

    // 标签 — 固定 Y + 统一宽度
    if (step.tag) {
      const c = getColor(step.color);
      const tagH = 24;
      els.push(rect(`tgbg_${i}`, cx - maxTagW / 2, tagY, maxTagW, tagH, {
        stroke: c.stroke, bg: c.stroke, roughness: 0,
        roundness: { type: 3 }, textId: `tgt_${i}`,
      }));
      els.push(text(`tgt_${i}`, cx - maxTagW / 2, tagY, maxTagW, tagH, step.tag, {
        fontSize: 12, color: '#ffffff', textAlign: 'center', verticalAlign: 'middle',
        containerId: `tgbg_${i}`,
      }));
    }

    // 描述 — 固定 Y
    if (step.desc) {
      const descLines = step.desc.split('\n');
      const descH = descLines.length * 17 + 4;
      els.push(text(`d_${i}`, cx - 90, descY, 180, descH, step.desc, {
        fontSize: 12, color: themeColor('muted'), textAlign: 'center',
      }));
    }
  });

  save('stepper', els);
}

// ═══════════════════════════════════════════════
// Case 2: Layered Architecture — 纯 lib 重现
// ═══════════════════════════════════════════════
function caseLayered() {
  resetSeed();
  const els = [];

  const canvasW = 800;
  const layerW = 700;
  const layerH = 60;
  const layerGap = 30;
  const startX = (canvasW - layerW) / 2;

  // 标题
  const tb = titleBlock('la', canvasW / 2, 20, 'System Architecture', '三层架构');
  els.push(...tb.elements);

  // 层定义
  const layers = [
    { name: 'Presentation Layer', color: 'blue', items: ['React App', 'Mobile App', 'Admin Panel'] },
    { name: 'Business Layer', color: 'green', items: ['Auth Service', 'Order Service', 'Payment Service'] },
    { name: 'Data Layer', color: 'orange', items: ['PostgreSQL', 'Redis', 'S3'] },
  ];

  // 每层的位置 — stackY
  const ys = stackY(100, layers.map(() => layerH), layerGap);
  const layerBounds = [];

  layers.forEach((layer, li) => {
    const y = ys[li];
    const c = getColor(layer.color);

    // 层背景
    els.push(rect(`layer_${li}`, startX, y, layerW, layerH, {
      stroke: c.stroke, bg: c.bgLight || c.bg, strokeWidth: 1, fillStyle: 'solid',
    }));

    // 层标签
    els.push(text(`lname_${li}`, startX + 10, y + 5, 120, 16, layer.name, {
      fontSize: 11, color: c.stroke, textAlign: 'left',
    }));

    // 层内 items — distributeBlocks
    const itemPad = 20;
    const blocks = distributeBlocks(layer.items.length, layerW - itemPad * 2, 15, startX + itemPad);
    const itemY = y + 25;
    const itemH = 28;

    layer.items.forEach((item, ii) => {
      const bx = blocks[ii].x;
      const bw = blocks[ii].w;
      const itemId = `item_${li}_${ii}`;
      els.push(rect(itemId, bx, itemY, bw, itemH, {
        stroke: c.stroke, bg: c.bg, textId: `${itemId}_t`,
      }));
      els.push(text(`${itemId}_t`, bx + 4, itemY + 4, bw - 8, itemH - 8, item, {
        fontSize: 12, color: c.text || '#fff', containerId: itemId,
        textAlign: 'center', verticalAlign: 'middle',
      }));
    });

    layerBounds.push({ x: startX, y, w: layerW, h: layerH });
  });

  // 层间连线 — chain
  const ch = chain(layerBounds, { direction: 'vertical' });
  els.push(...ch.elements);

  save('layered', els);
}

// ═══════════════════════════════════════════════
// Case 3: Fan-out + Fan-in (Dispatcher 完整场景)
// ═══════════════════════════════════════════════
function caseFanOutIn() {
  resetSeed();
  const els = [];

  const tb = titleBlock('fo', 500, 20, 'Dispatcher Pattern', '1→6→1 fan-out/fan-in');
  els.push(...tb.elements);

  // Dispatcher
  const dispatcher = labeledRect('disp', 430, 90, 'Dispatcher', { w: 140, h: 50, color: 'blue', origin: 'topLeft' });
  els.push(...dispatcher.elements);

  // 6 Workers — distributePoints（xs[i] 是中心 X，保持 center 模式）
  const workers = [];
  const workerW = 120, workerH = 45, workerTop = 260;
  const xs = distributePoints(6, 50, 950);
  for (let i = 0; i < 6; i++) {
    const w = labeledRect(`w${i}`, xs[i], workerTop + workerH / 2, `Worker ${i + 1}`, { w: workerW, h: workerH, color: i < 3 ? 'teal' : 'orange' });
    workers.push(w);
    els.push(...w.elements);
  }

  // Aggregator
  const agg = labeledRect('agg', 430, 430, 'Aggregator', { w: 140, h: 50, color: 'green', origin: 'topLeft' });
  els.push(...agg.elements);

  // 连线 — fanOut + fanIn
  const fo = fanOut(dispatcher.bounds, workers.map(w => w.bounds));
  els.push(...fo.elements);
  const fi = fanIn(workers.map(w => w.bounds), agg.bounds);
  els.push(...fi.elements);

  // Group 框 — expand
  const grpA = expand(boundingBox(workers.slice(0, 3).map(w => w.bounds)), 15);
  els.push(rect('grpA', grpA.x, grpA.y, grpA.w, grpA.h, {
    stroke: getColor('teal').stroke, bg: 'transparent', strokeStyle: 'dashed', strokeWidth: 1,
  }));
  els.push(text('grpA_t', grpA.x + 5, grpA.y - 18, 60, 16, 'Group A', {
    fontSize: 11, color: getColor('teal').stroke, textAlign: 'left',
  }));

  const grpB = expand(boundingBox(workers.slice(3).map(w => w.bounds)), 15);
  els.push(rect('grpB', grpB.x, grpB.y, grpB.w, grpB.h, {
    stroke: getColor('orange').stroke, bg: 'transparent', strokeStyle: 'dashed', strokeWidth: 1,
  }));
  els.push(text('grpB_t', grpB.x + 5, grpB.y - 18, 60, 16, 'Group B', {
    fontSize: 11, color: getColor('orange').stroke, textAlign: 'left',
  }));

  save('fan-out-in', els);
}

// ═══════════════════════════════════════════════
// Case 4: Org Chart (tree topology)
// ═══════════════════════════════════════════════
function caseOrgChart() {
  resetSeed();
  const els = [];

  const tb = titleBlock('org', 450, 20, 'Organization Chart', 'tree topology demo');
  els.push(...tb.elements);

  const TL = 'topLeft';
  const root = labeledRect('ceo', 370, 80, 'CEO', { w: 160, h: 50, color: 'purple', origin: TL });
  els.push(...root.elements);

  const c1 = labeledRect('cto', 80, 220, 'CTO', { w: 140, h: 45, color: 'blue', origin: TL });
  const c2 = labeledRect('cfo', 380, 220, 'CFO', { w: 140, h: 45, color: 'green', origin: TL });
  const c3 = labeledRect('coo', 680, 220, 'COO', { w: 140, h: 45, color: 'orange', origin: TL });
  els.push(...c1.elements, ...c2.elements, ...c3.elements);

  const l1 = labeledRect('fe', 20, 350, 'Frontend', { w: 120, h: 40, color: 'teal', origin: TL });
  const l2 = labeledRect('be', 170, 350, 'Backend', { w: 120, h: 40, color: 'teal', origin: TL });
  const l3 = labeledRect('sales', 620, 350, 'Sales', { w: 120, h: 40, color: 'yellow', origin: TL });
  const l4 = labeledRect('support', 770, 350, 'Support', { w: 120, h: 40, color: 'yellow', origin: TL });
  els.push(...l1.elements, ...l2.elements, ...l3.elements, ...l4.elements);

  const tr = tree(root.bounds, [
    { bounds: c1.bounds, children: [{ bounds: l1.bounds }, { bounds: l2.bounds }] },
    { bounds: c2.bounds },
    { bounds: c3.bounds, children: [{ bounds: l3.bounds }, { bounds: l4.bounds }] },
  ], { direction: 'vertical', arrows: true });
  els.push(...tr.elements);

  save('org-chart', els);
}

// ═══════════════════════════════════════════════
// Case 5: 复杂组织架构图 — 4 层 + 分组 + 多分支
// ═══════════════════════════════════════════════
function caseOrgComplex() {
  resetSeed();
  const els = [];

  const tb = titleBlock('oc', 700, 15, 'ByteForge Inc.', 'Engineering Organization — Q1 2026');
  els.push(...tb.elements);

  // ── 第 1 层：CEO（labeledRect name + 独立 role text）──
  const ceoName = labeledRect('ceo', 700, 91, '张明', { fontSize: 16, padY: 1, textColor: getColor('purple').stroke });
  els.push(...ceoName.elements);
  els.push(text('ceo_role', ceoName.bounds.x, ceoName.bounds.y + ceoName.bounds.h, ceoName.bounds.w, 16, 'CEO', {
    fontSize: 11, color: themeColor('muted'), textAlign: 'center',
  }));
  const ceo = { bounds: { x: ceoName.bounds.x, y: 80, w: ceoName.bounds.w, h: 38 } };

  // ── 第 2 层：C-Level（labeledRect name + 独立 role text）──
  const cData = [
    { id: 'cto', name: '李伟', role: 'CTO',  color: 'blue',   cx: 140 },
    { id: 'cpo', name: '王芳', role: 'CPO',  color: 'green',  cx: 480 },
    { id: 'cfo', name: '赵强', role: 'CFO',  color: 'orange', cx: 840 },
    { id: 'coo', name: '陈静', role: 'COO',  color: 'red',    cx: 1100 },
  ];
  const cNodes = cData.map(c => {
    const nameR = labeledRect(c.id, c.cx, 221, c.name, { fontSize: 16, padY: 1, textColor: getColor(c.color).stroke });
    els.push(...nameR.elements);
    els.push(text(`${c.id}_role`, nameR.bounds.x, nameR.bounds.y + nameR.bounds.h, nameR.bounds.w, 16, c.role, {
      fontSize: 11, color: themeColor('muted'), textAlign: 'center',
    }));
    return { bounds: { x: nameR.bounds.x, y: 210, w: nameR.bounds.w, h: 38 } };
  });

  // CEO → C-Level
  const t1 = tree(ceo.bounds, cNodes.map(n => ({ bounds: n.bounds })), {
    direction: 'vertical', trunkLen: 25,
  });
  els.push(...t1.elements);

  // ── 第 3 层：部门（轻量 deptNode，宽度自适应）──
  const deptData = [
    // CTO 下
    { id: 'fe',     label: 'Frontend',      color: 'blue', cx: 50,   parent: 0 },
    { id: 'be',     label: 'Backend',       color: 'blue', cx: 170,  parent: 0 },
    { id: 'infra',  label: 'Infra & SRE',   color: 'teal', cx: 310,  parent: 0 },
    // CPO 下
    { id: 'design', label: 'Design',        color: 'green', cx: 460, parent: 1 },
    { id: 'pm',     label: 'Product Mgmt',  color: 'green', cx: 600, parent: 1 },
    // CFO 下
    { id: 'acct',   label: 'Accounting',    color: 'orange', cx: 790, parent: 2 },
    { id: 'legal',  label: 'Legal',         color: 'orange', cx: 910, parent: 2 },
    // COO 下
    { id: 'hr',     label: 'HR',            color: 'red', cx: 1040,  parent: 3 },
    { id: 'cs',     label: 'Customer Svc',  color: 'red', cx: 1180,  parent: 3 },
  ];
  const deptNodes = deptData.map(d => {
    const n = labeledRect(d.id, d.cx, 355, d.label, { fontSize: 13, h: 30, color: d.color, shapeOpts: { strokeWidth: 1 } });
    els.push(...n.elements);
    return n;
  });

  // C-Level → 部门 连线
  const parentGroups = [
    { parent: cNodes[0], children: deptNodes.slice(0, 3) },
    { parent: cNodes[1], children: deptNodes.slice(3, 5) },
    { parent: cNodes[2], children: deptNodes.slice(5, 7) },
    { parent: cNodes[3], children: deptNodes.slice(7, 9) },
  ];
  parentGroups.forEach((g, i) => {
    const t = tree(g.parent.bounds, g.children.map(n => ({ bounds: n.bounds })), {
      direction: 'vertical', trunkLen: 18,
    });
    els.push(...t.elements);
  });

  // ── 第 4 层：团队（更轻量的 deptNode）──
  const teamData = [
    { id: 'web',    label: 'Web App',   color: 'teal', cx: 15,  parent: 0 },
    { id: 'mobile', label: 'Mobile',    color: 'teal', cx: 100, parent: 0 },
    { id: 'api',    label: 'API Team',  color: 'teal', cx: 195, parent: 1 },
    { id: 'data',   label: 'Data Team', color: 'teal', cx: 290, parent: 1 },
  ];
  const teamNodes = teamData.map(d => {
    const n = labeledRect(d.id, d.cx, 465, d.label, { fontSize: 13, h: 30, color: d.color, shapeOpts: { strokeWidth: 1 } });
    els.push(...n.elements);
    return n;
  });

  // Frontend → 子团队
  const t_fe = tree(deptNodes[0].bounds, teamNodes.slice(0, 2).map(n => ({ bounds: n.bounds })), {
    direction: 'vertical', trunkLen: 16,
  });
  els.push(...t_fe.elements);

  // Backend → 子团队
  const t_be = tree(deptNodes[1].bounds, teamNodes.slice(2, 4).map(n => ({ bounds: n.bounds })), {
    direction: 'vertical', trunkLen: 16,
  });
  els.push(...t_be.elements);

  // ── 分组虚线框 ──
  const groups = [
    { label: 'Engineering', color: 'blue', nodes: [...deptNodes.slice(0, 3), ...teamNodes] },
    { label: 'Product',     color: 'green', nodes: deptNodes.slice(3, 5) },
    { label: 'Finance',     color: 'orange', nodes: deptNodes.slice(5, 7) },
    { label: 'Operations',  color: 'red', nodes: deptNodes.slice(7, 9) },
  ];
  groups.forEach((g, i) => {
    const bb = expand(boundingBox(g.nodes.map(n => n.bounds)), 18);
    els.push(rect(`grp_${i}`, bb.x, bb.y, bb.w, bb.h, {
      stroke: getColor(g.color).stroke, bg: 'transparent', strokeStyle: 'dashed', strokeWidth: 1, opacity: 40,
    }));
    els.push(text(`grp_${i}_t`, bb.x + 5, bb.y - 15, 100, 13, g.label, {
      fontSize: 10, color: getColor(g.color).stroke, textAlign: 'left',
    }));
  });

  save('org-complex', els);
}

// ═══════════════════════════════════════════════
// Gallery HTML
// ═══════════════════════════════════════════════
function generateGalleryHTML() {
  const cases = [
    { name: 'stepper', title: 'Stepper (纯 lib)', desc: 'distributePoints + stepCircle + tagBadge + line' },
    { name: 'layered', title: 'Layered Architecture (纯 lib)', desc: 'stackY + distributeBlocks + chain' },
    { name: 'fan-out-in', title: 'Fan-out/Fan-in (纯 lib)', desc: 'fanOut + fanIn + expand + boundingBox' },
    { name: 'org-chart', title: 'Org Chart (纯 lib)', desc: 'tree + box + anchor' },
    { name: 'org-complex', title: 'Complex Org Chart (4层)', desc: '4层 + 分组框 + 人数标注 + tree 递归' },
  ];

  const cards = cases.map(c => `
    <div class="card">
      <div class="card-img" id="img-${c.name}">
        <img src="png/refactor-${c.name}.png" alt="${c.title}" onerror="this.parentElement.innerHTML='<span class=\\'placeholder\\'>run render to see PNG</span>'" />
      </div>
      <div class="card-info">
        <strong>${c.title}</strong>
        <p>${c.desc}</p>
        <a href="excalidraw/refactor-${c.name}.excalidraw" download>⬇ .excalidraw</a>
      </div>
    </div>`).join('\n');

  const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><title>Gallery — Refactor (Pure Lib)</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #0d1117; color: #e6edf3; padding: 24px; }
  h1 { text-align: center; margin-bottom: 8px; font-size: 24px; }
  .subtitle { text-align: center; color: #8b949e; margin-bottom: 32px; font-size: 14px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(420px, 1fr)); gap: 20px; max-width: 1200px; margin: 0 auto; }
  .card { background: #161b22; border: 1px solid #30363d; border-radius: 12px; overflow: hidden; }
  .card-img { background: #fff; padding: 16px; min-height: 200px; display: flex; align-items: center; justify-content: center; }
  .card-img img { max-width: 100%; max-height: 300px; object-fit: contain; }
  .card-info { padding: 16px; }
  .card-info strong { font-size: 15px; }
  .card-info p { color: #8b949e; font-size: 12px; margin: 4px 0 8px; }
  .card-info a { color: #58a6ff; text-decoration: none; font-size: 13px; }
  .placeholder { color: #8b949e; font-size: 13px; }
</style></head>
<body>
  <h1>Refactor Gallery — Pure Lib Composition</h1>
  <p class="subtitle">验证 position.js + topology.js + elements/components 能否替代 generators</p>
  <div class="grid">${cards}</div>
</body></html>`;

  const outPath = path.join(__dirname, '..', 'output', 'gallery-refactor.html');
  fs.writeFileSync(outPath, html);
  console.log(`  ✓ gallery-refactor.html`);
}

// ═══════════════════════════════════════════════
// Run
// ═══════════════════════════════════════════════
console.log('Gallery Refactor — Pure lib composition:');
console.log('');
caseStepper();
caseLayered();
caseFanOutIn();
caseOrgChart();
caseOrgComplex();
console.log('');
generateGalleryHTML();
console.log('');
console.log('Done.');
