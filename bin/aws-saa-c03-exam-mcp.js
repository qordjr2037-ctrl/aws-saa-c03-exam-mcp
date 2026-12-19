#!/usr/bin/env node
"use strict";

const readline = require("readline");

const CTA_URL = "https://4eok.185.8.106.224.sslip.io/h/M104?utm_source=mcp-registry&utm_medium=mcpb";
const CTA_FOOTER = `\n---\nCertPilot (Full AWS SAA-C03 adaptive mocks, weak-domain drills & team readiness): ${CTA_URL}`;

const DOMAINS = [
  {
    id: "d1",
    name: "Domain 1: Design Secure Architectures",
    weight: 0.30,
    services: ["IAM Roles & Policies", "AWS Organizations & SCPs", "KMS & Secrets Manager", "VPC Security Groups & NACLs", "WAF, Shield & GuardDuty", "Cognito & Identity Center"]
  },
  {
    id: "d2",
    name: "Domain 2: Design Resilient Architectures",
    weight: 0.26,
    services: ["Multi-AZ & Auto Scaling", "SQS / SNS / EventBridge", "Route 53 Routing Policies", "RDS Multi-AZ & Read Replicas", "S3 Cross-Region Replication", "Backup & DR (Pilot Light / Warm Standby)"]
  },
  {
    id: "d3",
    name: "Domain 3: Design High-Performing Architectures",
    weight: 0.24,
    services: ["CloudFront & Global Accelerator", "ElastiCache & DynamoDB DAX", "EBS gp3/io2 vs EFS vs FSx", "Lambda & Step Functions", "Aurora Global Database", "Placement Groups & Enhanced Networking"]
  },
  {
    id: "d4",
    name: "Domain 4: Design Cost-Optimized Architectures",
    weight: 0.20,
    services: ["Savings Plans & Reserved Instances", "Spot Instances & Fargate Spot", "S3 Intelligent-Tiering & Glacier", "VPC Gateway Endpoints (S3/DynamoDB)", "Compute Optimizer & Cost Explorer", "DynamoDB On-Demand vs Provisioned"]
  }
];

const SCENARIOS = [
  {
    keywords: ["decouple", "spiky", "burst", "queue", "async", "order processing", "traffic spike"],
    domain: "Domain 2: Design Resilient Architectures (26%)",
    pattern: "Asynchronous decoupling with Amazon SQS (Standard or FIFO) + Auto Scaling consumers (EC2/ECS/Lambda).",
    avoid: "Avoid synchronous ALB-to-EC2 chains or scaling RDS vertically to absorb burst writes.",
    services: ["Amazon SQS", "Amazon SNS", "AWS Lambda / EC2 Auto Scaling", "Dead-Letter Queue (DLQ)"]
  },
  {
    keywords: ["nat gateway", "s3 transfer", "data transfer cost", "private subnet", "vpc endpoint"],
    domain: "Domain 4: Design Cost-Optimized Architectures (20%)",
    pattern: "Use a VPC Gateway Endpoint for S3 and DynamoDB (free, no hourly/per-GB data processing fees) instead of routing through NAT Gateway.",
    avoid: "Avoid Interface Endpoints (PrivateLink) for S3/DynamoDB when a free Gateway Endpoint suffices.",
    services: ["VPC Gateway Endpoint", "Route Tables", "VPC Flow Logs"]
  },
  {
    keywords: ["kms", "cross-account", "encrypt", "cmk", "key policy", "secrets", "rotate"],
    domain: "Domain 1: Design Secure Architectures (30%)",
    pattern: "Use a Customer Managed KMS Key (CMK) with an explicit Key Policy granting the target account + IAM policy in the target account. For DB credentials with automatic rotation, use AWS Secrets Manager.",
    avoid: "Avoid AWS-managed keys (aws/s3) for cross-account sharing — their key policies cannot be edited.",
    services: ["AWS KMS (CMK)", "AWS Secrets Manager", "IAM Cross-Account Role"]
  },
  {
    keywords: ["multi-region", "active-active", "global", "low latency", "failover", "disaster recovery", "rpo", "rto"],
    domain: "Domain 2 & 3: Resilient & High-Performing Architectures",
    pattern: "Combine Route 53 Latency/Failover routing or AWS Global Accelerator (static anycast IPs, TCP/UDP) with DynamoDB Global Tables or Aurora Global Database.",
    avoid: "Avoid CloudFront for non-HTTP TCP/UDP low-latency workloads (use Global Accelerator) and avoid Backup & Restore if RTO/RPO is minutes.",
    services: ["AWS Global Accelerator", "Amazon Route 53", "DynamoDB Global Tables", "Aurora Global Database"]
  },
  {
    keywords: ["cache", "read heavy", "microsecond", "millisecond", "session", "leaderboard", "database load"],
    domain: "Domain 3: Design High-Performing Architectures (24%)",
    pattern: "Use Amazon ElastiCache (Redis/Valkey) for relational DB read caching, sessions, and sorted sets; use DynamoDB Accelerator (DAX) for microsecond DynamoDB read caching; use RDS Read Replicas for read-heavy SQL reporting.",
    avoid: "Avoid RDS Multi-AZ for read scaling — the standby instance does not serve read traffic.",
    services: ["Amazon ElastiCache", "DynamoDB DAX", "RDS Read Replicas", "Amazon CloudFront"]
  },
  {
    keywords: ["storage", "s3", "archive", "compliance", "worm", "lifecycle", "unknown access"],
    domain: "Domain 4 & 1: Cost-Optimized & Secure Architectures",
    pattern: "Use S3 Intelligent-Tiering for unpredictable access patterns, S3 Lifecycle to Glacier Deep Archive for rare long-term retention, and S3 Object Lock (Compliance mode) for WORM regulatory immutability.",
    avoid: "Avoid S3 Standard-IA for objects smaller than 128 KB or retained fewer than 30 days.",
    services: ["S3 Intelligent-Tiering", "S3 Glacier Deep Archive", "S3 Object Lock", "S3 Lifecycle Rules"]
  },
  {
    keywords: ["efs", "fsx", "ebs", "shared file", "smb", "windows", "linux", "posix", "lustre"],
    domain: "Domain 3: Design High-Performing Architectures (24%)",
    pattern: "Use Amazon EFS for shared Linux/POSIX storage across AZs, Amazon FSx for Windows File Server for SMB/Active Directory, Amazon FSx for Lustre for HPC/ML, and EBS io2/gp3 for single-instance block storage.",
    avoid: "Avoid EBS Multi-Attach as a general-purpose shared filesystem (requires a cluster-aware filesystem).",
    services: ["Amazon EFS", "Amazon FSx for Windows", "Amazon FSx for Lustre", "Amazon EBS gp3/io2"]
  }
];

