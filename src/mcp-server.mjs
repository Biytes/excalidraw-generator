#!/usr/bin/env node
/**
 * Excalidraw Generators — MCP Server
 *
 * 单入口 + 类型路由，暴露 3 个 tool：
 *   generate_diagram  — JSON config → excalidraw JSON（含入口/出口校验）
 *   list_generators   — 返回 12 种类型 + 最小 config 示例
 *   validate_config   — 校验 config 合法性
 *
 * 启动：node src/mcp-server.mjs（stdio transport）
 * 配置：.claude.json → mcpServers.excalidraw
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createRequire } from "module";
import { execFile } from "child_process";
import { promisify } from "util";
import { writeFileSync, unlinkSync, existsSync } from "fs";
import { tmpdir } from "os";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const execFileAsync = promisify(execFile);

const __dirname = dirname(fileURLToPath(import.meta.url));

const require = createRequire(import.meta.url);

// ─── 现有模块（CJS）───
const { validateConfig, suggestImprovements } = require("../lib/validate.js");
const { checkFidelity, checkQuality } = require("../lib/validate-output.js");
const { setColorTheme, listPalettes } = require("../lib/elements.js");
const { applyOrganic } = require("../lib/organic.js");

// ─── Generator 注册表 ───
const GENERATORS = {
  gantt:     { fn: require("../generators/gantt.js").generateGantt,         desc: "项目排期、sprint 规划、甘特图" },
  timeline:  { fn: require("../generators/timeline.js").generateTimeline,   desc: "阶段条、生命周期、时间线" },
  flowchart: { fn: require("../generators/flowchart.js").generateFlowchart, desc: "业务流程、审批流、决策树" },
  layered:   { fn: require("../generators/layered.js").generateLayered,     desc: "系统架构、模块分层" },
  barchart:  { fn: require("../generators/barchart.js").generateBarchart,   desc: "数据对比、柱状图" },
  mindmap:   { fn: require("../generators/mindmap.js").generateMindmap,     desc: "模块拆解、知识结构、脑图" },
  milestone: { fn: require("../generators/milestone.js").generateMilestone, desc: "里程碑、关键节点" },
  stepper:   { fn: require("../generators/stepper.js").generateStepper,     desc: "步骤条、流水线、进度" },
  cardgrid:  { fn: require("../generators/cardgrid.js").generateCardgrid,   desc: "卡片网格、方案对比" },
  matrix:    { fn: require("../generators/matrix.js").generateMatrix,       desc: "2x2 矩阵、SWOT、优先级" },
  table:     { fn: require("../generators/table.js").generateTable,         desc: "对比表格" },
  profile:   { fn: require("../generators/profile.js").generateProfile,     desc: "综合信息图、多板块混排" },
};

const GENERATOR_TYPES = Object.keys(GENERATORS);

let _generating = false;

// ─── CJK Auto-Layout ───
const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\uF900-\uFAFF]/;

/** 检测 config 中是否包含 CJK 文本 */
function hasCJK(obj) {
  if (!obj) return false;
  if (typeof obj === 'string') return CJK_RE.test(obj);
  if (Array.isArray(obj)) return obj.some(hasCJK);
  if (typeof obj === 'object') return Object.values(obj).some(hasCJK);
  return false;
}

/** CJK 场景下自动扩大 layout 参数（如果用户没手动指定） */
const CJK_LAYOUT_BOOST = {
  milestone: { cardW: 200 },
  stepper:   { descMaxW: 200 },
  gantt:     { labelWidth: 160, canvasWidth: 1600 },
  mindmap:   { levelGap: 180 },
  matrix:    { cellW: 400, itemFontSize: 14 },
  barchart:  { canvasWidth: 900 },
};

function applyCJKLayout(type, config) {
  if (!hasCJK(config)) return;
  const boost = CJK_LAYOUT_BOOST[type];
  if (!boost) return;
  if (!config.layout) config.layout = {};
  for (const [key, val] of Object.entries(boost)) {
    if (config.layout[key] === undefined) {
      config.layout[key] = val;
    }
  }
}

