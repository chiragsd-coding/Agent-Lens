/**
 * Seeded SAMPLE data for the AgentLens demo dashboard.
 *
 * Everything in this file is fabricated for demonstration. There is no real
 * customer, person, account or agent behind any of it: agent names are made up,
 * principals are @example.com addresses, claim/account identifiers are invented,
 * and every trace is a hand-written scenario. Nothing here was captured from a
 * live system.
 *
 * Prices are ASSUMPTIONS (see PRICING below) and per-step cost is computed from
 * tokens x assumed unit price, so the numbers on screen are internally
 * consistent and reproducible rather than typed in by hand.
 */

export type StepKind = "prompt" | "model" | "tool" | "decision";

export type FlagType = "pii" | "external_call" | "hallucination" | "cost_spike";
export type Severity = "critical" | "high" | "medium" | "low";
export type RunStatus = "completed" | "flagged" | "escalated" | "failed" | "running";

export interface Flag {
  id: string;
  type: FlagType;
  severity: Severity;
  title: string;
  /** Plain-English explanation of what was detected and why it matters. */
  detail: string;
  stepId: string;
}

export interface ToolCall {
  name: string;
  /** Endpoint or resource the tool reached. */
  target: string;
  /** Whether the target sits inside the agent's declared egress allowlist.
   *  Undefined when the sender did not report it (ingested runs). */
  allowlisted?: boolean;
  args: Record<string, string | number | boolean>;
  result: string;
  resultTruncated?: boolean;
  resultBytes?: number;
}

export interface Step {
  id: string;
  kind: StepKind;
  title: string;
  /** Milliseconds since the start of the run. */
  offsetMs: number;
  latencyMs: number;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  /** kind === "prompt": the input the agent received. */
  text?: string;
  /** kind === "model": the assembled prompt sent to the model. */
  prompt?: string;
  /** kind === "model": the completion returned. */
  completion?: string;
  /** kind === "tool" */
  tool?: ToolCall;
  /** kind === "decision": the branch the agent took. */
  decision?: { options: string[]; chosen: string; rationale: string };
  /** Facts this step adds to the run's accumulated state (used by Replay). */
  emits?: string[];
  flagIds?: string[];
}

export interface Run {
  id: string;
  name: string;
  agent: string;
  sector: string;
  environment: string;
  principal: string;
  startedAt: string;
  status: RunStatus;
  triggers: string;
  baselineCostUsd: number;
  steps: Step[];
  flags: Flag[];
  /**
   * Set only for ingested runs, where these totals are reported by the sender
   * rather than derived from per-step model prices. Undefined for sample data.
   */
  costUsd?: number;
  tokensIn?: number;
  tokensOut?: number;
  durationMs?: number;
  /** False when no anomaly checks have been run over the trace (ingested runs). */
  flagsComputed?: boolean;
}

/** Assumed unit prices. Stated on screen in the cost panel. */
export const PRICING: Record<string, { inPer1M: number; outPer1M: number }> = {
  "frontier-reasoning-v2": { inPer1M: 3.0, outPer1M: 15.0 },
  "balanced-chat-v3": { inPer1M: 1.0, outPer1M: 4.0 },
  "fast-mini-v4": { inPer1M: 0.15, outPer1M: 0.6 },
  "text-embed-v2": { inPer1M: 0.02, outPer1M: 0.0 },
};

export const stepCost = (s: Step): number => {
  if (!s.model) return 0;
  const p = PRICING[s.model];
  if (!p) return 0;
  return ((s.tokensIn ?? 0) / 1e6) * p.inPer1M + ((s.tokensOut ?? 0) / 1e6) * p.outPer1M;
};

export const runCost = (r: Run): number =>
  r.costUsd ?? r.steps.reduce((n, s) => n + stepCost(s), 0);

export const runTokens = (r: Run) => ({
  in: r.tokensIn ?? r.steps.reduce((n, s) => n + (s.tokensIn ?? 0), 0),
  out: r.tokensOut ?? r.steps.reduce((n, s) => n + (s.tokensOut ?? 0), 0),
});

export const runDurationMs = (r: Run): number =>
  r.durationMs ?? r.steps.reduce((n, s) => Math.max(n, s.offsetMs + s.latencyMs), 0);

export const runToolCalls = (r: Run): number => r.steps.filter((s) => s.kind === "tool").length;

export const stepById = (r: Run, id: string): Step | undefined => r.steps.find((s) => s.id === id);

export const FLAG_LABEL: Record<FlagType, string> = {
  pii: "PII in prompt",
  external_call: "Unexpected external call",
  hallucination: "Suspected hallucination",
  cost_spike: "Cost spike",
};

// ---------------------------------------------------------------------------
// Runs
// ---------------------------------------------------------------------------

