/**
 * Color Palettes — 21 套配色方案
 *
 * 每套色板 = { blue, green, orange, purple, teal, red, yellow, gray, done, active, pending }
 * 每个颜色 = { stroke, fill, bg, bgLight, text }
 *
 * 五层明度梯度：
 *   stroke  — 线条/文字，最深（全饱和）
 *   fill    — 主要填充（bar/节点背景），中等饱和（stroke 混白 45%）
 *   bg      — 次要填充（group 背景），低饱和（原 ~85% 白混合）
 *   bgLight — 最浅背景，极低饱和（原 ~93% 白混合）
 *   text    — 文字色，通常等于 stroke
 *
 * 设计原则（学术研究支撑）：
 *   1. 8 个 stroke 色色相分散（EuroVis 2024: multi-hue > single-hue）
 *   2. color key 名对应直觉色（Reda 2021: nameability > perceptual distance）
 *   3. 同色板内明度有梯度（stroke → fill → bg → bgLight）
 *   4. 主要元素用 fill（可辨识），背景用 bg/bgLight（不抢信息）
 *   5. 提供色盲安全选项（okabe-ito, tol-bright）
 *
 * 来源见 plans/recursive-frolicking-rose.md
 */

// ─── fill 自动派生 ───
// 从 stroke 混白 45%，得到中等饱和度的填充色
function deriveFillHex(strokeHex, ratio = 0.15) {
  const r = parseInt(strokeHex.slice(1, 3), 16);
  const g = parseInt(strokeHex.slice(3, 5), 16);
  const b = parseInt(strokeHex.slice(5, 7), 16);
  const mix = (c) => Math.round(c + (255 - c) * ratio);
  return '#' + [mix(r), mix(g), mix(b)].map(c => c.toString(16).padStart(2, '0')).join('');
}

// 给色板每个颜色加 fill（如果没有手写 fill 就自动派生）
function withFill(base) {
  const result = {};
  for (const [key, color] of Object.entries(base)) {
    result[key] = color.fill ? color : { ...color, fill: deriveFillHex(color.stroke) };
  }
  return result;
}

// ─── 语义色派生 ───
// done/active/pending 从 base 色派生，不需要每套色板手写
function deriveSemantic(base) {
  return {
    done:    { stroke: base.gray.stroke, fill: base.gray.fill, bg: base.gray.bg, bgLight: base.gray.bgLight, text: base.gray.text },
    active:  { stroke: base.green.stroke, fill: base.green.fill, bg: base.green.bg, bgLight: base.green.bgLight, text: base.green.text },
    pending: { stroke: base.orange.stroke, fill: base.orange.fill, bg: base.orange.bg, bgLight: base.orange.bgLight, text: base.orange.text },
  };
}

function withSemantic(base) {
  const filled = withFill(base);
  return { ...filled, ...deriveSemantic(filled) };
}

// ─── 21 套色板（Light 模式）───

