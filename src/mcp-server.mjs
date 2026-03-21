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

const require = createRequire(import.meta.url);

// ─── 现有模块（CJS）───
const { validateConfig, suggestImprovements } = require("../lib/validate.js");
const { checkFidelity, checkQuality } = require("../lib/validate-output.js");
const { setColorTheme, listPalettes } = require("../lib/elements.js");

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
      { id: "start", type: "diamond", text: "开始" },
      { id: "review", type: "rect", text: "审核" },
      { id: "end", type: "diamond", text: "完成" },
    ],
    edges: [
      { from: "start", to: "review" },
      { from: "review", to: "end" },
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
          text: `生成失败: ${err.message}`,
        }],
        isError: true,
      };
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
  },
);

// ─── Tool: list_generators ───
server.tool(
  "list_generators",
  "列出所有可用的图表类型、适用场景和最小 config 示例",
  {},
  async () => {
    const list = GENERATOR_TYPES.map(type => ({
      type,
      description: GENERATORS[type].desc,
      example: EXAMPLES[type],
    }));

    return {
      content: [{
        type: "text",
        text: JSON.stringify(list, null, 2),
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