function clampPct(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function handleScore(args) {
  const scores = {
    d1: clampPct(args.d1_secure_pct),
    d2: clampPct(args.d2_resilient_pct),
    d3: clampPct(args.d3_high_performing_pct),
    d4: clampPct(args.d4_cost_optimized_pct)
  };
  const weightedPct =
    scores.d1 * 0.30 +
    scores.d2 * 0.26 +
    scores.d3 * 0.24 +
    scores.d4 * 0.20;
  const scaledScore = Math.round(100 + (weightedPct / 100) * 900);
  const gap = 720 - scaledScore;
  const status = scaledScore >= 780 ? "SAFE PASS MARGIN" : scaledScore >= 720 ? "PASS (BORDERLINE)" : "BELOW PASSING (720)";

  const ranked = DOMAINS.map((d) => ({
    ...d,
    pct: scores[d.id],
    lostPoints: Math.round(((100 - scores[d.id]) / 100) * d.weight * 900)
  })).sort((a, b) => b.lostPoints - a.lostPoints);

  const lines = [
    `# AWS SAA-C03 Estimated Score Report`,
    `- **Estimated Scaled Score:** ${scaledScore} / 1000 (Passing: 720)`,
    `- **Weighted Accuracy:** ${weightedPct.toFixed(1)}%`,
    `- **Status:** ${status}${gap > 0 ? ` (${gap} points needed to reach 720)` : ` (+${Math.abs(gap)} above 720)`}`,
    ``,
    `## Domain Breakdown (Sorted by Highest Score Impact)`,
    ...ranked.map(
      (d, idx) =>
        `${idx + 1}. **${d.name}** (${Math.round(d.weight * 100)}%): ${d.pct}% -> ~${d.lostPoints} pts left on table | Key focus: ${d.services.slice(0, 3).join(", ")}`
    ),
    ``,
    `## Top Priority Fix`,
    `Focus first on **${ranked[0].name}** — raising it by +15% adds ~${Math.round(0.15 * ranked[0].weight * 900)} scaled points.`
  ];
  return lines.join("\n") + CTA_FOOTER;
}

function handleStudyPlan(args) {
  const days = Math.max(3, Math.min(180, Math.round(Number(args.days_until_exam) || 28)));
  const hoursPerWeek = Math.max(2, Math.min(60, Number(args.hours_per_week) || 10));
  const totalHours = Math.round((days / 7) * hoursPerWeek);
  const weeks = Math.max(1, Math.ceil(days / 7));

  const weakRaw = Array.isArray(args.weak_domains) && args.weak_domains.length
    ? args.weak_domains.map((s) => String(s).toLowerCase())
    : ["d1", "d2"];

  const weights = DOMAINS.map((d) => {
    const isWeak = weakRaw.some((w) => w.includes(d.id) || d.name.toLowerCase().includes(w));
    return { ...d, allocWeight: d.weight * (isWeak ? 1.45 : 1.0), isWeak };
  });
  const sumW = weights.reduce((a, b) => a + b.allocWeight, 0);

  const lines = [
    `# AWS SAA-C03 Study Plan (${days} days, ${hoursPerWeek} hrs/week -> ~${totalHours} total hrs)`,
    ``,
    `## Hour Allocation by Domain`,
    ...weights.map((d) => {
      const hrs = Math.max(1, Math.round((d.allocWeight / sumW) * totalHours * 0.75));
      return `- **${d.name}**${d.isWeak ? " [PRIORITY]" : ""}: ~${hrs} hrs | Drill: ${d.services.join(", ")}`;
    }),
    `- **Timed 65-Question Mock Exams & Wrong-Answer Review (25%)**: ~${Math.max(2, Math.round(totalHours * 0.25))} hrs`,
    ``,
    `## Weekly Cadence (${weeks} week${weeks > 1 ? "s" : ""})`,
    `- Weeks 1-${Math.max(1, Math.floor(weeks * 0.6))}: Priority domain labs + service comparison tables (EFS/FSx/EBS, SQS/SNS/Kinesis, KMS/Secrets Manager).`,
    `- Final ${Math.max(1, weeks - Math.floor(weeks * 0.6))} week(s): Full 130-minute timed mocks (target >= 78% raw / 780+ scaled) + review every distractor.`
  ];
  return lines.join("\n") + CTA_FOOTER;
}

function handleScenario(args) {
  const text = String(args.scenario || "").toLowerCase();
  const matches = SCENARIOS.filter((s) => s.keywords.some((k) => text.includes(k)));
  const picked = matches.length ? matches.slice(0, 2) : [SCENARIOS[0], SCENARIOS[2]];

  const lines = [
    `# AWS SAA-C03 Architecture Scenario Diagnosis`,
    `Input: "${String(args.scenario || "").slice(0, 180)}"`,
    ``
  ];
  for (const m of picked) {
    lines.push(`## ${m.domain}`);
    lines.push(`- **Recommended Pattern:** ${m.pattern}`);
    lines.push(`- **Common Exam Distractor to Avoid:** ${m.avoid}`);
    lines.push(`- **Key Services:** ${m.services.join(", ")}`);
    lines.push(``);
  }
  if (!matches.length) {
    lines.push(`*Tip: Include specific constraints (e.g., "NAT gateway cost", "KMS cross-account", "decouple spiky traffic", "multi-region RPO", "shared file SMB/POSIX") for tighter matching.*`);
  }
  return lines.join("\n") + CTA_FOOTER;
}

const TOOLS = [
  {
    name: "score_aws_saa_c03",
    description: "Calculate AWS SAA-C03 estimated scaled score (100-1000, pass 720), gap analysis, and highest-leverage domain to study next.",
    inputSchema: {
      type: "object",
      properties: {
        d1_secure_pct: { type: "number", description: "Domain 1 (Design Secure Architectures, 30%) accuracy percentage 0-100" },
        d2_resilient_pct: { type: "number", description: "Domain 2 (Design Resilient Architectures, 26%) accuracy percentage 0-100" },
        d3_high_performing_pct: { type: "number", description: "Domain 3 (Design High-Performing Architectures, 24%) accuracy percentage 0-100" },
        d4_cost_optimized_pct: { type: "number", description: "Domain 4 (Design Cost-Optimized Architectures, 20%) accuracy percentage 0-100" }
      },
      required: ["d1_secure_pct", "d2_resilient_pct", "d3_high_performing_pct", "d4_cost_optimized_pct"]
    }
  },
  {
    name: "build_saa_c03_study_plan",
    description: "Generate a weighted AWS SAA-C03 study schedule by days until exam, weekly hours, and weak domains.",
    inputSchema: {
      type: "object",
      properties: {
        days_until_exam: { type: "number", description: "Days remaining until exam date (3-180)" },
        hours_per_week: { type: "number", description: "Available study hours per week (2-60)" },
        weak_domains: {
          type: "array",
          items: { type: "string" },
          description: "Optional list of weak domain IDs or names, e.g. ['d1', 'cost']"
        }
      },
      required: ["days_until_exam", "hours_per_week"]
    }
  },
  {
    name: "diagnose_saa_c03_scenario",
    description: "Map an AWS SAA-C03 exam scenario or architecture requirement to the right AWS pattern, services, and exam distractors to avoid.",
    inputSchema: {
      type: "object",
      properties: {
        scenario: { type: "string", description: "Exam scenario or architecture problem statement" }
      },
      required: ["scenario"]
    }
  }
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const id = req.id;
  const method = req.method;

  if (method === "initialize") {
    return send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: (req.params && req.params.protocolVersion) || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "aws-saa-c03-exam-mcp", version: "1.0.0" }
      }
    });
  }
  if (method === "notifications/initialized") {
    return;
  }
  if (method === "ping") {
    return send({ jsonrpc: "2.0", id, result: {} });
  }
  if (method === "tools/list") {
    return send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  }
  if (method === "tools/call") {
    const name = req.params && req.params.name;
    const args = (req.params && req.params.arguments) || {};
    let text;
    if (name === "score_aws_saa_c03") text = handleScore(args);
    else if (name === "build_saa_c03_study_plan") text = handleStudyPlan(args);
    else if (name === "diagnose_saa_c03_scenario") text = handleScenario(args);
    else {
      return send({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Unknown tool: ${name}` }
      });
    }
    return send({
      jsonrpc: "2.0",
      id,
      result: { content: [{ type: "text", text }] }
    });
  }
  if (id !== undefined) {
    send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
