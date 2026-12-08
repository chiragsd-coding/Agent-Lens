import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { DemoRequestForm } from "~/components/DemoRequestForm";

export const Route = createFileRoute("/")({
  component: Home,
});

interface Capability {
  id: string;
  title: string;
  body: string;
  proves: string;
  icon: ReactNode;
}

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const CAPABILITIES: Capability[] = [
  {
    id: "prompt-tracing",
    title: "Prompt tracing",
    body:
      "Every model call is recorded with the prompt that was actually sent — after templating and variable substitution, not the template you wrote — plus the completion that came back, the model identifier, latency, and token counts in and out. Traces are stored per run and per step, and can be searched by agent, time window and content.",
    proves: "Shows a reviewer the exact input a decision was made from.",
    icon: <path d="M3 5h14v9H8l-5 3V5z" {...stroke} />,
  },
  {
    id: "tool-tracing",
    title: "Tool tracing",
    body:
      "Each tool call is recorded with its name, arguments, the endpoint or resource it reached, the result payload (or a hash and byte count when the payload is large) and its latency. Calls are compared against the egress allowlist declared for that agent, so a call to an unexpected host is flagged as it happens rather than reconstructed from a firewall log weeks later.",
    proves: "Answers 'what did the agent actually touch, and was it allowed to?'",
    icon: <path d="M12 3a4 4 0 1 0 5 5l-4.5 4.5-3-3L12 3zM9 12l-5 5" {...stroke} />,
  },
  {
    id: "cost-dashboard",
    title: "Cost dashboard",
    body:
      "Token counts are multiplied by the unit prices you configure per model to produce a cost for every step, every run and every agent — broken down by model as well as by step, with the tokens behind each figure. Runs are compared with a per-agent baseline for that job type, so a retry loop or a re-sent context that triples the cost of a batch is visible the same day it happens.",
    proves: "Turns 'the AI bill went up' into a specific step and model.",
    icon: <path d="M3 17V9M8 17V5M13 17v-6M18 17v-9" {...stroke} />,
  },
  {
    id: "hallucination-detection",
    title: "Hallucination detection",
    body:
      "Completions are checked against the evidence available inside the same run: tool results, retrieved documents and the records the agent was given. A claim that contradicts a tool result already in the trace, or that cites a figure no source contains, is flagged with the claim, the step, and the contradicting evidence side by side. It produces a review queue — it does not silently rewrite the output.",
    proves: "Catches a plausible sentence that its own evidence contradicts.",
    icon: (
      <>
        <path d="M10 3 2.5 16h15L10 3z" {...stroke} />
        <path d="M10 8.5v3.5M10 14.2v.1" {...stroke} />
      </>
    ),
  },
  {
    id: "security-scanning",
    title: "Security scanning",
    body:
      "Prompt and completion content is scanned for personal data, credentials, API keys and account identifiers, with configurable redaction so sensitive values are replaced before a trace is stored or a request is sent to a model provider. Outbound targets are checked against the allowlist, and every match records which policy fired, so a reviewer can see why something was redacted or held.",
    proves: "Stops a leak at the point the agent creates it.",
    icon: (
      <>
        <path d="M10 2.5 4 5v5c0 4 2.6 6.5 6 7.5 3.4-1 6-3.5 6-7.5V5l-6-2.5z" {...stroke} />
        <path d="M7.6 10l1.8 1.8 3.4-3.6" {...stroke} />
      </>
    ),
  },
  {
    id: "replay",
    title: "Replay",
    body:
      "Any run can be stepped through in order — prompt, model call, tool call, decision — with the accumulated state at each step: spend so far, tokens used, tools called, and the facts the agent had collected. Replay reconstructs the run from the recorded trace, so you can see what the agent knew at the moment it chose, and diff two runs of the same agent to find where they diverged.",
    proves: "Reconstructs a decision without re-running the agent.",
    icon: (
      <>
        <path d="M3.5 10a6.5 6.5 0 1 0 2-4.7" {...stroke} />
        <path d="M3 3v3.5h3.5" {...stroke} />
        <path d="M10 6.5V10l2.5 1.5" {...stroke} />
      </>
    ),
  },
];