// ─── 最小 config 示例 ───
const EXAMPLES = {
  gantt: {
    title: "Sprint 1",
    groups: [{ name: "Dev", tasks: [
      { name: "Feature A", start: "2026-03-10", end: "2026-03-20" },
      { name: "Feature B", start: "2026-03-20", end: "2026-04-01" },
    ]}],
  },
  flowchart: {
    title: "审批流程",
    nodes: [
      { id: "start", label: "提交申请", color: "blue" },
      { id: "check", type: "diamond", label: "审批通过?", color: "orange" },
      { id: "approve", label: "执行", color: "green" },
      { id: "reject", label: "驳回修改", color: "red" },
    ],
    edges: [
      { from: "start", to: "check" },
      { from: "check", to: "approve", label: "是" },
      { from: "check", to: "reject", label: "否" },
    ],
  },
  barchart: {
    title: "Q1 数据",
    data: [
      { label: "模块 A", value: 120 },
      { label: "模块 B", value: 340 },
      { label: "模块 C", value: 200 },
    ],
  },
  timeline: {
    title: "项目阶段",
    phases: [
      { name: "调研", color: "blue" },
      { name: "开发", color: "orange" },
      { name: "上线", color: "green" },
    ],
  },
  mindmap: {
    title: "技术栈",
    root: {
      text: "前端",
      children: [
        { text: "框架", children: [{ text: "Vue" }, { text: "React" }] },
        { text: "工具", children: [{ text: "Vite" }, { text: "ESLint" }] },
      ],
    },
  },
  layered: {
    title: "系统架构",
    layers: [
      { name: "UI", color: "blue", items: [{ text: "H5" }, { text: "Web" }] },
      { name: "SDK", color: "green", items: [{ text: "核心" }, { text: "适配" }] },
      { name: "API", color: "orange", items: [{ text: "REST" }, { text: "gRPC" }] },
    ],
  },
  milestone: {
    title: "里程碑",
    items: [
      { name: "Kickoff", date: "3.1", color: "blue" },
      { name: "内测", date: "4.15", color: "orange" },
      { name: "正式上线", date: "5.1", color: "green" },
    ],
  },
  stepper: {
    title: "注册流程",
    steps: [
      { icon: "1", title: "注册", color: "blue", desc: "手机号注册" },
      { icon: "2", title: "验证", color: "orange", desc: "实名认证" },
      { icon: "3", title: "完成", color: "green", desc: "开始使用" },
    ],
  },
  cardgrid: {
    title: "方案对比",
    columns: 2,
    cards: [
      { title: "方案 A", color: "blue", bullets: ["优点 1", "优点 2"] },
      { title: "方案 B", color: "green", bullets: ["优点 1", "优点 2"] },
    ],
  },
  matrix: {
    title: "优先级矩阵",
    xAxis: { left: "低影响", right: "高影响" },
    yAxis: { top: "高紧急", bottom: "低紧急" },
    quadrants: [
      { title: "立即做", color: "red", items: ["任务 A"] },
      { title: "排期做", color: "orange", items: ["任务 B"] },
      { title: "委托做", color: "blue", items: ["任务 C"] },
      { title: "不做", color: "gray", items: ["任务 D"] },
    ],
  },
  table: {
    title: "方案对比",
    headers: ["维度", "方案 A", "方案 B"],
    rows: [
      ["成本", "高", "低"],
      ["时间", "8 周", "4 周"],
      ["风险", "中", "低"],
    ],
  },
  profile: {
    title: "项目概览",
    sections: [
      {
        title: "阶段", type: "stepper",
        steps: [
          { icon: "1", title: "调研", color: "green" },
          { icon: "2", title: "开发", color: "orange" },
        ],
      },
      {
        title: "风险", type: "bullets",
        items: ["风险点 A", "风险点 B"],
      },
    ],
  },
};