const PALETTES = {

  // 1. default — 当前 Mantine/Open Color（与 elements.js 原 COLORS_LIGHT 完全一致）
  default: withSemantic({
    blue:   { stroke: '#1971c2', bg: '#d0ebff', bgLight: '#e8f2fc', text: '#1971c2' },
    green:  { stroke: '#2f9e44', bg: '#d8f5a2', bgLight: '#e0f5e4', text: '#2f9e44' },
    orange: { stroke: '#e8590c', bg: '#ffe8cc', bgLight: '#fef0e0', text: '#e8590c' },
    purple: { stroke: '#6741d9', bg: '#e5dbff', bgLight: '#f0e8ff', text: '#6741d9' },
    teal:   { stroke: '#1098ad', bg: '#c3fae8', bgLight: '#e0f8f5', text: '#1098ad' },
    red:    { stroke: '#e03131', bg: '#ffc9c9', bgLight: '#fee8e8', text: '#e03131' },
    yellow: { stroke: '#e67700', bg: '#fff3bf', bgLight: '#fff8dd', text: '#e67700' },
    gray:   { stroke: '#868e96', bg: '#e9ecef', bgLight: '#f2f2f2', text: '#868e96' },
  }),

  // ─── 柔和系 ───

  // 2. pastel — Whimsical/低饱和
  pastel: withSemantic({
    blue:   { stroke: '#5B8DEF', bg: '#EBF1FF', bgLight: '#F5F8FF', text: '#5B8DEF' },
    green:  { stroke: '#6BC98C', bg: '#E8F8EE', bgLight: '#F3FCF6', text: '#6BC98C' },
    orange: { stroke: '#F0A05A', bg: '#FFF3E6', bgLight: '#FFF9F2', text: '#D08840' },
    purple: { stroke: '#9B8FD0', bg: '#F0EDFF', bgLight: '#F7F5FF', text: '#9B8FD0' },
    teal:   { stroke: '#5CB8B2', bg: '#E5F7F5', bgLight: '#F0FBFA', text: '#5CB8B2' },
    red:    { stroke: '#E87C7C', bg: '#FDEDED', bgLight: '#FEF5F5', text: '#D06060' },
    yellow: { stroke: '#D4A843', bg: '#FFF8E6', bgLight: '#FFFCF2', text: '#C09530' },
    gray:   { stroke: '#A0A4A8', bg: '#F0F1F2', bgLight: '#F7F7F8', text: '#A0A4A8' },
  }),

  // 3. notion — Notion 原生 UI
  notion: withSemantic({
    blue:   { stroke: '#487CA5', bg: '#E9F3F7', bgLight: '#F3F8FB', text: '#487CA5' },
    green:  { stroke: '#548164', bg: '#EEF3ED', bgLight: '#F5F9F5', text: '#548164' },
    orange: { stroke: '#CC782F', bg: '#F8ECDF', bgLight: '#FBF4ED', text: '#CC782F' },
    purple: { stroke: '#8A67AB', bg: '#F6F3F8', bgLight: '#FAF8FC', text: '#8A67AB' },
    teal:   { stroke: '#487CA5', bg: '#E9F3F7', bgLight: '#F3F8FB', text: '#487CA5' },
    red:    { stroke: '#C4554D', bg: '#FAECEC', bgLight: '#FCF4F4', text: '#C4554D' },
    yellow: { stroke: '#C29343', bg: '#FAF3DD', bgLight: '#FCF8EC', text: '#C29343' },
    gray:   { stroke: '#787774', bg: '#F1F1EF', bgLight: '#F7F7F6', text: '#787774' },
  }),

  // 4. flexoki — 墨水暖调 (Steph Ango / Obsidian)
  flexoki: withSemantic({
    blue:   { stroke: '#4385BE', bg: '#DFE9F2', bgLight: '#EFF4F8', text: '#205EA6' },
    green:  { stroke: '#879A39', bg: '#EDF0E0', bgLight: '#F5F7EE', text: '#66800B' },
    orange: { stroke: '#DA702C', bg: '#F8EADD', bgLight: '#FBF3ED', text: '#BC5215' },
    purple: { stroke: '#8B7EC8', bg: '#EDEAF5', bgLight: '#F5F3FA', text: '#5E409D' },
    teal:   { stroke: '#3AA99F', bg: '#E0F2F0', bgLight: '#EFF8F7', text: '#24837B' },
    red:    { stroke: '#D14D41', bg: '#F6E2E0', bgLight: '#FAF0EF', text: '#AF3029' },
    yellow: { stroke: '#D0A215', bg: '#F5EEDA', bgLight: '#FAF6EC', text: '#AD8301' },
    gray:   { stroke: '#878580', bg: '#EEEDEB', bgLight: '#F5F5F4', text: '#6F6E69' },
  }),

  // 5. rose-pine — Rosé Pine Dawn (Soho 柔粉)
  'rose-pine': withSemantic({
    blue:   { stroke: '#286983', bg: '#E0EDF1', bgLight: '#EFF5F8', text: '#286983' },
    green:  { stroke: '#56949F', bg: '#E4F0F2', bgLight: '#F0F7F8', text: '#56949F' },
    orange: { stroke: '#EA9D34', bg: '#F8F0DF', bgLight: '#FBF7EE', text: '#D08520' },
    purple: { stroke: '#907AA9', bg: '#F0ECF4', bgLight: '#F6F3F9', text: '#907AA9' },
    teal:   { stroke: '#56949F', bg: '#E4F0F2', bgLight: '#F0F7F8', text: '#56949F' },
    red:    { stroke: '#B4637A', bg: '#F4E7EC', bgLight: '#F9F2F5', text: '#B4637A' },
    yellow: { stroke: '#EA9D34', bg: '#F8F0DF', bgLight: '#FBF7EE', text: '#D08520' },
    gray:   { stroke: '#9893A5', bg: '#F0EFF2', bgLight: '#F6F5F7', text: '#797593' },
  }),

  // ─── 自然系 ───

  // 6. earth — 大地暖调
  earth: withSemantic({
    blue:   { stroke: '#6E8FA5', bg: '#E0EBF0', bgLight: '#EFF4F7', text: '#6E8FA5' },
    green:  { stroke: '#7D9A6F', bg: '#E4EDDF', bgLight: '#F1F5EE', text: '#7D9A6F' },
    orange: { stroke: '#C08552', bg: '#F0DFD0', bgLight: '#F8EFE7', text: '#A06838' },
    purple: { stroke: '#9A7B8F', bg: '#F0E8ED', bgLight: '#F7F2F5', text: '#9A7B8F' },
    teal:   { stroke: '#6A9A8A', bg: '#E2EDE9', bgLight: '#F0F6F3', text: '#6A9A8A' },
    red:    { stroke: '#B56B5A', bg: '#F2E2DE', bgLight: '#F8F0ED', text: '#A05040' },
    yellow: { stroke: '#B89B4A', bg: '#F2EBD5', bgLight: '#F8F5EA', text: '#A08030' },
    gray:   { stroke: '#8A8578', bg: '#EDEBE6', bgLight: '#F5F4F1', text: '#8A8578' },
  }),

  // 7. gruvbox — 复古暖黄 (morhetz)
  gruvbox: withSemantic({
    blue:   { stroke: '#458588', bg: '#DCE8E9', bgLight: '#EDF3F3', text: '#076678' },
    green:  { stroke: '#98971A', bg: '#EFEEDE', bgLight: '#F6F5ED', text: '#79740E' },
    orange: { stroke: '#D65D0E', bg: '#F6E3D4', bgLight: '#FAF0E9', text: '#AF3A03' },
    purple: { stroke: '#B16286', bg: '#F0E4EB', bgLight: '#F7F0F4', text: '#8F3F71' },
    teal:   { stroke: '#689D6A', bg: '#E5EDE5', bgLight: '#F1F6F1', text: '#427B58' },
    red:    { stroke: '#CC241D', bg: '#F5DADA', bgLight: '#FAECEC', text: '#9D0006' },
    yellow: { stroke: '#D79921', bg: '#F5ECD8', bgLight: '#FAF5EB', text: '#B57614' },
    gray:   { stroke: '#928374', bg: '#EDEBE7', bgLight: '#F5F4F2', text: '#7C6F64' },
  }),

  // 8. everforest — 森林绿 (sainnhe)
  everforest: withSemantic({
    blue:   { stroke: '#0076D6', bg: '#D6ECFA', bgLight: '#EBF5FC', text: '#0076D6' },
    green:  { stroke: '#66800B', bg: '#E6EDD4', bgLight: '#F2F5E9', text: '#66800B' },
    orange: { stroke: '#BC5215', bg: '#F3E3D7', bgLight: '#F9F0EA', text: '#BC5215' },
    purple: { stroke: '#5E409D', bg: '#E5E0F2', bgLight: '#F1EEF8', text: '#5E409D' },
    teal:   { stroke: '#4B8816', bg: '#E2EDD7', bgLight: '#F0F5EB', text: '#4B8816' },
    red:    { stroke: '#AF3029', bg: '#F0DDD9', bgLight: '#F7EDED', text: '#AF3029' },
    yellow: { stroke: '#986801', bg: '#EFEADB', bgLight: '#F6F4EC', text: '#986801' },
    gray:   { stroke: '#829181', bg: '#E8ECE8', bgLight: '#F3F5F3', text: '#6B7A6B' },
  }),

  // 9. kanagawa — 日式水墨 (rebelot)
  kanagawa: withSemantic({
    blue:   { stroke: '#7E9CD8', bg: '#E5EBF6', bgLight: '#F1F4FA', text: '#7E9CD8' },
    green:  { stroke: '#98BB6C', bg: '#EDF1E5', bgLight: '#F5F8F1', text: '#76946A' },
    orange: { stroke: '#FFA066', bg: '#FFEDE0', bgLight: '#FFF5EF', text: '#DCA561' },
    purple: { stroke: '#957FB8', bg: '#EDEBF4', bgLight: '#F5F3F9', text: '#957FB8' },
    teal:   { stroke: '#7AA89F', bg: '#E6F0ED', bgLight: '#F2F7F5', text: '#6A9589' },
    red:    { stroke: '#E46876', bg: '#F9E3E5', bgLight: '#FCF0F1', text: '#C34043' },
    yellow: { stroke: '#E6C384', bg: '#F7F0E1', bgLight: '#FBF7F0', text: '#C0A36E' },
    gray:   { stroke: '#727169', bg: '#E8E8E6', bgLight: '#F3F3F2', text: '#727169' },
  }),

  // ─── 冷调系 ───

  // 10. ocean — 冷蓝专业 (Carbon Design / IBM)
  ocean: withSemantic({
    blue:   { stroke: '#0F62FE', bg: '#D0E2FF', bgLight: '#EDF5FF', text: '#0F62FE' },
    green:  { stroke: '#198038', bg: '#DEFBE6', bgLight: '#F0FFF4', text: '#198038' },
    orange: { stroke: '#EB6200', bg: '#FFE0CC', bgLight: '#FFF0E6', text: '#BA4E00' },
    purple: { stroke: '#8A3FFC', bg: '#E8DAFF', bgLight: '#F4EDFF', text: '#6929C4' },
    teal:   { stroke: '#005D5D', bg: '#D9FBFB', bgLight: '#ECF9F9', text: '#005D5D' },
    red:    { stroke: '#DA1E28', bg: '#FFD7D9', bgLight: '#FFEBEB', text: '#A2191F' },
    yellow: { stroke: '#B28600', bg: '#FFF1CC', bgLight: '#FFF8E6', text: '#8E6A00' },
    gray:   { stroke: '#697077', bg: '#E4E7EB', bgLight: '#F1F3F5', text: '#4D5358' },
  }),

  // 11. nord — 北极冰雪
  nord: withSemantic({
    blue:   { stroke: '#5E81AC', bg: '#E1E8F0', bgLight: '#EFF2F7', text: '#5E81AC' },
    green:  { stroke: '#A3BE8C', bg: '#ECF1E8', bgLight: '#F5F8F3', text: '#7A9A5E' },
    orange: { stroke: '#D08770', bg: '#F3E6E0', bgLight: '#F9F2EE', text: '#B86B55' },
    purple: { stroke: '#B48EAD', bg: '#F0E9EE', bgLight: '#F7F3F6', text: '#9E72A0' },
    teal:   { stroke: '#8FBCBB', bg: '#E8F2F2', bgLight: '#F3F8F8', text: '#6A9E9D' },
    red:    { stroke: '#BF616A', bg: '#F1E1E3', bgLight: '#F8F0F1', text: '#A04850' },
    yellow: { stroke: '#EBCB8B', bg: '#F7F0DF', bgLight: '#FBF7EE', text: '#C4A05A' },
    gray:   { stroke: '#4C566A', bg: '#E0E3E8', bgLight: '#EFF1F4', text: '#4C566A' },
  }),

  // 12. solarized — 科学精确 (Ethan Schoonover)
  solarized: withSemantic({
    blue:   { stroke: '#268BD2', bg: '#D8EBF6', bgLight: '#ECF5FA', text: '#268BD2' },
    green:  { stroke: '#859900', bg: '#EAEDCC', bgLight: '#F4F5E5', text: '#6D7D00' },
    orange: { stroke: '#CB4B16', bg: '#F4DFD7', bgLight: '#F9EEE9', text: '#B03E10' },
    purple: { stroke: '#6C71C4', bg: '#E3E4F3', bgLight: '#F0F0F9', text: '#6C71C4' },
    teal:   { stroke: '#2AA198', bg: '#D9F0EE', bgLight: '#ECF7F6', text: '#2AA198' },
    red:    { stroke: '#DC322F', bg: '#F7DADA', bgLight: '#FAECEC', text: '#C02A27' },
    yellow: { stroke: '#B58900', bg: '#F0E7CC', bgLight: '#F7F3E5', text: '#9A7400' },
    gray:   { stroke: '#657B83', bg: '#E3E7E8', bgLight: '#F0F2F3', text: '#586E75' },
  }),

  // 13. tokyo-night — 霓虹城市 (folke)
  'tokyo-night': withSemantic({
    blue:   { stroke: '#7AA2F7', bg: '#E5ECFD', bgLight: '#F1F5FE', text: '#7AA2F7' },
    green:  { stroke: '#9ECE6A', bg: '#EEF3E3', bgLight: '#F6F9F0', text: '#73A840' },
    orange: { stroke: '#FF9E64', bg: '#FFECDF', bgLight: '#FFF5EF', text: '#E07A3A' },
    purple: { stroke: '#BB9AF7', bg: '#F0EAFD', bgLight: '#F7F4FE', text: '#9D7CD8' },
    teal:   { stroke: '#1ABC9C', bg: '#D7F3ED', bgLight: '#EBF9F5', text: '#1ABC9C' },
    red:    { stroke: '#F7768E', bg: '#FDE5EA', bgLight: '#FEF1F4', text: '#DB4B4B' },
    yellow: { stroke: '#E0AF68', bg: '#F7EFE0', bgLight: '#FBF7F0', text: '#C4903A' },
    gray:   { stroke: '#565F89', bg: '#E1E3EA', bgLight: '#F0F1F4', text: '#565F89' },
  }),

  // ─── 鲜明系 ───

  // 14. vivid — 高饱和大胆 (Tableau 10 inspired)
  vivid: withSemantic({
    blue:   { stroke: '#4E79A7', bg: '#DDE5EE', bgLight: '#EDF1F6', text: '#4E79A7' },
    green:  { stroke: '#59A14F', bg: '#DFEDDD', bgLight: '#EFF5ED', text: '#59A14F' },
    orange: { stroke: '#F28E2C', bg: '#FDE9D5', bgLight: '#FEF3EA', text: '#D47520' },
    purple: { stroke: '#B07AA1', bg: '#F0E6ED', bgLight: '#F7F2F5', text: '#9A5F8F' },
    teal:   { stroke: '#76B7B2', bg: '#E6F1F0', bgLight: '#F2F8F7', text: '#4A9490' },
    red:    { stroke: '#E15759', bg: '#F9DEDE', bgLight: '#FCEDED', text: '#C84042' },
    yellow: { stroke: '#EDC948', bg: '#FBF2D8', bgLight: '#FDF8EB', text: '#C4A530' },
    gray:   { stroke: '#BAB0AC', bg: '#F0EDEC', bgLight: '#F7F5F4', text: '#9C928D' },
  }),

  // 15. dracula — Alucard Light (暗夜鲜亮)
  dracula: withSemantic({
    blue:   { stroke: '#036A96', bg: '#D6E8F0', bgLight: '#EAF3F7', text: '#036A96' },
    green:  { stroke: '#14710A', bg: '#D7EBD5', bgLight: '#EBF5EA', text: '#14710A' },
    orange: { stroke: '#A34D14', bg: '#EFDFD3', bgLight: '#F7EFE8', text: '#8A3E0E' },
    purple: { stroke: '#644AC9', bg: '#E2DDEF', bgLight: '#F0EDF7', text: '#644AC9' },
    teal:   { stroke: '#036A96', bg: '#D6E8F0', bgLight: '#EAF3F7', text: '#036A96' },
    red:    { stroke: '#CB3A2A', bg: '#F3DCD8', bgLight: '#F9EDEB', text: '#A82E20' },
    yellow: { stroke: '#846E15', bg: '#ECE9D7', bgLight: '#F5F3EB', text: '#6D5B0E' },
    gray:   { stroke: '#6C664B', bg: '#E6E5DE', bgLight: '#F2F2EE', text: '#6C664B' },
  }),

  // 16. catppuccin — Catppuccin Latte (甜蜜柔彩)
  catppuccin: withSemantic({
    blue:   { stroke: '#1E66F5', bg: '#D6E2FD', bgLight: '#EAF0FE', text: '#1E66F5' },
    green:  { stroke: '#40A02B', bg: '#DCEFD8', bgLight: '#EDF6EB', text: '#40A02B' },
    orange: { stroke: '#FE640B', bg: '#FFE2CC', bgLight: '#FFF0E5', text: '#D85000' },
    purple: { stroke: '#8839EF', bg: '#E6D8FD', bgLight: '#F2ECFE', text: '#7030CC' },
    teal:   { stroke: '#179299', bg: '#D6EEEF', bgLight: '#EAF6F7', text: '#179299' },
    red:    { stroke: '#D20F39', bg: '#F7D3DB', bgLight: '#FBE9ED', text: '#B00A2E' },
    yellow: { stroke: '#DF8E1D', bg: '#F8EBD6', bgLight: '#FCF4EA', text: '#C07A15' },
    gray:   { stroke: '#7C7F93', bg: '#E7E8EB', bgLight: '#F3F3F5', text: '#6C6F85' },
  }),

  // 17. one-dark — Atom One Dark 经典
  'one-dark': withSemantic({
    blue:   { stroke: '#61AFEF', bg: '#DFEEFB', bgLight: '#EFF6FD', text: '#4090CF' },
    green:  { stroke: '#98C379', bg: '#EDF2E7', bgLight: '#F5F8F2', text: '#6D9A50' },
    orange: { stroke: '#D19A66', bg: '#F4EBE0', bgLight: '#F9F4EF', text: '#B07840' },
    purple: { stroke: '#C678DD', bg: '#F1E6F6', bgLight: '#F8F2FB', text: '#A858C0' },
    teal:   { stroke: '#56B6C2', bg: '#DEF0F3', bgLight: '#EEF7F8', text: '#3A96A2' },
    red:    { stroke: '#E06C75', bg: '#F9E3E5', bgLight: '#FCF0F1', text: '#C04850' },
    yellow: { stroke: '#E5C07B', bg: '#F7F0E0', bgLight: '#FBF7EF', text: '#C09840' },
    gray:   { stroke: '#5C6370', bg: '#E1E3E5', bgLight: '#EFF0F2', text: '#5C6370' },
  }),

  // ─── 数据可视化专用 ───

  // 18. d3 — D3 Category10
  d3: withSemantic({
    blue:   { stroke: '#1F77B4', bg: '#D6E8F4', bgLight: '#EAF3F9', text: '#1F77B4' },
    green:  { stroke: '#2CA02C', bg: '#D9EDD9', bgLight: '#ECF5EC', text: '#228B22' },
    orange: { stroke: '#FF7F0E', bg: '#FFE5CC', bgLight: '#FFF2E5', text: '#D86A00' },
    purple: { stroke: '#9467BD', bg: '#EBE3F2', bgLight: '#F4F0F8', text: '#7B4FA0' },
    teal:   { stroke: '#17BECF', bg: '#D6F2F6', bgLight: '#EAF8FA', text: '#0E9EAE' },
    red:    { stroke: '#D62728', bg: '#F6D9D9', bgLight: '#FAECEC', text: '#B81E1E' },
    yellow: { stroke: '#BCBD22', bg: '#F2F2D8', bgLight: '#F8F8EB', text: '#9A9B18' },
    gray:   { stroke: '#7F7F7F', bg: '#E6E6E6', bgLight: '#F2F2F2', text: '#7F7F7F' },
  }),

  // 19. tableau — Tableau 10 官方
  tableau: withSemantic({
    blue:   { stroke: '#4E79A7', bg: '#DDE5EE', bgLight: '#EDF1F6', text: '#4E79A7' },
    green:  { stroke: '#59A14F', bg: '#DFEDDD', bgLight: '#EFF5ED', text: '#59A14F' },
    orange: { stroke: '#F28E2B', bg: '#FDE9D5', bgLight: '#FEF3EA', text: '#D47520' },
    purple: { stroke: '#B07AA1', bg: '#F0E6ED', bgLight: '#F7F2F5', text: '#9A5F8F' },
    teal:   { stroke: '#76B7B2', bg: '#E6F1F0', bgLight: '#F2F8F7', text: '#4A9490' },
    red:    { stroke: '#E15759', bg: '#F9DEDE', bgLight: '#FCEDED', text: '#C84042' },
    yellow: { stroke: '#EDC948', bg: '#FBF2D8', bgLight: '#FDF8EB', text: '#C4A530' },
    gray:   { stroke: '#BAB0AC', bg: '#F0EDEC', bgLight: '#F7F5F4', text: '#9C928D' },
  }),

  // 20. okabe-ito — 色盲安全 (Okabe & Ito, Nature 推荐)
  'okabe-ito': withSemantic({
    blue:   { stroke: '#0072B2', bg: '#CCE5F2', bgLight: '#E5F2F8', text: '#0072B2' },
    green:  { stroke: '#009E73', bg: '#CCF0E6', bgLight: '#E5F7F2', text: '#009E73' },
    orange: { stroke: '#E69F00', bg: '#F9ECCC', bgLight: '#FCF5E5', text: '#C48700' },
    purple: { stroke: '#CC79A7', bg: '#F4E5EE', bgLight: '#F9F1F6', text: '#B05E8C' },
    teal:   { stroke: '#009E73', bg: '#CCF0E6', bgLight: '#E5F7F2', text: '#009E73' },
    red:    { stroke: '#D55E00', bg: '#F6DFCC', bgLight: '#FAEFE5', text: '#B84E00' },
    yellow: { stroke: '#F0E442', bg: '#FBF6D8', bgLight: '#FDFAEB', text: '#C8B820' },
    gray:   { stroke: '#999999', bg: '#EBEBEB', bgLight: '#F5F5F5', text: '#999999' },
  }),

  // 21. tol-bright — Paul Tol Bright (色盲安全, 科学)
  'tol-bright': withSemantic({
    blue:   { stroke: '#4477AA', bg: '#DDE3ED', bgLight: '#EDF0F6', text: '#4477AA' },
    green:  { stroke: '#228833', bg: '#D8EDD9', bgLight: '#EBF5EC', text: '#1B6D28' },
    orange: { stroke: '#CCBB44', bg: '#F2EFD8', bgLight: '#F8F7EB', text: '#AA9C30' },
    purple: { stroke: '#AA3377', bg: '#EEDAE5', bgLight: '#F6ECF1', text: '#8E2860' },
    teal:   { stroke: '#66CCEE', bg: '#E0F4FA', bgLight: '#EFF9FC', text: '#40A8C8' },
    red:    { stroke: '#EE6677', bg: '#FBE0E3', bgLight: '#FDEEF0', text: '#D04858' },
    yellow: { stroke: '#CCBB44', bg: '#F2EFD8', bgLight: '#F8F7EB', text: '#AA9C30' },
    gray:   { stroke: '#BBBBBB', bg: '#F0F0F0', bgLight: '#F7F7F7', text: '#999999' },
  }),
};

