// Turns qa-results/api-results.json (from `npm run test:api`) into a release-gate report.
// Usage: node scripts/qa-report.mjs [--threshold 95]
// Writes qa-results/report.md and qa-results/jira-bugs.csv, prints the verdict, exits 1 below the threshold.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";

const arg = process.argv.indexOf("--threshold");
const threshold = arg > -1 ? Number(process.argv[arg + 1]) : 95;
const input = "qa-results/api-results.json";
if (!existsSync(input)) {
  console.error(`No ${input}. Run: npm run test:api`);
  process.exit(2);
}

const SEVERITY = { S1: "Blocker", S2: "Major", S3: "Minor" };
const AREAS = { AUTH: "Authentication", ONB: "Onboarding", RCP: "Recipes", FH: "Fast Hacks", TRK: "Tracking", PRF: "Profile", SAV: "Saved items", SRCH: "Search & discovery" };
const OWNER = process.env.QA_DEFAULT_OWNER || "TBD (assign in triage)";

const run = JSON.parse(readFileSync(input, "utf8"));
const cases = [];
for (const file of run.testResults) {
  for (const t of file.assertionResults) {
    const m = /^\[([A-Z]+)-(\d+)\]\[(S\d)\]\s*(.*)$/.exec(t.title);
    if (!m) continue;
    cases.push({
      id: `${m[1]}-${m[2]}`,
      area: AREAS[m[1]] ?? m[1],
      sev: m[3],
      title: m[4],
      status: t.status === "passed" ? "passed" : t.status === "failed" ? "failed" : "skipped",
      message: (t.failureMessages?.[0] ?? "").split("\n")[0].slice(0, 300),
    });
  }
}

const count = (s) => cases.filter((c) => c.status === s).length;
const passed = count("passed"), failed = count("failed"), skipped = count("skipped");
const executed = passed + failed;
const rate = executed ? (passed / executed) * 100 : 0;
const rateAll = cases.length ? (passed / cases.length) * 100 : 0;
const complete = skipped === 0;
const verdict = rate >= threshold && complete ? "PASS" : rate >= threshold ? "INCOMPLETE" : "FAIL";

const byArea = {};
for (const c of cases) (byArea[c.area] ??= { passed: 0, failed: 0, skipped: 0 })[c.status]++;

const lines = [
  `# API integration test report`,
  ``,
  `Run: ${new Date(run.startTime ?? Date.now()).toISOString()}  ·  Gate: ${threshold}% of defined cases pass`,
  ``,
  `**Verdict: ${verdict}**`,
  ``,
  `| Defined | Executed | Passed | Failed | Skipped | Pass rate (executed) | Pass rate (all defined) |`,
  `|---|---|---|---|---|---|---|`,
  `| ${cases.length} | ${executed} | ${passed} | ${failed} | ${skipped} | ${rate.toFixed(1)}% | ${rateAll.toFixed(1)}% |`,
  ``,
  verdict === "INCOMPLETE"
    ? `The executed cases clear the gate, but ${skipped} defined case(s) were skipped (no QA account or writes not enabled). The gate is not signed off until they run.\n`
    : "",
  `## By area`,
  ``,
  `| Area | Passed | Failed | Skipped |`,
  `|---|---|---|---|`,
  ...Object.entries(byArea).map(([a, v]) => `| ${a} | ${v.passed} | ${v.failed} | ${v.skipped} |`),
  ``,
  `## Failures`,
  ``,
];
const fails = cases.filter((c) => c.status === "failed");
if (!fails.length) lines.push("None.", "");
else {
  lines.push(`| ID | Severity | Area | Case | Owner | Evidence |`, `|---|---|---|---|---|---|`);
  for (const c of fails) lines.push(`| ${c.id} | ${SEVERITY[c.sev]} | ${c.area} | ${c.title} | ${OWNER} | ${c.message.replace(/\|/g, "\\|")} |`);
  lines.push("");
}
if (skipped) {
  lines.push(`## Skipped`, ``, ...cases.filter((c) => c.status === "skipped").map((c) => `- ${c.id} (${SEVERITY[c.sev]}): ${c.title}`), ``);
}

mkdirSync("qa-results", { recursive: true });
writeFileSync("qa-results/report.md", lines.join("\n"));

// One row per failure, ready for Jira's CSV importer (map the columns on import).
const esc = (s) => `"${String(s).replace(/"/g, '""')}"`;
const csv = [
  ["Summary", "Issue Type", "Priority", "Labels", "Description"].join(","),
  ...fails.map((c) =>
    [
      esc(`[${c.id}] ${c.title}`),
      "Bug",
      c.sev === "S1" ? "Highest" : c.sev === "S2" ? "High" : "Medium",
      "qa-api-integration",
      esc(`Area: ${c.area}\nSeverity: ${SEVERITY[c.sev]}\nOwner: ${OWNER}\nEvidence: ${c.message}\nReproduce: npm run test:api (case ${c.id})`),
    ].join(","),
  ),
].join("\n");
writeFileSync("qa-results/jira-bugs.csv", csv);

console.log(lines.slice(0, 12).join("\n"));
console.log(`Full report: qa-results/report.md${fails.length ? " · bugs: qa-results/jira-bugs.csv" : ""}`);
process.exit(verdict === "FAIL" ? 1 : 0);