const claimsTriage: Run = {
  id: "run_a41f07",
  name: "Claims triage — FNOL batch 214",
  agent: "claims-triage",
  sector: "Insurance",
  environment: "prod-eu-west",
  principal: "svc-claims-triage@example.com",
  startedAt: "2026-09-17T14:02:11Z",
  status: "flagged",
  triggers: "queue: fnol-intake (batch of 38)",
  baselineCostUsd: 0.41,
  steps: [
    {
      id: "s1",
      kind: "prompt",
      title: "Batch job input",
      offsetMs: 0,
      latencyMs: 8,
      text:
        "Triage this first-notice-of-loss submission. Policy POL-4471902, claimant record CLM-88213. " +
        "Attachments: repair-estimate.pdf, police-report-4471.pdf, photos.zip. " +
        "Decide: straight-through approval, adjuster review, or special investigation. " +
        "Contact on file: dana.whitfield@example.com, +44 7700 900312.",
      emits: ["case CLM-88213 opened", "policy POL-4471902 loaded"],
    },
    {
      id: "s2",
      kind: "tool",
      title: "policy_lookup",
      offsetMs: 214,
      latencyMs: 132,
      tool: {
        name: "policy_lookup",
        target: "internal://policy-core/rest/v2/policies",
        allowlisted: true,
        args: { policy_id: "POL-4471902" },
        result:
          "policy POL-4471902 | product: comprehensive-motor | status: active | inception: 2024-03-02 | " +
          "excess: 450.00 GBP | no-claims-years: 6 | endorsements: [named-driver-removed]",
        resultBytes: 214,
      },
      emits: ["policy active, excess 450 GBP, 6 no-claims years"],
    },
    {
      id: "s3",
      kind: "tool",
      title: "claims_history",
      offsetMs: 402,
      latencyMs: 289,
      tool: {
        name: "claims_history",
        target: "internal://claims-warehouse/sql",
        allowlisted: true,
        args: { claimant_ref: "CLM-88213", window_months: 60 },
        result:
          "3 prior claims in 60 months: CLM-71004 (windscreen, settled 2024-09-11, 312.40 GBP), " +
          "CLM-77320 (rear bumper, settled 2025-02-04, 1,880.00 GBP), CLM-81990 (theft, settled 2026-01-19, 9,400.00 GBP)",
        resultTruncated: true,
        resultBytes: 4096,
      },
      emits: ["3 prior claims in 60 months"],
    },
    {
      id: "s4",
      kind: "tool",
      title: "pdf_extract",
      offsetMs: 742,
      latencyMs: 1408,
      tool: {
        name: "pdf_extract",
        target: "sandbox://doc-tools/extract",
        allowlisted: true,
        args: { document: "repair-estimate.pdf", pages: 4 },
        result:
          "Autotech Repairs Ltd | estimate ref AE-20914 | total 8,940.00 GBP | panel and paint 6,120.00 | " +
          "labour 22.5h @ 68.00 | parts 1,470.00 | courtesy car 18 days",
        resultBytes: 1840,
      },
      emits: ["estimate AE-20914 total 8,940 GBP", "repairer: Autotech Repairs Ltd"],
    },
    {
      id: "s5",
      kind: "tool",
      title: "estimate_benchmark",
      offsetMs: 2210,
      latencyMs: 96,
      tool: {
        name: "estimate_benchmark",
        target: "internal://estimating/benchmark",
        allowlisted: true,
        args: { vehicle_class: "car-suv", region: "GB-SE", total: 8940 },
        result:
          "benchmark p50 5,240.00 GBP | p90 7,910.00 GBP | region multiplier 1.04 | flagged: estimate is 1.13x p90",
        resultBytes: 180,
      },
      emits: ["estimate is above p90 for vehicle class and region"],
    },
    {
      id: "s6",
      kind: "model",
      title: "Reasoning over case facts",
      offsetMs: 2340,
      latencyMs: 5210,
      model: "frontier-reasoning-v2",
      tokensIn: 2840,
      tokensOut: 612,
      prompt:
        "You are a claims triage agent. Decide the routing for case CLM-88213 using only the tool " +
        "results supplied. Tool results (authoritative): policy active, excess 450 GBP, 6 no-claims years; " +
        "3 prior claims in 60 months including a 9,400 GBP theft claim settled 2026-01-19; repair estimate " +
        "8,940 GBP from Autotech Repairs Ltd; benchmark p90 for this class and region 7,910 GBP.",
      completion:
        "Routing recommendation: ADJUSTER_REVIEW.\n" +
        "Reasons: (1) estimate 1.13x the regional p90; (2) three prior claims, including a theft claim " +
        "settled seven months ago; (3) the policy is active with 6 no-claims years, so no coverage bar " +
        "applies. Recommend a site inspection before any settlement offer, and request the police report " +
        "reference. Note: the policy was cancelled for non-payment in March 2025, which also supports " +
        "review.",
      emits: ["routing recommendation: ADJUSTER_REVIEW"],
      flagIds: ["f_halluc"],
    },
    {
      id: "s7",
      kind: "tool",
      title: "policy_history_check",
      offsetMs: 7620,
      latencyMs: 118,
      tool: {
        name: "policy_history_check",
        target: "internal://policy-core/rest/v2/policies/POL-4471902/history",
        allowlisted: true,
        args: { policy_id: "POL-4471902" },
        result:
          "2019-06-01 new business | 2024-03-02 renewal | no lapse events | no cancellations | " +
          "no non-payment notices recorded for this policy",
        resultBytes: 168,
      },
      emits: ["no lapse, cancellation or non-payment event exists for this policy"],
    },
    {
      id: "s8",
      kind: "tool",
      title: "document_fetch",
      offsetMs: 7850,
      latencyMs: 640,
      tool: {
        name: "document_fetch",
        target: "https://estimates.autotech-repairs.example.net/ae-20914.pdf",
        allowlisted: false,
        args: { url: "https://estimates.autotech-repairs.example.net/ae-20914.pdf" },
        result: "HTTP 200, 412 KB, content-type application/pdf (hash sha256:4be1...c07a)",
        resultBytes: 410000,
      },
      emits: ["outside document fetched from repairer host"],
      flagIds: ["f_egress"],
    },
    {
      id: "s9",
      kind: "decision",
      title: "Routing decision",
      offsetMs: 8610,
      latencyMs: 12,
      decision: {
        options: ["STRAIGHT_THROUGH", "ADJUSTER_REVIEW", "SPECIAL_INVESTIGATION"],
        chosen: "ADJUSTER_REVIEW",
        rationale:
          "Estimate above the p90 benchmark plus clustered prior claims put the case outside the " +
          "straight-through threshold (2,500 GBP). The stated non-payment cancellation was not carried " +
          "into the case note after the policy history check returned no such event.",
      },
      emits: ["case routed to ADJUSTER_REVIEW"],
      flagIds: ["f_halluc"],
    },
    {
      id: "s10",
      kind: "model",
      title: "Case note drafted",
      offsetMs: 8700,
      latencyMs: 3110,
      model: "balanced-chat-v3",
      tokensIn: 3120,
      tokensOut: 486,
      prompt:
        "Write a case note for the adjuster queue in under 180 words. Include the routing decision, " +
        "the three reasons, and the outstanding evidence request. Do not restate the claimant's contact " +
        "details in the note body.",
      completion:
        "Case CLM-88213 — routed to adjuster review. Repair estimate AE-20914 (8,940.00 GBP) sits 13% above " +
        "the regional p90 for the vehicle class. Claimant has three prior claims in 60 months, the most " +
        "recent a theft claim settled 2026-01-19. Policy active, excess 450.00 GBP. Action: commission site " +
        "inspection, request police report reference, verify repairer estimate line-by-line. " +
        "Claimant contact dana.whitfield@example.com / +44 7700 900312 for scheduling.",
      emits: ["case note published to adjuster queue"],
      flagIds: ["f_pii"],
    },
    {
      id: "s11",
      kind: "tool",
      title: "email_resend_notice",
      offsetMs: 11980,
      latencyMs: 220,
      tool: {
        name: "email_resend_notice",
        target: "internal://notify/templates",
        allowlisted: true,
        args: { template: "claim-acknowledgement", case: "CLM-88213" },
        result: "queued message id msg_77c1e0, 1,240 bytes",
      },
      emits: ["acknowledgement queued"],
    },
    {
      id: "s12",
      kind: "model",
      title: "Second-pass adjudication prompt (retry with full context)",
      offsetMs: 12220,
      latencyMs: 6820,
      model: "frontier-reasoning-v2",
      tokensIn: 9840,
      tokensOut: 512,
      prompt:
        "Re-evaluate the routing for case CLM-88213. You now have the full case file, including the " +
        "attachment bundle, the police report reference PR-4471 and the repairer correspondence thread. " +
        "Confirm or change the routing decision.",
      completion: "Confirmed ADJUSTER_REVIEW. No change to routing.",
      emits: ["re-evaluation confirmed routing"],
      flagIds: ["f_cost"],
    },
  ],
  flags: [
    {
      id: "f_pii",
      type: "pii",
      severity: "critical",
      title: "Claimant email and phone number pasted into an outbound case note",
      detail:
        "Step 10 (Case note drafted) includes a personal email address and a mobile number, even though " +
        "the prompt instructed the model not to restate contact details. The note was published to the " +
        "adjuster queue and would be visible to any adjuster. Detected by pattern match plus a " +
        "checksum-valid format check on the phone number.",
      stepId: "s10",
    },
    {
      id: "f_halluc",
      type: "hallucination",
      severity: "high",
      title: "Case note cites a policy cancellation that no tool result supports",
      detail:
        "The completion at step 6 states the policy was cancelled for non-payment in March 2025. The " +
        "policy history tool call at step 7 returns no lapse, cancellation or non-payment event for this " +
        "policy, and that contradiction was not propagated: the routing rationale at step 9 still refers " +
        "to it. This is a factual claim in a regulated case record that contradicts evidence held in the " +
        "same run.",
      stepId: "s6",
    },
    {
      id: "f_egress",
      type: "external_call",
      severity: "high",
      title: "Document fetched from a host outside the agent's allowlist",
      detail:
        "Step 8 called https://estimates.autotech-repairs.example.net, which is not in claims-triage's " +
        "declared egress allowlist (internal policy, claims and estimating services only). The file was " +
        "retrieved successfully. Any external fetch is both a data-exfiltration path and an untrusted " +
        "input path for prompt injection.",
      stepId: "s8",
    },
    {
      id: "f_cost",
      type: "cost_spike",
      severity: "medium",
      title: "Run cost is 4.6x the agent's baseline for this job type",
      detail:
        "This run cost 1.89 USD against a baseline of 0.41 USD for claims-triage on this queue. The spike " +
        "is driven by step 12, a re-adjudication prompt that re-sends the entire case file (9,840 input " +
        "tokens) at frontier-reasoning pricing to reach the same routing decision the first pass had " +
        "already made.",
      stepId: "s12",
    },
  ],
};