// ─── MCP Server ───
const server = new McpServer({
  name: "excalidraw-gen",
  version: "1.0.0",
  description: "Excalidraw 图表生成器 — 12 种图表类型，JSON config 驱动",
});

// ─── Tool: generate_diagram ───
server.tool(
  "generate_diagram",
  `生成 Excalidraw 图表。传入 type（图表类型）和 config（JSON 配置），返回 .excalidraw JSON。
支持的 type: ${GENERATOR_TYPES.join(", ")}。
完整 config 规格见 docs/generators.md，最小示例用 list_generators 获取。`,
  {
    type: z.enum(GENERATOR_TYPES).describe("图表类型"),
    config: z.record(z.any()).describe("图表配置 JSON"),
  },
  async ({ type, config }) => {
    if (_generating) {
      return { content: [{ type: "text", text: "另一个生成任务正在进行中，请稍后重试" }], isError: true };
    }
    _generating = true;
    try {
      // CJK 自动 layout 扩展
      applyCJKLayout(type, config);

      // 入口校验
      const configErrors = validateConfig(type, config);
      if (configErrors.length) {
        return {
          content: [{
            type: "text",
            text: `Config 校验失败:\n${configErrors.map(e => `  - ${e}`).join("\n")}`,
          }],
          isError: true,
        };
      }

      // 配色主题（每次请求独立）
      setColorTheme(config.colorTheme || 'default');

      // 生成
      const gen = GENERATORS[type];
      let result;
      try {
        result = gen.fn(config);
      } catch (err) {
        return {
          content: [{
            type: "text",
            text: `生成失败: ${err.message}\n${err.stack || ''}`,
          }],
          isError: true,
        };
      }

      // organic 后处理（config.organic 存在时应用自然化）
      if (config.organic && result.elements) {
        result.elements = applyOrganic(result.elements, config.organic);
      }

      // 出口校验
      const fidelityErrors = checkFidelity(type, config, result.elements);
      const qualityIssues = checkQuality(result.elements);

      if (fidelityErrors.length || qualityIssues.errors.length) {
        return {
          content: [{
            type: "text",
            text: `出口校验失败:\n${[...fidelityErrors, ...qualityIssues.errors].map(e => `  - ${e}`).join("\n")}`,
          }],
          isError: true,
        };
      }

      const warnings = qualityIssues.warnings.length
        ? `\n\n⚠️ 质量警告 (${qualityIssues.warnings.length}):\n${qualityIssues.warnings.map(w => `  - ${w}`).join("\n")}`
        : "";

      // 最佳实践建议（合法但可以更好的 config）
      const suggestions = suggestImprovements(type, config);
      const suggestText = suggestions.length
        ? `\n\n💡 改进建议 (${suggestions.length}):\n${suggestions.map(s => `  - ${s}`).join("\n")}`
        : "";

      return {
        content: [{
          type: "text",
          text: `生成成功: ${type}, ${result.elements.length} 个元素${warnings}${suggestText}\n\n${JSON.stringify(result)}`,
        }],
      };
    } finally {
      _generating = false;
    }
  },
);

// ─── Tool: list_generators ───
const FIELD_HINTS = {
  gantt: "groups[].tasks[]: name(必填), start/end(YYYY-MM-DD), status(done/active/pending), color | timeRange: [start, end] 数组",
  flowchart: "nodes[]: id(必填), label(文本), type(rect/diamond), color | edges[]: from/to(node id), label(边标签) | diamond 节点自动分叉（否/no/false 走右侧分支）",
  timeline: "phases[]: name(必填), color, start/end(可选日期)",
  barchart: "data[]: label(必填), value(数值), color",
  mindmap: "root: { text(必填), children[] } 递归结构",
  layered: "layers[]: name(必填), color, items[{text}]",
  milestone: "items[]: name(必填), date(显示文本), color",
  stepper: "steps[]: title(必填), desc(描述), icon(序号), color, status(done/active/pending)",
  cardgrid: "cards[]: title(必填), bullets[], tag, color | columns: 列数(默认2)",
  matrix: "xAxis: {left, right}, yAxis: {top, bottom}, quadrants[4]: {title, items[], color}",
  table: "headers: string[], rows: string[][]",
  profile: "sections[]: {title, type(stepper/bullets/cardgrid), ...对应type的字段}",
};

