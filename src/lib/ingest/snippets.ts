/**
 * The one example run used by both the public /ingest docs and the empty state
 * of the private /runs view, so what a buyer is told to send is exactly what the
 * private view tells them to send. Pure strings — no node built-ins.
 */

/** Used when the page is rendered on the server; in the browser the real origin wins. */
export const SITE_ORIGIN = "https://40cfdc8c9ada8c25d9620c8a9fd168fb.conew.app";

export const EXAMPLE_RUN = {
  agent: "claims-triage",
  sector: "insurance",
  startedAt: "2026-02-04T09:15:00Z",
  durationMs: 4200,
  principal: "adjuster@example.com",
  trigger: "new claim CL-10428",
  cost: { tokensIn: 3120, tokensOut: 640, usd: 0.031 },
  steps: [
    {
      index: 1,
      type: "prompt",
      ts: "2026-02-04T09:15:00Z",
      title: "Claim received",
      body: "Claim CL-10428: water damage, policy HO-88123, reported 2026-02-03.",
    },
    {
      index: 2,
      type: "completion",
      ts: "2026-02-04T09:15:02Z",
      title: "Classify claim",
      body: "Water damage, single peril, no injury reported. Route to standard adjuster queue.",
      detail: { prompt: "Classify this claim and pick a queue.", tokensIn: 2100, tokensOut: 320 },
    },
    {
      index: 3,
      type: "tool",
      ts: "2026-02-04T09:15:03Z",
      title: "Look up policy",
      body: "HO-88123 active, water damage covered, deductible 500 USD.",
      detail: { name: "policy_lookup", target: "https://api.example.com/policies/HO-88123", allowlisted: true, args: { policy: "HO-88123" } },
    },
    {
      index: 4,
      type: "decision",
      ts: "2026-02-04T09:15:04Z",
      title: "Route to standard queue",
      body: "Covered peril with an active policy, so no manual escalation.",
      detail: { options: ["standard_queue", "escalate_siu"], chosen: "standard_queue", rationale: "Policy active and peril covered." },
    },
  ],
};

export const exampleRunJson = JSON.stringify(EXAMPLE_RUN, null, 2);

export const curlExample = (base: string): string =>
  `cat > run.json <<'JSON'
${exampleRunJson}
JSON

curl -sS -X POST "${base}/api/ingest/run" \\
  -H "Authorization: Bearer $AGENTLENS_API_KEY" \\
  -H "Content-Type: application/json" \\
  --data @run.json`;

export const pythonExample = (base: string): string => `import json, os, urllib.request

run = json.load(open("run.json"))
req = urllib.request.Request(
    "${base}/api/ingest/run",
    data=json.dumps(run).encode("utf-8"),
    headers={
        "Authorization": f"Bearer {os.environ['AGENTLENS_API_KEY']}",
        "Content-Type": "application/json",
    },
    method="POST",
)
with urllib.request.urlopen(req) as resp:
    print(resp.status, resp.read().decode())`;

export const tsExample = (base: string): string => `const res = await fetch("${base}/api/ingest/run", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.AGENTLENS_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(run),
});
console.log(res.status, await res.json());`;