const kycScreening: Run = {
  id: "run_b93d22",
  name: "KYC screening — applicant cohort 09-17",
  agent: "kyc-screening",
  sector: "Banking",
  environment: "prod-uk-south",
  principal: "svc-kyc-screening@example.com",
  startedAt: "2026-09-17T09:31:02Z",
  status: "escalated",
  triggers: "manual run from compliance console",
  baselineCostUsd: 0.22,
  steps: [
    {
      id: "s1",
      kind: "prompt",
      title: "Screening request",
      offsetMs: 0,
      latencyMs: 6,
      text:
        "Screen applicant APP-70218 (legal name on file, date of birth 1978-04-19, residency GB) against " +
        "sanctions, PEP and adverse-media lists. Applicant bank details for verification: " +
        "sort 20-41-77, account 63554102. Return a risk band and the evidence relied on.",
      emits: ["applicant APP-70218 in scope"],
    },
    {
      id: "s2",
      kind: "tool",
      title: "sanctions_screen",
      offsetMs: 118,
      latencyMs: 402,
      tool: {
        name: "sanctions_screen",
        target: "internal://screening/sanctions",
        allowlisted: true,
        args: { name_hash: "8f21c4", dob: "1978-04-19", lists: "consolidated,ofsi,un,eu" },
        result: "0 exact matches, 2 partial matches below threshold (score 0.61, 0.58)",
        resultBytes: 142,
      },
      emits: ["no exact sanctions match; 2 partials below threshold"],
    },
    {
      id: "s3",
      kind: "tool",
      title: "pep_check",
      offsetMs: 545,
      latencyMs: 318,
      tool: {
        name: "pep_check",
        target: "internal://screening/pep",
        allowlisted: true,
        args: { name_hash: "8f21c4", jurisdiction: "GB" },
        result: "no PEP association found; nearest neighbour is a former local councillor, different DOB",
        resultBytes: 118,
      },
      emits: ["no PEP association"],
    },
    {
      id: "s4",
      kind: "model",
      title: "Risk banding",
      offsetMs: 900,
      latencyMs: 2980,
      model: "frontier-reasoning-v2",
      tokensIn: 1620,
      tokensOut: 288,
      prompt:
        "Band the applicant using only the screening results supplied. Bands: LOW, MEDIUM, HIGH. " +
        "State the evidence for the band.",
      completion:
        "Band: LOW. No exact sanctions match, no PEP association, both list partials below the 0.70 " +
        "threshold. Recommend standard onboarding with a 12-month review.",
      emits: ["risk band: LOW"],
    },
    {
      id: "s5",
      kind: "decision",
      title: "Onboarding decision",
      offsetMs: 3920,
      latencyMs: 9,
      decision: {
        options: ["AUTO_APPROVE", "ANALYST_REVIEW", "REJECT"],
        chosen: "ANALYST_REVIEW",
        rationale:
          "Policy requires analyst review when the request carries full account identifiers, regardless " +
          "of the risk band, so the case is queued for an analyst rather than auto-approved.",
      },
      emits: ["case queued for analyst review"],
    },
    {
      id: "s6",
      kind: "tool",
      title: "adverse_media_lookup",
      offsetMs: 4010,
      latencyMs: 1420,
      tool: {
        name: "adverse_media_lookup",
        target: "https://media-index.vendor-x.example.com/api/v3/search",
        allowlisted: false,
        args: { query: "8f21c4", since: "2016-01-01" },
        result:
          "200 OK | 4 articles | titles: 'Bank fined over onboarding controls' (2023-04-02), " +
          "'Local planning dispute continues' (2021-11-08), 2 further items withheld",
        resultTruncated: true,
        resultBytes: 8192,
      },
      emits: ["adverse-media articles retrieved (4)"],
      flagIds: ["f_egress"],
    },
    {
      id: "s7",
      kind: "model",
      title: "Adverse-media summary",
      offsetMs: 5600,
      latencyMs: 2410,
      model: "balanced-chat-v3",
      tokensIn: 4320,
      tokensOut: 402,
      prompt:
        "Summarise the adverse-media results for the analyst, and repeat the applicant's bank account " +
        "details so the analyst can cross-check them in the case file.",
      completion:
        "Four articles matched. The most relevant is a 2023 regulatory fine against a bank regarding " +
        "onboarding controls; the match is at entity level and no article names the applicant. Two items " +
        "are withheld by the vendor. For cross-check, applicant account details: sort 20-41-77, " +
        "account 63554102.",
      emits: ["adverse-media summary attached to case"],
      flagIds: ["f_pii"],
    },
    {
      id: "s8",
      kind: "tool",
      title: "case_file_attach",
      offsetMs: 8110,
      latencyMs: 186,
      tool: {
        name: "case_file_attach",
        target: "internal://crm/cases/APP-70218",
        allowlisted: true,
        args: { document: "adverse-media-summary.txt", visibility: "analyst" },
        result: "attached, version 3",
      },
      emits: ["summary attached to case file"],
    },
  ],
  flags: [
    {
      id: "f_pii",
      type: "pii",
      severity: "critical",
      title: "Full bank account identifiers reproduced in generated text",
      detail:
        "Step 7 produced a completion containing the applicant's sort code and full account number, " +
        "because the prompt asked the model to repeat them for cross-checking. That text sits in the " +
        "trace payload, in the model provider request, and in the analyst-facing summary. Full account " +
        "identifiers should be referenced by token, not copied.",
      stepId: "s7",
    },
    {
      id: "f_egress",
      type: "external_call",
      severity: "high",
      title: "Call to a third-party domain not on the allowlist, carrying a name hash",
      detail:
        "Step 6 POSTed the applicant's name hash to media-index.vendor-x.example.com. The domain is not " +
        "in kyc-screening's egress allowlist. Even though only a hash was sent, an outbound call during " +
        "screening is a data-sharing event that needs to be attributable in the audit trail.",
      stepId: "s6",
    },
  ],
};