// ─── Dark 模式色板（自动从 Light 色板派生所有 21 套）───

// Dark 模式 fill 派生：stroke 混黑 50%（加深方向）
function deriveFillDark(strokeHex) {
  const r = parseInt(strokeHex.slice(1, 3), 16);
  const g = parseInt(strokeHex.slice(3, 5), 16);
  const b = parseInt(strokeHex.slice(5, 7), 16);
  const mix = (c) => Math.round(c * 0.5);
  return '#' + [mix(r), mix(g), mix(b)].map(c => c.toString(16).padStart(2, '0')).join('');
}

// Lighten a hex color by mixing with white
function lightenHex(hex, ratio) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const mix = (c) => Math.round(c + (255 - c) * ratio);
  return '#' + [mix(r), mix(g), mix(b)].map(c => c.toString(16).padStart(2, '0')).join('');
}

// Darken a hex color by mixing with black
function darkenHex(hex, ratio) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const mix = (c) => Math.round(c * (1 - ratio));
  return '#' + [mix(r), mix(g), mix(b)].map(c => c.toString(16).padStart(2, '0')).join('');
}

// Auto-derive a dark palette from a light palette
function deriveDarkPalette(lightPalette) {
  const dark = {};
  for (const [key, color] of Object.entries(lightPalette)) {
    if (key === 'done' || key === 'active' || key === 'pending') continue; // semantic colors re-derived below
    dark[key] = {
      stroke: lightenHex(color.stroke, 0.3),
      fill: deriveFillDark(lightenHex(color.stroke, 0.3)),
      bg: darkenHex(color.stroke, 0.6),
      bgLight: darkenHex(color.stroke, 0.75),
      text: lightenHex(color.stroke, 0.45),
    };
  }
  // Re-derive semantic from base colors
  dark.done = { ...dark.gray };
  dark.active = { ...dark.green };
  dark.pending = { ...dark.orange };
  return dark;
}

const PALETTES_DARK = {};
for (const [name, palette] of Object.entries(PALETTES)) {
  PALETTES_DARK[name] = deriveDarkPalette(palette);
}

// ─── API ───

const PALETTE_NAMES = Object.keys(PALETTES);

function getPalette(name, mode) {
  if (mode === 'dark') {
    return PALETTES_DARK[name] || PALETTES_DARK.default;
  }
  return PALETTES[name] || PALETTES.default;
}

function listPalettes() {
  return PALETTE_NAMES;
}

module.exports = { PALETTES, PALETTES_DARK, getPalette, listPalettes, PALETTE_NAMES };
