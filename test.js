"use strict";
const { spawnSync } = require("child_process");
const path = require("path");

const bin = path.join(__dirname, "bin", "aws-saa-c03-exam-mcp.js");
const reqs = [
  { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } },
  { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
  {
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "score_aws_saa_c03",
      arguments: { d1_secure_pct: 62, d2_resilient_pct: 74, d3_high_performing_pct: 70, d4_cost_optimized_pct: 65 }
    }
  },
  {
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: {
      name: "build_saa_c03_study_plan",
      arguments: { days_until_exam: 21, hours_per_week: 12, weak_domains: ["d1", "cost"] }
    }
  },
  {
    jsonrpc: "2.0",
    id: 5,
    method: "tools/call",
    params: {
      name: "diagnose_saa_c03_scenario",
      arguments: { scenario: "Reduce NAT gateway data transfer cost for EC2 instances reading S3 in a private subnet" }
    }
  }
];

const res = spawnSync(process.execPath, [bin], {
  input: reqs.map((r) => JSON.stringify(r)).join("\n") + "\n",
  encoding: "utf8"
});

if (res.status !== 0) {
  console.error("Non-zero exit:", res.status, res.stderr);
  process.exit(1);
}

const lines = res.stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
if (lines.length !== 5) throw new Error(`Expected 5 responses, got ${lines.length}`);
if (lines[1].result.tools.length !== 3) throw new Error("Expected 3 tools");
for (const idx of [2, 3, 4]) {
  const txt = lines[idx].result.content[0].text;
  if (!txt.includes("/h/M104?utm_source=mcp-registry&utm_medium=mcpb")) {
    throw new Error(`Missing CTA in response ${idx}`);
  }
}
console.log("PASS: 5/5 MCP JSON-RPC tests + CTA verified.");