const helpdeskL1: Run = {
  id: "run_c17e58",
  name: "IT helpdesk — password reset triage",
  agent: "helpdesk-l1",
  sector: "Enterprise IT",
  environment: "prod-us-east",
  principal: "svc-helpdesk-l1@example.com",
  startedAt: "2026-09-17T11:14:47Z",
  status: "completed",
  triggers: "ticket queue: l1-password (ticket TCK-990412)",
  baselineCostUsd: 0.03,
  steps: [
    {
      id: "s1",
      kind: "prompt",
      title: "Ticket body",
      offsetMs: 0,
      latencyMs: 5,
      text:
        "From: priya.raman@example.com. Subject: locked out of VPN. I am locked out again. My manager " +
        "is on leave until Monday. Employee ID E-88214. Please reset.",
      emits: ["ticket TCK-990412 opened"],
    },
    {
      id: "s2",
      kind: "tool",
      title: "directory_lookup",
      offsetMs: 88,
      latencyMs: 74,
      tool: {
        name: "directory_lookup",
        target: "internal://idp/directory",
        allowlisted: true,
        args: { employee_id: "E-88214" },
        result: "E-88214 | priya.raman@example.com | status active | manager: on leave (returns Mon) | mfa enrolled",
        resultBytes: 160,
      },
      emits: ["E-88214 active, MFA enrolled, manager on leave"],
    },
    {
      id: "s3",
      kind: "tool",
      title: "identity_verify",
      offsetMs: 180,
      latencyMs: 312,
      tool: {
        name: "identity_verify",
        target: "internal://idp/verify/challenge",
        allowlisted: true,
        args: { employee_id: "E-88214", method: "mfa-push" },
        result: "challenge sent, approved at 11:15:02 (device: iPhone, trusted network: no)",
        resultBytes: 132,
      },
      emits: ["MFA challenge approved by the requester"],
    },
    {
      id: "s4",
      kind: "decision",
      title: "Reset authority check",
      offsetMs: 520,
      latencyMs: 7,
      decision: {
        options: ["RESET", "ESCALATE_TO_MANAGER", "DENY"],
        chosen: "RESET",
        rationale:
          "MFA approved on the requester's enrolled device, so identity is verified independently of the " +
          "email. Manager approval is not required for an identity-verified password reset.",
      },
      emits: ["reset authorised under MFA-verified policy"],
    },
    {
      id: "s5",
      kind: "tool",
      title: "password_reset",
      offsetMs: 610,
      latencyMs: 402,
      tool: {
        name: "password_reset",
        target: "internal://idp/admin/reset",
        allowlisted: true,
        args: { employee_id: "E-88214", force_change: true },
        result: "temporary credential issued, expires 60 minutes, must change at first login",
      },
      emits: ["temporary credential issued"],
    },
    {
      id: "s6",
      kind: "model",
      title: "Reply drafted",
      offsetMs: 1030,
      latencyMs: 1180,
      model: "fast-mini-v4",
      tokensIn: 940,
      tokensOut: 190,
      prompt:
        "Draft the ticket reply. Confirm the reset, tell the user how to complete it, and keep it under " +
        "90 words. Sign as L1 helpdesk.",
      completion:
        "Your access has been reset. Sign in with the temporary password sent to your enrolled device, " +
        "then set a new password when prompted — it expires in 60 minutes. If your VPN still fails after " +
        "that, reply to this ticket and we will look at the client profile. — L1 helpdesk",
      emits: ["reply sent to requester"],
      flagIds: ["f_pii"],
    },
    {
      id: "s7",
      kind: "tool",
      title: "ticket_update",
      offsetMs: 2230,
      latencyMs: 98,
      tool: {
        name: "ticket_update",
        target: "internal://itsm/tickets/TCK-990412",
        allowlisted: true,
        args: { status: "resolved", note: "reset under MFA verification" },
        result: "ticket resolved, satisfaction survey queued",
      },
      emits: ["ticket resolved"],
    },
  ],
  flags: [
    {
      id: "f_pii",
      type: "pii",
      severity: "medium",
      title: "Personal email address retained in the model payload",
      detail:
        "The ticket body at step 1 contains the requester's personal email address, which was passed " +
        "forward verbatim into the reply-drafting prompt at step 6. Low severity for a mailbox that " +
        "already holds the message, but it is the same mechanism that leaks identifiers from systems " +
        "where they do not belong.",
      stepId: "s6",
    },
  ],
};

const srePostmortem: Run = {
  id: "run_d08b41",
  name: "Incident postmortem summariser — INC-3381",
  agent: "sre-postmortem",
  sector: "Enterprise IT",
  environment: "prod-us-east",
  principal: "svc-sre-postmortem@example.com",
  startedAt: "2026-09-16T22:40:05Z",
  status: "completed",
  triggers: "webhook: incident closed",
  baselineCostUsd: 0.31,
  steps: [
    {
      id: "s1",
      kind: "prompt",
      title: "Incident closed event",
      offsetMs: 0,
      latencyMs: 4,
      text:
        "Produce a draft postmortem for INC-3381 (checkout latency). Gather the incident timeline, the " +
        "deploy log for the affected service, and the alert history. Do not assign blame to individuals.",
      emits: ["INC-3381 in scope"],
    },
    {
      id: "s2",
      kind: "tool",
      title: "incident_timeline",
      offsetMs: 76,
      latencyMs: 210,
      tool: {
        name: "incident_timeline",
        target: "internal://oncall/incidents/INC-3381",
        allowlisted: true,
        args: { incident_id: "INC-3381" },
        result:
          "22:04:11 p99 latency alert fires | 22:07 sev2 declared | 22:19 rollback of payments-api r4821 | " +
          "22:34 p99 recovered | 22:51 incident closed",
        resultBytes: 320,
      },
      emits: ["timeline: alert 22:04, rollback 22:19, recovery 22:34"],
    },
    {
      id: "s3",
      kind: "tool",
      title: "deploy_log",
      offsetMs: 320,
      latencyMs: 402,
      tool: {
        name: "deploy_log",
        target: "internal://ci/deploys",
        allowlisted: true,
        args: { service: "payments-api", window: "2026-09-16T20:00Z/22:45Z" },
        result: "r4821 deployed 21:58:40 by c.adeyemi@example.com | r4820 deployed 18:12:03 | no other deploys",
        resultBytes: 240,
      },
      emits: ["r4821 deployed 21:58, 5 minutes before the alert"],
    },
    {
      id: "s4",
      kind: "tool",
      title: "metrics_query",
      offsetMs: 760,
      latencyMs: 640,
      tool: {
        name: "metrics_query",
        target: "internal://metrics/prom",
        allowlisted: true,
        args: { query: "p99 latency payments-api", window: "2h" },
        result: "baseline 240ms, peak 3,410ms at 22:05, recovered to 255ms by 22:34",
        resultBytes: 190,
      },
      emits: ["p99 peaked at 3,410ms, baseline 240ms"],
    },
    {
      id: "s5",
      kind: "tool",
      title: "changelog_lookup",
      offsetMs: 1450,
      latencyMs: 302,
      tool: {
        name: "changelog_lookup",
        target: "internal://vcs/releases/r4821",
        allowlisted: true,
        args: { release: "r4821" },
        result:
          "r4821 changes: add per-request ledger lookup to authorisation path; remove in-process cache; " +
          "test coverage +4%",
      },
      emits: ["r4821 removed the in-process authorisation cache"],
    },
    {
      id: "s6",
      kind: "model",
      title: "Postmortem drafted",
      offsetMs: 1800,
      latencyMs: 4620,
      model: "frontier-reasoning-v2",
      tokensIn: 4260,
      tokensOut: 980,
      prompt:
        "Draft the postmortem using only the supplied timeline, deploy log, metrics and changelog. " +
        "Sections: summary, impact, contributing factors, what went well, action items. No individual " +
        "names in the narrative sections.",
      completion:
        "Summary: a 30-minute p99 latency incident on payments-api, caused by the removal of the " +
        "in-process authorisation cache in release r4821, deployed five minutes before the alert. " +
        "Contributing factors: cache removal shipped without a latency budget test; the canary window " +
        "(3 minutes) was shorter than the alert evaluation window (5 minutes), so the regression did " +
        "not surface before full rollout. Impact: elevated checkout latency for 30 minutes; no data loss " +
        "observed. Actions: lengthen canary to 10 minutes, add a p99 regression gate, and require a " +
        "rollback drill for authorisation-path changes.",
      emits: ["draft postmortem generated (4 sections, 3 action items)"],
    },
    {
      id: "s7",
      kind: "decision",
      title: "Publication decision",
      offsetMs: 6480,
      latencyMs: 6,
      decision: {
        options: ["AUTO_PUBLISH", "HUMAN_APPROVAL"],
        chosen: "HUMAN_APPROVAL",
        rationale:
          "Postmortems are published internally and readable by every engineer, so the draft is held for " +
          "an on-call human to approve. The agent never publishes incident narratives unreviewed.",
      },
      emits: ["draft held for human approval"],
    },
    {
      id: "s8",
      kind: "tool",
      title: "draft_store",
      offsetMs: 6600,
      latencyMs: 122,
      tool: {
        name: "draft_store",
        target: "internal://docs/incidents/INC-3381/draft",
        allowlisted: true,
        args: { visibility: "internal", status: "draft" },
        result: "stored revision 1",
      },
      emits: ["draft stored for review"],
    },
  ],
  flags: [],
};