server.tool(
  "list_generators",
  "列出所有可用的图表类型、适用场景、字段说明和最小 config 示例",
  {},
  async () => {
    const commonOptions = {
      _note: "以下为所有类型通用的可选字段",
      style: "sketch(手绘风,默认) | formal(正式)",
      colorTheme: `可选配色: ${listPalettes().join(", ")}`,
      subtitle: "副标题(可选)",
      colors: "blue, green, orange, purple, teal, red, yellow, gray, done, active, pending",
    };

    const list = GENERATOR_TYPES.map(type => ({
      type,
      description: GENERATORS[type].desc,
      fields: FIELD_HINTS[type],
      example: EXAMPLES[type],
    }));

    return {
      content: [{
        type: "text",
        text: JSON.stringify({ commonOptions, generators: list }, null, 2),
      }],
    };
  },
);

// ─── Tool: validate_config ───
server.tool(
  "validate_config",
  `校验图表配置是否合法。在调用 generate_diagram 前可以先校验。
支持的 type: ${GENERATOR_TYPES.join(", ")}。`,
  {
    type: z.enum(GENERATOR_TYPES).describe("图表类型"),
    config: z.record(z.any()).describe("要校验的配置 JSON"),
  },
  async ({ type, config }) => {
    const errors = validateConfig(type, config);

    if (errors.length) {
      return {
        content: [{
          type: "text",
          text: `校验失败 (${errors.length} 个错误):\n${errors.map(e => `  - ${e}`).join("\n")}`,
        }],
      };
    }

    // 最佳实践建议
    const suggestions = suggestImprovements(type, config);
    const suggestText = suggestions.length
      ? `\n\n💡 改进建议 (${suggestions.length}):\n${suggestions.map(s => `  - ${s}`).join("\n")}`
      : "";

    return {
      content: [{
        type: "text",
        text: `校验通过 ✅${suggestText}`,
      }],
    };
  },
);

// ─── Tool: render_to_png ───
server.tool(
  "render_to_png",
  `将 .excalidraw JSON 渲染为 PNG 图片。

传入 excalidraw JSON 字符串和可选的输出路径，返回 PNG 文件绝对路径。
使用内置 Playwright 渲染器（scale=2）。`,
  {
    excalidraw_json: z.string().describe("完整的 .excalidraw JSON 字符串"),
    output_path: z.string().optional().describe("PNG 输出路径。不传则自动生成临时路径"),
    scale: z.number().optional().describe("缩放倍数，默认 2"),
  },
  async ({ excalidraw_json, output_path, scale }) => {
    try {
      const tmpFile = join(tmpdir(), `excalidraw-${Date.now()}.excalidraw`);
      writeFileSync(tmpFile, excalidraw_json, "utf-8");

      const pngPath = output_path || tmpFile.replace(".excalidraw", ".png");
      const renderDir = join(__dirname, "..", "render");
      const scaleArg = scale || 2;

      await execFileAsync("uv", ["run", "python", "render_excalidraw.py", tmpFile, "--output", pngPath, "--scale", String(scaleArg)], { timeout: 30000, cwd: renderDir });

      // 清理临时 excalidraw 文件
      try { unlinkSync(tmpFile); } catch {}

      if (!existsSync(pngPath)) {
        throw new Error("渲染完成但 PNG 文件未生成");
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({ png_path: pngPath, scale: scaleArg }, null, 2),
        }],
      };
    } catch (err) {
      return {
        content: [{
          type: "text",
          text: `渲染失败: ${err.message}\n${err.stack || ''}`,
        }],
        isError: true,
      };
    }
  },
);

