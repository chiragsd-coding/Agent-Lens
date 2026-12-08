import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import {
  SITE_ORIGIN,
  curlExample,
  pythonExample,
  tsExample,
} from "~/lib/ingest/snippets";

export const Route = createFileRoute("/ingest")({
  head: () => ({
    meta: [
      { title: "Ingest — send an agent run to AgentLens" },
      {
        name: "description",
        content:
          "The AgentLens pilot ingestion API: POST one agent run as JSON with a bearer key and it appears in the trace explorer. Single key, one workspace, pilot-grade, key issued by hand.",
      },
    ],
  }),
  component: IngestPage,
});

function CodeBlock({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-ink-700 bg-ink-950/80">
      <div className="flex items-center justify-between gap-3 border-b border-ink-800 px-3 py-2">
        <span className="text-[11px] font-semibold tracking-widest text-slate-400 uppercase">
          {title}
        </span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard
              .writeText(code)
              .then(() => {
                setCopied(true);
                window.setTimeout(() => {
                  setCopied(false);
                }, 1500);
              })
              .catch(() => {
                setCopied(false);
              });
          }}
          className="text-[11px] font-medium text-brand-400 hover:underline"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="mono overflow-x-auto px-3 py-3 text-[12px] leading-relaxed text-slate-300">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function Field({
  name,
  required,
  children,
}: {
  name: string;
  required?: boolean;
  children: string;
}) {
  return (
    <div className="border-t border-ink-800 py-3 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-baseline gap-2">
        <code className="mono text-sm text-slate-100">{name}</code>
        {required ? (
          <span className="rounded border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-rose-300 uppercase">
            required
          </span>
        ) : (
          <span className="rounded border border-ink-600 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
            optional
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-400">{children}</p>
    </div>
  );
}

function IngestPage() {
  const base = typeof window === "undefined" ? SITE_ORIGIN : window.location.origin;

  return (
    <main id="main" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-12 outline-none sm:px-6">
      <p className="text-xs font-semibold tracking-widest text-brand-400 uppercase">Ingest</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        Send us one of your agent runs
      </h1>

      <p className="mt-5 text-[15px] leading-relaxed text-slate-300">
        <code className="mono text-slate-100">POST /api/ingest/run</code> takes a single agent run as
        JSON and stores it. Send it the trace of one run — the prompt the agent received, each model
        completion, each tool call and each decision, with timestamps — and it appears in the same trace
        explorer, cost panel and anomaly panel as the demo. This is a pilot endpoint, and here is exactly
        what it is and is not:{" "}
        <strong className="text-slate-200">one API key for one workspace</strong>, issued by hand by us;
        runs are{" "}
        <strong className="text-slate-200">stored as JSON files on our own host</strong>, not in a
        database and not in a tenant of your own; there are{" "}
        <strong className="text-slate-200">no retention controls yet</strong> (files stay until you ask us
        to delete them); and{" "}
        <strong className="text-slate-200">anomaly checks are not run on ingested runs yet</strong> — you
        get the trace, the timeline and the cost you reported, nothing scanned. No self-serve signup, no
        per-customer dashboards, no alerting, no model-provider integrations.
      </p>

      <div className="mt-6 rounded-xl border border-brand-500/40 bg-brand-500/5 p-4 text-sm text-slate-300">
        <p>
          <strong className="text-slate-100">Keys are issued by hand during a pilot.</strong> There is no
          self-serve signup and no account to create. Ask for a key through the{" "}
          <Link to="/" hash="demo-request" className="text-brand-400 underline">
            demo-request form
          </Link>{" "}
          and we generate one for you.
        </p>
        <p className="mt-2">
          Read{" "}
          <Link to="/trust" className="text-brand-400 underline">
            what we do with your data
          </Link>{" "}
          before you send anything: what we store, what we do not have, and how to get it deleted.
        </p>
      </div>

      <h2 className="mt-12 text-xl font-semibold">The request</h2>
      <p className="mt-2 text-sm text-slate-400">
        <code className="mono">Authorization: Bearer &lt;key&gt;</code> and{" "}
        <code className="mono">Content-Type: application/json</code>. Bodies over 1 MB are refused with{" "}
        <code className="mono">413</code>. A wrong or missing key gets{" "}
        <code className="mono">401</code>. A body that fails validation gets{" "}
        <code className="mono">400</code> with a{" "}
        <code className="mono">fields</code> array naming each bad field, so a first attempt fails
        loudly rather than quietly producing a half-empty trace. A good one gets{" "}
        <code className="mono">202</code> and{" "}
        <code className="mono">{`{ "id": "...", "receivedAt": "..." }`}</code>.
      </p>

      <h2 className="mt-10 text-xl font-semibold">Try it with curl</h2>
      <p className="mt-2 text-sm text-slate-400">
        Put your key in an environment variable first — never paste it into a page — then run this whole
        block. It writes an example run to <code className="mono">run.json</code> and posts it.
      </p>
      <CodeBlock title="bash" code={`export AGENTLENS_API_KEY="the key we gave you"\n\n${curlExample(base)}`} />

      <h2 className="mt-10 text-xl font-semibold">Python (standard library only)</h2>
      <CodeBlock title="python" code={pythonExample(base)} />

      <h2 className="mt-10 text-xl font-semibold">TypeScript</h2>
      <p className="mt-2 text-sm text-slate-400">
        Same request with <code className="mono">fetch</code> — no SDK, no dependency:
      </p>
      <CodeBlock title="typescript" code={tsExample(base)} />

      <h2 className="mt-12 text-xl font-semibold">The run document</h2>
      <p className="mt-2 text-sm text-slate-400">
        One flat JSON object. Every field below is checked; anything else you send is ignored rather
        than stored.
      </p>
      <div className="mt-4 rounded-xl border border-ink-700 bg-ink-900/60 p-4">
        <Field name="agent" required>
          Name of the agent that ran, e.g. &quot;claims-triage&quot;. Shown as the run&apos;s title.
        </Field>
        <Field name="startedAt" required>
          ISO 8601 timestamp with a zone, e.g. &quot;2026-02-04T09:15:00Z&quot;. Step times are shown
          relative to it.
        </Field>
        <Field name="durationMs" required>
          How long the run took, in milliseconds.
        </Field>
        <Field name="cost" required>
          {`{ "tokensIn": 0, "tokensOut": 0, "usd": 0 }`} — the totals you measured. The cost panel shows
          this number as reported; we do not re-price your tokens.
        </Field>
        <Field name="steps" required>
          Non-empty array of the steps the agent took, in order. Up to 2000 per run. Each step needs{" "}
          <code className="mono">type</code> (prompt | completion | tool | decision),{" "}
          <code className="mono">ts</code> (ISO 8601) and <code className="mono">title</code>;{" "}
          <code className="mono">index</code>, <code className="mono">body</code> (the text, completion or
          tool output) and <code className="mono">detail</code> are optional. In{" "}
          <code className="mono">detail</code>, a tool step can carry{" "}
          <code className="mono">name</code>, <code className="mono">target</code>,{" "}
          <code className="mono">args</code> and <code className="mono">allowlisted</code>; a decision step
          can carry <code className="mono">options</code>, <code className="mono">chosen</code> and{" "}
          <code className="mono">rationale</code>.
        </Field>
        <Field name="id">Your own id for the run. Used as the file name if it is safe to; an existing id is never overwritten — the stored id gets a suffix and the response tells you which one it is.</Field>
        <Field name="sector">Free text, e.g. &quot;insurance&quot;.</Field>
        <Field name="principal">Who or what the agent acted for.</Field>
        <Field name="trigger">What started the run.</Field>
      </div>

      <h2 className="mt-12 text-xl font-semibold">What happens to it</h2>
      <ul className="mt-3 space-y-2 text-sm text-slate-400">
        <li>
          Each run is written as one JSON file on our host, outside anything the web server serves. The
          key is checked on every request and the file store is not reachable from the internet.
        </li>
        <li>
          Runs are read back in a private view we open with a separate token — it is not linked from this
          site and returns a plain 404 to anyone without that token.
        </li>
        <li>
          Files are not encrypted at rest by us today, and nothing is deleted automatically. Ask us to
          delete a run, or all of them, and we will.
        </li>
        <li>
          No anomaly detection runs on ingested traces yet. The anomaly panel says so instead of implying
          the trace was checked.
        </li>
      </ul>

      <p className="mt-8 text-sm text-slate-400">
        Read{" "}
        <Link to="/trust" className="text-brand-400 underline">
          what we do with your data
        </Link>{" "}
        for the full picture — including the certifications and controls we do not have — or see the{" "}
        <Link to="/demo" className="text-brand-400 underline">
          sample-data demo
        </Link>{" "}
        to know what a filled-in trace looks like before you send one.
      </p>
    </main>
  );
}