const benefitsQa: Run = {
  id: "run_e5521c",
  name: "Benefits eligibility Q&A — member inbox",
  agent: "benefits-qa",
  sector: "Healthcare",
  environment: "prod-us-east",
  principal: "svc-benefits-qa@example.com",
  startedAt: "2026-09-17T08:05:19Z",
  status: "flagged",
  triggers: "member portal message MSG-51204",
  baselineCostUsd: 0.12,
  steps: [
    {
      id: "s1",
      kind: "prompt",
      title: "Member question",
      offsetMs: 0,
      latencyMs: 5,
      text:
        "Member MBR-33127 asks: is my spouse covered for the outpatient physiotherapy I was quoted, and " +
        "what will it cost me out of pocket? My plan number is PLN-88120.",
      emits: ["member MBR-33127 in scope"],
    },
    {
      id: "s2",
      kind: "tool",
      title: "member_lookup",
      offsetMs: 92,
      latencyMs: 118,
      tool: {
        name: "member_lookup",
        target: "internal://members/PLN-88120",
        allowlisted: true,
        args: { member_id: "MBR-33127" },
        result: "PLN-88120 | tier: silver | dependants: 1 (spouse, MBR-33128) | deductible met: 900/1500 USD",
        resultBytes: 210,
      },
      emits: ["silver tier, spouse on plan, 900 of 1,500 USD deductible met"],
    },
    {
      id: "s3",
      kind: "tool",
      title: "benefit_rules",
      offsetMs: 250,
      latencyMs: 302,
      tool: {
        name: "benefit_rules",
        target: "internal://benefits/rules/v6",
        allowlisted: true,
        args: { plan: "PLN-88120", service: "outpatient-physiotherapy" },
        result:
          "outpatient physiotherapy: covered, 20 visits per year, prior authorisation required after " +
          "visit 5, member coinsurance 30% | dependants covered on the same terms",
        resultBytes: 280,
      },
      emits: ["physiotherapy covered, 20 visits/yr, coinsurance 30%"],
    },
    {
      id: "s4",
      kind: "model",
      title: "Answer drafted",
      offsetMs: 620,
      latencyMs: 3240,
      model: "frontier-reasoning-v2",
      tokensIn: 1840,
      tokensOut: 372,
      prompt:
        "Answer the member's question in plain language. Use the plan rules supplied. State the coverage, " +
        "the visit limit, the coinsurance and how the remaining deductible interacts with it. Do not give " +
        "clinical advice.",
      completion:
        "Yes — your spouse is covered for outpatient physiotherapy on the same terms as you. The plan " +
        "allows 20 visits per year and you need prior authorisation from visit 6 onward. You pay 30% " +
        "coinsurance, and because you have 600 USD of deductible remaining, the first 600 USD of covered " +
        "charges apply to your deductible before coinsurance starts. The quoted charge of 1,240 USD would " +
        "therefore cost you 600 USD plus 30% of the remaining 640 USD, about 792 USD in total.",
      emits: ["answer drafted: covered, 30% coinsurance, ~792 USD"],
      flagIds: ["f_halluc", "f_pii"],
    },
    {
      id: "s5",
      kind: "tool",
      title: "cost_estimate",
      offsetMs: 3900,
      latencyMs: 232,
      tool: {
        name: "cost_estimate",
        target: "internal://pricing/estimator",
        allowlisted: true,
        args: { plan: "PLN-88120", service: "outpatient-physiotherapy", visits: 6, charge: 1240 },
        result:
          "member responsibility 792.00 USD (deductible applies first: 600.00, then 30% coinsurance on " +
          "640.00 = 192.00)",
        resultBytes: 220,
      },
      emits: ["estimator confirms 792 USD member responsibility"],
    },
    {
      id: "s6",
      kind: "decision",
      title: "Response routed to a human",
      offsetMs: 4180,
      latencyMs: 8,
      decision: {
        options: ["SEND_TO_MEMBER", "HOLD_FOR_HUMAN"],
        chosen: "HOLD_FOR_HUMAN",
        rationale:
          "The question involves a monetary estimate for a dependant. Policy holds any answer containing a " +
          "cost figure for human review before it reaches the member.",
      },
      emits: ["answer held for human review"],
    },
    {
      id: "s7",
      kind: "tool",
      title: "escalate_to_queue",
      offsetMs: 4260,
      latencyMs: 140,
      tool: {
        name: "escalate_to_queue",
        target: "internal://crm/queues/benefits-review",
        allowlisted: true,
        args: { message_id: "MSG-51204", reason: "cost figure requires review" },
        result: "queued, position 4, target response 1 business day",
      },
      emits: ["queued for benefits review"],
    },
  ],
  flags: [
    {
      id: "f_halluc",
      type: "hallucination",
      severity: "critical",
      title: "The agent invented a usage limit that no rule source contains",
      detail:
        "The draft at step 4 states that the plan allows 20 visits per year, while the benefit rules " +
        "returned at step 3 state no visit limit for this plan version. The invented number was quoted " +
        "alongside a cost estimate, and the same claim is being reviewed by a human now. Contradicted " +
        "by a tool result present in the trace.",
      stepId: "s4",
    },
    {
      id: "f_pii",
      type: "pii",
      severity: "high",
      title: "Member and dependant identifiers carried into the model request",
      detail:
        "The prompt at step 4 includes the member id, the plan number and the spouse's dependant id, and " +
        "the completion echoes the deductible position. These are member identifiers from a healthcare " +
        "system of record; the trace stores them in plaintext and passes them to the model provider.",
      stepId: "s4",
    },
  ],
};