// ─── Tool: generate_and_render ───
server.tool(
  "generate_and_render",
  `一步到位：JSON config → 生成 excalidraw → 渲染 PNG。
相当于 generate_diagram + render_to_png 的组合，省去中间步骤。
支持的 type: ${GENERATOR_TYPES.join(", ")}。`,
  {
    type: z.enum(GENERATOR_TYPES).describe("图表类型"),
    config: z.record(z.any()).describe("图表配置 JSON"),
    output_path: z.string().optional().describe("PNG 输出路径"),
    scale: z.number().optional().describe("缩放倍数，默认 2"),
  },
  async ({ type, config, output_path, scale }) => {
    if (_generating) {
      return { content: [{ type: "text", text: "另一个生成任务正在进行中，请稍后重试" }], isError: true };
    }
    _generating = true;
    try {
      // CJK 自动 layout 扩展
      applyCJKLayout(type, config);

      // 入口校验
      const configErrors = validateConfig(type, config);
      if (configErrors.length) {
        return {
          content: [{
            type: "text",
            text: `Config 校验失败:\n${configErrors.map(e => `  - ${e}`).join("\n")}`,
          }],
          isError: true,
        };
      }

      setColorTheme(config.colorTheme || 'default');

      // 生成
      const gen = GENERATORS[type];
      let result;
      try {
        result = gen.fn(config);
      } catch (err) {
        return {
          content: [{ type: "text", text: `生成失败: ${err.message}\n${err.stack || ''}` }],
          isError: true,
        };
      }

      // organic 后处理（config.organic 存在时应用自然化）
      if (config.organic && result.elements) {
        result.elements = applyOrganic(result.elements, config.organic);
      }

      // 出口校验
      const fidelityErrors = checkFidelity(type, config, result.elements);
      const qualityIssues = checkQuality(result.elements);

      if (fidelityErrors.length || qualityIssues.errors.length) {
        return {
          content: [{
            type: "text",
            text: `出口校验失败:\n${[...fidelityErrors, ...qualityIssues.errors].map(e => `  - ${e}`).join("\n")}`,
          }],
          isError: true,
        };
      }

      const warnings = qualityIssues.warnings;

      // 渲染 PNG
      try {
        const tmpFile = join(tmpdir(), `excalidraw-${Date.now()}.excalidraw`);
        writeFileSync(tmpFile, JSON.stringify(result), "utf-8");

        const pngPath = output_path || tmpFile.replace(".excalidraw", ".png");
        const renderDir = join(__dirname, "..", "render");
        const scaleArg = scale || 2;

        await execFileAsync("uv", ["run", "python", "render_excalidraw.py", tmpFile, "--output", pngPath, "--scale", String(scaleArg)], { timeout: 30000, cwd: renderDir });

        try { unlinkSync(tmpFile); } catch {}

        if (!existsSync(pngPath)) {
          throw new Error("渲染完成但 PNG 文件未生成");
        }

        const warningText = warnings.length
          ? `\n⚠️ 质量警告 (${warnings.length}):\n${warnings.map(w => `  - ${w}`).join("\n")}`
          : "";

        return {
          content: [{
            type: "text",
            text: `生成+渲染成功: ${type}, ${result.elements.length} 个元素${warningText}\n\n${JSON.stringify({ png_path: pngPath, type, element_count: result.elements.length }, null, 2)}`,
          }],
        };
      } catch (err) {
        return {
          content: [{ type: "text", text: `渲染失败: ${err.message}\n${err.stack || ''}` }],
          isError: true,
        };
      }
    } finally {
      _generating = false;
    }
  },
);

// ─── 启动 ───
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Excalidraw MCP Server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