const DEPLOYMENT: { item: string; status: "demo" | "live" | "roadmap" | "none" }[] = [
  { item: "Trace dashboard, data model and sample-data demo", status: "demo" },
  {
    item: "HTTP ingestion endpoint (POST /api/ingest/run) — pilot, one key issued by hand",
    status: "live",
  },
  { item: "Ingestion SDKs for common agent frameworks", status: "roadmap" },
  { item: "Managed deployment in a region you choose", status: "roadmap" },
  { item: "Self-hosted inside your own VPC or on-premises", status: "roadmap" },
  { item: "SSO (SAML / OIDC) and role-based access control", status: "roadmap" },
  { item: "Retention windows (six-month baseline), redaction policies and legal hold", status: "roadmap" },
  { item: "Signed audit-log export to your SIEM or object store", status: "roadmap" },
  { item: "Independent security certification (SOC 2, ISO 27001 / 42001)", status: "none" },
];

const STATUS_LABEL = {
  demo: { text: "In this demo", className: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" },
  live: { text: "Live — pilot only", className: "border-brand-500/40 bg-brand-500/10 text-brand-400" },
  roadmap: { text: "Roadmap — not built", className: "border-ink-600 bg-ink-800/60 text-slate-400" },
  none: { text: "Not held", className: "border-rose-500/40 bg-rose-500/10 text-rose-300" },
} as const;

function Section({
  id,
  eyebrow,
  title,
  intro,
  children,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mx-auto max-w-[1500px] px-4 py-14 sm:px-6 sm:py-16">
      <p className="text-xs font-semibold tracking-widest text-brand-400 uppercase">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
      {intro && <p className="mt-3 max-w-3xl text-slate-400">{intro}</p>}
      <div className="mt-8">{children}</div>
    </section>
  );
}

function Home() {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* Hero */}
      <section className="mx-auto max-w-[1500px] px-4 pt-16 pb-10 sm:px-6 sm:pt-24">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900/70 px-3 py-1 text-xs text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
            Preview build — sample-data demo; pilot ingestion by hand-issued key
          </p>
          <h1 className="mt-5 text-3xl leading-tight font-semibold tracking-tight sm:text-5xl">
            Every prompt, tool call and decision your AI agents make — recorded, costed and checked.
          </h1>
          <p className="mt-5 text-lg text-slate-400">
            AgentLens is being built as an observability and governance layer for enterprise AI agents.
            The design captures the full trace of an agent run, prices it, flags the moments a compliance
            or security reviewer cares about — personal data in a prompt, a call to an unexpected domain,
            a claim that contradicts its own evidence — and lets you replay the run step by step. The demo
            on this site is not connected to a live agent: every trace in it is fabricated sample data. A
            pilot can send us its own runs through the{" "}
            <Link to="/ingest" className="text-brand-400 underline">
              ingestion API
            </Link>
            , which is real but key-issued by hand — not self-serve, and no anomaly checks run on those
            traces yet.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/demo" className="btn-primary px-5 py-3 text-base">
              See the live demo
            </Link>
            <a href="#demo-request" className="btn-ghost px-5 py-3 text-base">
              Request a demo
            </a>
          </div>
          <p className="mt-4 text-sm text-slate-500">
            The demo is clickable end to end and needs no signup. It is seeded with fabricated traces for
            sectors like insurance, banking, healthcare and government — clearly labelled as sample data,
            because nothing in it is captured from a live system.
          </p>
        </div>
      </section>

      {/* Six capabilities */}
      <Section
        eyebrow="The product"
        title="The six things AgentLens does"
        intro="These describe the product we are building. Today the dashboard in the demo exists and runs on fabricated traces, and a pilot can send its own runs to the HTTP ingestion endpoint — but no anomaly checks run over those yet. The language below is what each capability does with real traces."
      >
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {CAPABILITIES.map((c) => (
            <article key={c.id} id={c.id} className="card flex flex-col">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-ink-600 bg-ink-800">
                <svg viewBox="0 0 20 20" className="h-5 w-5 text-brand-400" aria-hidden>
                  {c.icon}
                </svg>
              </span>
              <h3 className="mt-4 text-lg font-semibold">{c.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-400">{c.body}</p>
              <p className="mt-4 border-t border-ink-800 pt-3 text-sm text-slate-300">{c.proves}</p>
            </article>
          ))}
        </div>
      </Section>

      {/* Demo band */}
      <section className="border-y border-ink-800 bg-ink-900/40">
        <div className="mx-auto grid max-w-[1500px] gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-semibold tracking-widest text-brand-400 uppercase">Live demo</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Click through a governance review in about two minutes
            </h2>
            <p className="mt-3 text-slate-400">
              Ten fabricated agent runs across insurance, banking, healthcare, government, procurement and
              engineering. Pick a run and you get its step-by-step timeline, a cost breakdown by model and
              by step with the assumed unit prices on screen, the flagged anomalies with a plain-English
              explanation of each, and a replay view that shows the state the agent had accumulated at
              every step.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-slate-300">
              <li>Filter runs by flag type, status and cost.</li>
              <li>Includes a PII leak, an off-allowlist external call, a hallucination that contradicts a tool result, and a cost spike.</li>
              <li>No signup, no email address required, nothing to install.</li>
            </ul>
            <Link to="/demo" className="btn-primary mt-6 px-5 py-3 text-base">
              Open the demo dashboard
            </Link>
          </div>
          <div className="rounded-xl border border-ink-700 bg-ink-950/80 p-5">
            <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
              What is in the sample run list
            </p>
            <ul className="mono mt-4 space-y-2.5 text-slate-300">
              <li>
                <span className="text-rose-300">CRITICAL</span> claims triage — HALL COST
              </li>
              <li>
                <span className="text-rose-300">CRITICAL</span> kyc screening — PII EXT
              </li>
              <li>
                <span className="text-amber-300">MEDIUM</span> it helpdesk — PII
              </li>
              <li>
                <span className="text-emerald-300">CLEAN</span> incident postmortem
              </li>
              <li>
                <span className="text-rose-300">CRITICAL</span> benefits eligibility — HALL PII
              </li>
              <li>
                <span className="text-amber-300">MEDIUM</span> code review — EXT
              </li>
              <li>
                <span className="text-emerald-300">CLEAN</span> vendor onboarding
              </li>
              <li>
                <span className="text-emerald-300">CLEAN</span> fraud triage — running
              </li>
              <li>
                <span className="text-orange-300">HIGH</span> permit pre-screening — HALL
              </li>
              <li>
                <span className="text-emerald-300">CLEAN</span> literature digest
              </li>
            </ul>
            <p className="mt-4 border-t border-ink-800 pt-3 text-xs text-slate-500">
              Fabricated for the demo. Agent names, principals and case identifiers are invented.
            </p>
          </div>
        </div>
      </section>

      {/* Deployment posture */}
      <Section
        id="deployment"
        eyebrow="Deployment posture"
        title="What exists today, and what is still roadmap"
        intro="Enterprise governance software is bought on the deployment and control story, so we would rather over-label than over-claim. Anything marked roadmap below has not been built and is not available to buy. We hold no security certifications, and this table will stay that way until an audit is genuinely complete."
      >
        <div className="overflow-hidden rounded-xl border border-ink-700">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Deployment and control capabilities with their current status</caption>
            <thead className="bg-ink-900/80 text-xs tracking-widest text-slate-400 uppercase">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Capability
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {DEPLOYMENT.map((d) => {
                const s = STATUS_LABEL[d.status];
                return (
                  <tr key={d.item} className="bg-ink-900/30">
                    <td className="px-4 py-3 text-slate-300">{d.item}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${s.className}`}
                      >
                        {s.text}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-5 rounded-xl border border-ink-700 bg-ink-950/60 p-4">
          <h3 className="text-sm font-semibold text-slate-200">Retention and the AI Act</h3>
          <p className="mt-2 text-sm text-slate-400">
            Retention is designed around a <strong className="text-slate-300">six-month baseline</strong>,
            the record-keeping floor the EU AI Act sets for high-risk systems, and it is roadmap — not a
            certification. We describe the product as{" "}
            <strong className="text-slate-300">designed for the AI Act&apos;s record-keeping requirements</strong>,
            not as a compliance certification: the Art. 12/19 obligations apply only to high-risk systems
            and phase in from 2 December 2027 (Annex III) and 2 August 2028 (Annex I).
          </p>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="card">
            <h3 className="text-sm font-semibold text-slate-200">Where data lives in the demo</h3>
            <p className="mt-2 text-sm text-slate-400">
              The dashboard on this site is a static front end reading a bundled dataset of fabricated
              traces. Visiting it sends no trace data anywhere and calls no model provider.
            </p>
          </div>
          <div className="card">
            <h3 className="text-sm font-semibold text-slate-200">What a real deployment would need</h3>
            <p className="mt-2 text-sm text-slate-400">
              The HTTP ingestion endpoint exists and a pilot can send its own runs to it today. What is
              still missing is everything around it: a store for traces inside a boundary you approve,
              per-customer isolation, and the retention and access rules your risk function signs off.
              That work is not built yet.
            </p>
          </div>
          <div className="card">
            <h3 className="text-sm font-semibold text-slate-200">Cost figures are assumptions</h3>
            <p className="mt-2 text-sm text-slate-400">
              The demo computes cost from tokens multiplied by unit prices that are stated on screen. Those
              prices are illustrative assumptions, not vendor-verified rates, and the model identifiers in
              the sample data are generic placeholders.
            </p>
          </div>
        </div>
      </Section>

      {/* Demo request */}
      <section id="demo-request" className="border-t border-ink-800 bg-ink-900/40">
        <div className="mx-auto grid max-w-[1500px] gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <p className="text-xs font-semibold tracking-widest text-brand-400 uppercase">
              Demo request
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Tell us the agent you are trying to put into production
            </h2>
            <p className="mt-3 text-slate-400">
              AgentLens is at the stage where the useful conversation is about a specific agent, the
              evidence your risk or security reviewers ask for, and where the trace data would have to
              live. Tell us what you are evaluating and we will take it from there.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-slate-400">
              <li>A person reads every request — there is no automated email sequence.</li>
              <li>We do not add you to a mailing list and there is nothing to unsubscribe from.</li>
              <li>Submissions are stored as a plain log entry on our own infrastructure.</li>
            </ul>
            <p className="mt-4 text-sm text-slate-400">
              <Link to="/trust" className="text-brand-400 underline">
                What we do with your details
              </Link>{" "}
              — what the form collects, how long we keep it, and what security we do and do not have
              yet.
            </p>
            <p className="mt-5 rounded-lg border border-ink-700 bg-ink-950/60 p-3 text-sm text-slate-400">
              <strong className="text-slate-300">Pricing is a target, not a published price.</strong>{" "}
              The tiers we are aiming at — $500 a month for a single-workflow pilot up to $8,000+ a
              month for a regulated enterprise scope — are set out on the{" "}
              <Link to="/pricing" className="text-brand-400 underline">
                pricing page
              </Link>
              , labelled as target pricing because the product is still being built. The form on this
              page is the only way to start a pilot.
            </p>
          </div>
          <div className="card">
            <DemoRequestForm />
          </div>
        </div>
      </section>
    </main>
  );
}