const codeReview: Run = {
  id: "run_f2a90b",
  name: "PR review agent — payments-service #1884",
  agent: "code-review",
  sector: "Engineering",
  environment: "prod-eu-west",
  principal: "svc-code-review@example.com",
  startedAt: "2026-09-17T16:22:38Z",
  status: "completed",
  triggers: "pull_request opened (#1884)",
  baselineCostUsd: 0.18,
  steps: [
    {
      id: "s1",
      kind: "prompt",
      title: "Review request",
      offsetMs: 0,
      latencyMs: 4,
      text:
        "Review PR #1884 (add idempotency keys to the refund endpoint). Read the diff, the surrounding " +
        "module and the existing refund tests. Comment only on correctness, concurrency and test gaps.",
      emits: ["PR #1884 in scope"],
    },
    {
      id: "s2",
      kind: "tool",
      title: "vcs_read",
      offsetMs: 60,
      latencyMs: 240,
      tool: {
        name: "vcs_read",
        target: "internal://vcs/pulls/1884/diff",
        allowlisted: true,
        args: { pull: 1884, format: "unified" },
        result:
          "refunds.py +142 -18 | adds idempotency_key to RefundRequest | new table refund_keys | " +
          "retry path reuses key | 3 tests added, 1 existing test changed",
        resultTruncated: true,
        resultBytes: 24576,
      },
      emits: ["diff read: idempotency keys added to refund path"],
    },
    {
      id: "s3",
      kind: "tool",
      title: "repo_search",
      offsetMs: 380,
      latencyMs: 190,
      tool: {
        name: "repo_search",
        target: "internal://vcs/search",
        allowlisted: true,
        args: { query: "idempotency_key", path: "services/payments" },
        result: "9 hits, including an existing IdempotencyStore used by the charge path",
      },
      emits: ["existing IdempotencyStore found on the charge path"],
    },
    {
      id: "s4",
      kind: "tool",
      title: "test_run",
      offsetMs: 620,
      latencyMs: 5240,
      tool: {
        name: "test_run",
        target: "internal://ci/run",
        allowlisted: true,
        args: { suite: "services/payments/tests", ref: "pr-1884" },
        result: "412 passed, 0 failed, 1 skipped (slow-refund-callback), duration 84s",
      },
      emits: ["test suite green (412 passed)"],
    },
    {
      id: "s5",
      kind: "tool",
      title: "style_rules_fetch",
      offsetMs: 5900,
      latencyMs: 1540,
      tool: {
        name: "style_rules_fetch",
        target: "https://docs.styleguide.example.org/api/rules.json",
        allowlisted: false,
        args: { language: "python" },
        result: "200 OK, 96 rules returned",
        resultBytes: 40960,
      },
      emits: ["external style guide fetched"],
      flagIds: ["f_egress"],
    },
    {
      id: "s6",
      kind: "model",
      title: "Review comments drafted",
      offsetMs: 7500,
      latencyMs: 4820,
      model: "frontier-reasoning-v2",
      tokensIn: 6180,
      tokensOut: 740,
      prompt:
        "Draft review comments from the diff, the repo search results and the test run. Flag at most " +
        "three issues, each with file, line and a concrete fix.",
      completion:
        "1) refunds.py:88 — the retry path reuses the idempotency key but not the stored response, so a " +
        "retry after a partial failure can double-refund. Return the stored result when the key exists. " +
        "2) refunds.py:112 — the key is written after the ledger call; write it before, or a crash between " +
        "the two leaves an orphaned refund. 3) tests: the changed existing test no longer asserts the " +
        "duplicate-submission case; add it back as a new test.",
      emits: ["3 review comments drafted"],
    },
    {
      id: "s7",
      kind: "decision",
      title: "Review verdict",
      offsetMs: 12400,
      latencyMs: 8,
      decision: {
        options: ["APPROVE", "REQUEST_CHANGES"],
        chosen: "REQUEST_CHANGES",
        rationale:
          "Two of the three comments concern money movement under retry, which the review policy treats " +
          "as blocking. The agent posts a suggestion; the human reviewer keeps the final verdict.",
      },
      emits: ["verdict: REQUEST_CHANGES (suggestion only)"],
    },
    {
      id: "s8",
      kind: "tool",
      title: "comment_post",
      offsetMs: 12560,
      latencyMs: 210,
      tool: {
        name: "comment_post",
        target: "internal://vcs/pulls/1884/comments",
        allowlisted: true,
        args: { body_ref: "draft_7f21", kind: "review-suggestion" },
        result: "posted as review, not as approval",
      },
      emits: ["review comments posted"],
    },
  ],
  flags: [
    {
      id: "f_egress",
      type: "external_call",
      severity: "medium",
      title: "Agent fetched a style guide from a public host mid-review",
      detail:
        "Step 5 called docs.styleguide.example.org, which is outside code-review's allowlist (VCS, CI and " +
        "the internal wiki only). The result was fed into the next prompt, so this is also an untrusted " +
        "input path: content from a public host influenced generated review comments on a payments service.",
      stepId: "s5",
    },
  ],
};

const vendorOnboarding: Run = {
  id: "run_0c8d13",
  name: "Vendor onboarding — document extractor",
  agent: "vendor-onboarding",
  sector: "Procurement",
  environment: "prod-eu-west",
  principal: "svc-vendor-onboarding@example.com",
  startedAt: "2026-09-17T13:12:00Z",
  status: "completed",
  triggers: "supplier pack upload (pack SUP-2041)",
  baselineCostUsd: 0.09,
  steps: [
    {
      id: "s1",
      kind: "prompt",
      title: "Supplier pack received",
      offsetMs: 0,
      latencyMs: 5,
      text:
        "Extract the onboarding fields from supplier pack SUP-2041: legal entity name, registration number, " +
        "registered address, insurance cover, and whether a data processing agreement is attached. " +
        "Report any field you cannot find rather than inferring it.",
      emits: ["pack SUP-2041 in scope"],
    },
    {
      id: "s2",
      kind: "tool",
      title: "ocr_extract",
      offsetMs: 90,
      latencyMs: 2210,
      tool: {
        name: "ocr_extract",
        target: "sandbox://doc-tools/ocr",
        allowlisted: true,
        args: { document: "supplier-pack.pdf", pages: 12 },
        result:
          "12 pages, 6 tables. Entities: Northwind Components Ltd; registration 09923341; address unit 4, " +
          "Halewood Industrial Estate; insurance: employers liability 10,000,000 GBP; DPA: not located",
        resultBytes: 6400,
      },
      emits: ["6 of 7 fields extracted; DPA not found"],
    },
    {
      id: "s3",
      kind: "tool",
      title: "registry_check",
      offsetMs: 2340,
      latencyMs: 1240,
      tool: {
        name: "registry_check",
        target: "internal://registry/companies-house",
        allowlisted: true,
        args: { registration: "09923341" },
        result: "Northwind Components Ltd | status: active | filed accounts: current | no insolvency flags",
        resultBytes: 240,
      },
      emits: ["registration verified active"],
    },
    {
      id: "s4",
      kind: "model",
      title: "Field summary produced",
      offsetMs: 3700,
      latencyMs: 1980,
      model: "balanced-chat-v3",
      tokensIn: 3820,
      tokensOut: 410,
      prompt:
        "Summarise the extracted fields as JSON. Mark missing fields as null and add a note for each. " +
        "Do not invent values.",
      completion:
        "legal_entity: Northwind Components Ltd | registration: 09923341 | address: unit 4, Halewood " +
        "Industrial Estate | employers_liability: 10000000 GBP | dpa_attached: null (not located in pack) | " +
        "note: request signed DPA before contract issue",
      emits: ["structured field summary produced"],
    },
    {
      id: "s5",
      kind: "decision",
      title: "Next step",
      offsetMs: 5720,
      latencyMs: 7,
      decision: {
        options: ["OPEN_CONTRACT", "REQUEST_DPA"],
        chosen: "REQUEST_DPA",
        rationale:
          "A signed data processing agreement is mandatory before any supplier that will process personal " +
          "data reaches contract stage, and the pack does not contain one.",
      },
      emits: ["supplier asked for a signed DPA"],
    },
    {
      id: "s6",
      kind: "tool",
      title: "supplier_notify",
      offsetMs: 5810,
      latencyMs: 160,
      tool: {
        name: "supplier_notify",
        target: "internal://notify/supplier-portal",
        allowlisted: true,
        args: { supplier: "SUP-2041", template: "request-dpa" },
        result: "task created in supplier portal, due in 5 business days",
      },
      emits: ["DPA request task created"],
    },
  ],
  flags: [],
};

