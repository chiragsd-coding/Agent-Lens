import { createFileRoute, Link } from "@tanstack/react-router";

import { DemoExplorer } from "~/components/DemoExplorer";

export const Route = createFileRoute("/demo")({
  head: () => ({
    meta: [
      { title: "AgentLens — live demo (sample data)" },
      {
        name: "description",
        content:
          "Interactive trace explorer for AI agent runs: step timeline, cost breakdown, anomaly flags and replay. Every run is synthetic sample data fabricated for this demo.",
      },
    ],
  }),
  component: DemoPage,
});

function DemoPage() {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* Persistent, unmissable demo banner */}
      <div className="sticky top-14 z-30 border-y-2 border-dashed border-amber-500/70 bg-amber-500/15 backdrop-blur">
        <p className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm text-amber-100 sm:px-6">
          <span className="rounded border border-amber-400/70 bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold tracking-widest uppercase">
            Demo — sample data
          </span>
          <span>
            Every run, agent, prompt, tool result and person below is fabricated for this demonstration.
            Nothing was captured from a live system, and the model identifiers are generic placeholders.
          </span>
        </p>
      </div>

      <section className="mx-auto max-w-[1500px] px-4 pt-8 pb-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Trace explorer — governance review of ten sample agent runs
            </h1>
            <p className="mt-3 text-slate-400">
              Select a run to see what the dashboard records for it — all sample data: the chronological
              step timeline, the cost breakdown with the unit prices it assumed, the anomalies it flags
              with a plain-English explanation, and a replay that shows the state the agent had
              accumulated at each step. Cost is computed from tokens multiplied by the assumed prices, so
              the numbers are reproducible.
            </p>
          </div>
          <div className="flex gap-3">
            <Link to="/" className="btn-ghost">
              &larr; Back to the product page
            </Link>
            <a href="/#demo-request" className="btn-primary">
              Request a demo
            </a>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1500px] px-4 pb-16 sm:px-6">
        <DemoExplorer />
      </div>

      <section className="border-t border-ink-800 bg-ink-900/40">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
          <p className="max-w-2xl text-sm text-slate-400">
            This dashboard is a front end over a bundled dataset. There is no account and no tenant
            behind it, and no anomaly checks run over ingested traces yet. Separately, a pilot can send
            its own runs to the{" "}
            <Link to="/ingest" className="text-brand-400 underline">
              HTTP ingestion endpoint
            </Link>{" "}
            and they are read back in a private view — that path is real, but it is key-issued by hand
            and nothing here is self-serve.
          </p>
          <a href="/#demo-request" className="btn-primary">
            Request a demo
          </a>
        </div>
      </section>
    </main>
  );
}