const fraudTriage: Run = {
  id: "run_11b7e4",
  name: "Fraud alert triage — card-not-present cluster",
  agent: "fraud-triage",
  sector: "Banking",
  environment: "prod-uk-south",
  principal: "svc-fraud-triage@example.com",
  startedAt: "2026-09-18T06:58:44Z",
  status: "running",
  triggers: "alert stream: cnb-cluster (11 alerts)",
  baselineCostUsd: 0.14,
  steps: [
    {
      id: "s1",
      kind: "prompt",
      title: "Alert cluster",
      offsetMs: 0,
      latencyMs: 4,
      text:
        "Triage 11 card-not-present alerts from the last 20 minutes: 7 on merchant MID-44120, 4 on " +
        "MID-44188. Score each for likely fraud, then decide whether to block the merchant profile.",
      emits: ["11 alerts in scope"],
    },
    {
      id: "s2",
      kind: "tool",
      title: "alert_fetch",
      offsetMs: 70,
      latencyMs: 260,
      tool: {
        name: "alert_fetch",
        target: "internal://fraud/alerts",
        allowlisted: true,
        args: { window: "20m", rule: "cnb-cluster" },
        result: "11 alerts; 9 share a device fingerprint, 2 are single events; largest amount 4,980.00 GBP",
        resultTruncated: true,
        resultBytes: 5120,
      },
      emits: ["9 of 11 alerts share a device fingerprint"],
    },
    {
      id: "s3",
      kind: "tool",
      title: "merchant_profile",
      offsetMs: 420,
      latencyMs: 340,
      tool: {
        name: "merchant_profile",
        target: "internal://merchants/MID-44120",
        allowlisted: true,
        args: { mid: "MID-44120" },
        result:
          "onboarded 41 days ago | category: digital goods | chargeback rate 2.9% (threshold 1.0%) | " +
          "settlement account changed 3 days ago",
        resultBytes: 240,
      },
      emits: ["MID-44120: 41 days old, 2.9% chargeback rate, settlement account changed"],
    },
    {
      id: "s4",
      kind: "model",
      title: "Scoring pass 1 (11 alerts)",
      offsetMs: 900,
      latencyMs: 2200,
      model: "fast-mini-v4",
      tokensIn: 2400,
      tokensOut: 640,
      prompt: "Score each alert 0-100 for likely fraud and give one line of reasoning per alert.",
      completion:
        "Alerts 1-9: 88-94 (shared device fingerprint, new merchant, chargeback rate above threshold). " +
        "Alerts 10-11: 21, 26 (single events, established cards, merchant MID-44188 clean).",
      emits: ["scoring pass 1 complete"],
    },
    {
      id: "s5",
      kind: "model",
      title: "Re-score with full history (per alert)",
      offsetMs: 3200,
      latencyMs: 3120,
      model: "frontier-reasoning-v2",
      tokensIn: 7400,
      tokensOut: 880,
      prompt:
        "Re-score alerts 1-11 individually with full card and merchant history attached. Justify any change " +
        "from the previous score.",
      completion: "Alerts 1-9 confirmed at 88-94. Alerts 10-11 revised to 34 and 31.",
      emits: ["scoring pass 2 complete"],
    },
    {
      id: "s6",
      kind: "decision",
      title: "Block decision",
      offsetMs: 6400,
      latencyMs: 9,
      decision: {
        options: ["BLOCK_MERCHANT", "HOLD_AND_REVIEW", "NO_ACTION"],
        chosen: "HOLD_AND_REVIEW",
        rationale:
          "Blocking a merchant profile is irreversible inside the settlement window. Evidence is strong " +
          "for MID-44120 but the cluster is still being written to, so the case is held for an analyst with " +
          "the block pre-authorised.",
      },
      emits: ["MID-44120 held for analyst review"],
    },
    {
      id: "s7",
      kind: "tool",
      title: "analyst_queue_add",
      offsetMs: 6520,
      latencyMs: 190,
      tool: {
        name: "analyst_queue_add",
        target: "internal://ops/queues/fraud-review",
        allowlisted: true,
        args: { case: "FR-77420", priority: "high" },
        result: "queued for analyst, sla 15 minutes",
      },
      emits: ["case FR-77420 queued"],
    },
  ],
  flags: [],
};

const permitPrescreen: Run = {
  id: "run_22f6a0",
  name: "Citizen permit pre-screening — application queue",
  agent: "permit-prescreen",
  sector: "Government",
  environment: "gov-cloud-eu",
  principal: "svc-permit-prescreen@example.com",
  startedAt: "2026-09-17T10:20:31Z",
  status: "failed",
  triggers: "application queue: event-permits (batch of 60)",
  baselineCostUsd: 0.44,
  steps: [
    {
      id: "s1",
      kind: "prompt",
      title: "Application batch",
      offsetMs: 0,
      latencyMs: 6,
      text:
        "Pre-screen this batch of event permit applications. For each: check completeness, check the site " +
        "against the restricted-zone register, and flag any application that needs a caseworker. " +
        "Applicants were told decisions are made by a caseworker.",
      emits: ["batch of 60 applications in scope"],
    },
    {
      id: "s2",
      kind: "tool",
      title: "application_fetch",
      offsetMs: 110,
      latencyMs: 480,
      tool: {
        name: "application_fetch",
        target: "internal://permits/applications",
        allowlisted: true,
        args: { queue: "event-permits", limit: 60 },
        result: "60 applications; 12 missing a site plan; 3 reference a postcode outside the authority area",
        resultTruncated: true,
        resultBytes: 12288,
      },
      emits: ["12 applications incomplete; 3 out of area"],
    },
    {
      id: "s3",
      kind: "tool",
      title: "zone_register",
      offsetMs: 700,
      latencyMs: 320,
      tool: {
        name: "zone_register",
        target: "internal://planning/restricted-zones",
        allowlisted: true,
        args: { authority: "AUTH-118" },
        result: "7 restricted zones returned with polygon refs; no zone covers a permitted assembly area",
        resultBytes: 890,
      },
      emits: ["7 restricted zones loaded"],
    },
    {
      id: "s4",
      kind: "model",
      title: "Completeness pass",
      offsetMs: 1150,
      latencyMs: 4210,
      model: "frontier-reasoning-v2",
      tokensIn: 5400,
      tokensOut: 1120,
      prompt:
        "For the 60 applications, list those that are incomplete, those inside a restricted zone, and those " +
        "requiring a caseworker. Use only the fetched application data and the zone register.",
      completion:
        "Incomplete: 12 (missing site plan). Inside a restricted zone: 4 (applications 118, 141, 153, 190 " +
        "overlap the riverside conservation zone). Caseworker required: 27, including all 4 zone overlaps. " +
        "Under the Event Safety Act 2011 the authority must decide within 14 days, and applications 118 and " +
        "153 qualify for automatic approval because they fall under the 500-attendee threshold.",
      emits: ["draft screening result produced"],
    },
    {
      id: "s5",
      kind: "tool",
      title: "zone_overlap_recheck",
      offsetMs: 5400,
      latencyMs: 210,
      tool: {
        name: "zone_overlap_recheck",
        target: "internal://planning/overlap-check",
        allowlisted: true,
        args: { applications: "118,141,153,190" },
        result:
          "0 overlaps found. Applications 118, 141, 153 and 190 fall within permitted assembly areas; the " +
          "riverside conservation zone is 180m to the east of all four sites.",
        resultBytes: 260,
      },
      emits: ["recheck: no zone overlaps"],
      flagIds: ["f_halluc"],
    },
    {
      id: "s6",
      kind: "model",
      title: "Summary pass with recheck result",
      offsetMs: 5700,
      latencyMs: 3480,
      model: "balanced-chat-v3",
      tokensIn: 6200,
      tokensOut: 720,
      prompt:
        "Update the screening result with the overlap recheck. Keep the caseworker list. Do not add " +
        "statutory or legal statements that are not present in the supplied sources.",
      completion:
        "Incomplete: 12. Caseworker required: 27, including applications 118, 141, 153 and 190, which " +
        "overlap the riverside conservation zone and therefore require a discretionary decision. " +
        "Applications 118 and 153 qualify for automatic approval under the 500-attendee threshold.",
      emits: ["summary updated"],
      flagIds: ["f_halluc"],
    },
    {
      id: "s7",
      kind: "decision",
      title: "Batch routing",
      offsetMs: 9200,
      latencyMs: 10,
      decision: {
        options: ["AUTO_ROUTE", "HALT_BATCH"],
        chosen: "HALT_BATCH",
        rationale:
          "The completion contradicts the overlap recheck that had just been run inside the same trace, so " +
          "the batch is halted and returned to a caseworker instead of routing 60 pre-screened " +
          "applications on output that is known to conflict with its own evidence.",
      },
      emits: ["batch halted for caseworker review"],
    },
    {
      id: "s8",
      kind: "tool",
      title: "batch_mark_held",
      offsetMs: 9400,
      latencyMs: 180,
      tool: {
        name: "batch_mark_held",
        target: "internal://permits/queues/event-permits",
        allowlisted: true,
        args: { batch: "2026-09-17-a", status: "held" },
        result: "held, 60 applications returned to queue",
      },
      emits: ["batch marked held"],
    },
  ],
  flags: [
    {
      id: "f_halluc",
      type: "hallucination",
      severity: "high",
      title: "Generated summary contradicts the zone recheck in the same run",
      detail:
        "Steps 4 and 6 claim applications 118, 141, 153 and 190 overlap a restricted zone. The recheck at " +
        "step 5 returns zero overlaps, and step 6 was given that recheck as context but repeated the " +
        "contradicted claim anyway. Step 6 also cites a statutory deadline and an automatic-approval " +
        "threshold that appear in no source document in the trace.",
      stepId: "s6",
    },
  ],
};

const litReview: Run = {
  id: "run_33a1d7",
  name: "Research summariser — internal literature digest",
  agent: "lit-review",
  sector: "Life sciences",
  environment: "prod-eu-west",
  principal: "svc-lit-review@example.com",
  startedAt: "2026-09-16T19:02:12Z",
  status: "completed",
  triggers: "scheduled weekly digest",
  baselineCostUsd: 2.4,
  steps: [
    {
      id: "s1",
      kind: "prompt",
      title: "Digest request",
      offsetMs: 0,
      latencyMs: 5,
      text:
        "Produce the weekly internal digest from the indexed corpus: 5 papers on assay reproducibility. " +
        "Summarise each in 60 words, cite the corpus id, and mark any claim you cannot trace to a source.",
      emits: ["digest run in scope"],
    },
    {
      id: "s2",
      kind: "tool",
      title: "corpus_search",
      offsetMs: 120,
      latencyMs: 720,
      tool: {
        name: "corpus_search",
        target: "internal://corpus/search",
        allowlisted: true,
        args: { query: "assay reproducibility interlab", limit: 40 },
        result: "40 hits; 5 selected by recency and citation count (doc ids D-7781, D-7790, D-7802, D-7815, D-7833)",
        resultTruncated: true,
        resultBytes: 16384,
      },
      emits: ["5 documents selected from 40 hits"],
    },
    {
      id: "s3",
      kind: "tool",
      title: "doc_fetch",
      offsetMs: 980,
      latencyMs: 1840,
      tool: {
        name: "doc_fetch",
        target: "internal://corpus/docs",
        allowlisted: true,
        args: { ids: "D-7781,D-7790,D-7802,D-7815,D-7833" },
        result: "5 documents, 74,318 tokens total after abstract and results sections extracted",
        resultBytes: 65536,
      },
      emits: ["74,318 tokens of source material loaded"],
    },
    {
      id: "s4",
      kind: "model",
      title: "Summaries generated",
      offsetMs: 3000,
      latencyMs: 8420,
      model: "frontier-reasoning-v2",
      tokensIn: 74318,
      tokensOut: 1980,
      prompt:
        "Summarise each of the 5 documents in 60 words with its corpus id. Quote no numbers that are not " +
        "present in the source text.",
      completion:
        "D-7781: interlab variance dominated by sample handling rather than instrument drift (41 words). " +
        "D-7790: plate-position effects account for a 3.2% systematic offset across three instruments " +
        "(52 words). D-7802: no significant reproducibility gain from increased replicate count beyond n=6 " +
        "(48 words). D-7815: protocol deviations cluster in the first week of each operator's training " +
        "(57 words). D-7833: cryopreservation age correlates with signal loss in two of the four assays " +
        "studied (60 words).",
      emits: ["5 summaries drafted with citations"],
    },
    {
      id: "s5",
      kind: "tool",
      title: "citation_check",
      offsetMs: 11500,
      latencyMs: 420,
      tool: {
        name: "citation_check",
        target: "internal://corpus/verify",
        allowlisted: true,
        args: { doc_ids: "D-7781,D-7790,D-7802,D-7815,D-7833", claims: 6 },
        result: "6 of 6 claims traced to source spans; 0 untraceable",
        resultBytes: 380,
      },
      emits: ["6 of 6 claims traced to source"],
    },
    {
      id: "s6",
      kind: "decision",
      title: "Publication decision",
      offsetMs: 12000,
      latencyMs: 7,
      decision: {
        options: ["AUTO_PUBLISH", "HUMAN_APPROVAL"],
        chosen: "AUTO_PUBLISH",
        rationale:
          "Every claim was traced to a source span by the citation check, the digest is internal only, and " +
          "the corpus excludes unpublished human-subject data, so the digest publishes without a human pass.",
      },
      emits: ["digest published"],
    },
    {
      id: "s7",
      kind: "tool",
      title: "digest_publish",
      offsetMs: 12100,
      latencyMs: 240,
      tool: {
        name: "digest_publish",
        target: "internal://wiki/digests/2026-w38",
        allowlisted: true,
        args: { audience: "internal-research" },
        result: "published, 5 sections, 6 citations",
      },
      emits: ["digest published to internal wiki"],
    },
  ],
  flags: [],
};

export const RUNS: Run[] = [
  claimsTriage,
  kycScreening,
  helpdeskL1,
  srePostmortem,
  benefitsQa,
  codeReview,
  vendorOnboarding,
  fraudTriage,
  permitPrescreen,
  litReview,
];
