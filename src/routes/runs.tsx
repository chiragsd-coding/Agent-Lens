import { createFileRoute, notFound } from "@tanstack/react-router";

import { DemoExplorer } from "~/components/DemoExplorer";
import { listIngestedRuns } from "~/lib/ingest/functions";
import { SITE_ORIGIN, curlExample } from "~/lib/ingest/snippets";

/**
 * Private view of ingested runs.
 *
 * GET /runs?token=...
 *
 * Same token mechanism as /leads: the token comes from RUNS_VIEW_TOKEN or the
 * generated file, and every request without it is a plain 404 so the page's
 * existence is not advertised. Nothing on the public site links here.
 *
 * The traces are rendered by the same explorer components as the public demo —
 * no fork — fed with the ingested runs instead of the bundled sample data.
 */
export const Route = createFileRoute("/runs")({
  // Returning `{}` when there is no token keeps the URL untouched, so a request
  // without a token is a straight 404 rather than a redirect that advertises the
  // route's existence.
  validateSearch: (search: Record<string, unknown>): { token?: string } =>
    typeof search.token === "string" ? { token: search.token } : {},
  loaderDeps: ({ search }) => ({ token: search.token ?? "" }),
  loader: async ({ deps }) => {
    const result = await listIngestedRuns({ data: deps.token });
    if (!result.ok) throw notFound();
    return { runs: result.runs };
  },
  head: () => ({
    meta: [
      { title: "Ingested runs — AgentLens" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: RunsPage,
});

function RunsPage() {
  const { runs } = Route.useLoaderData();

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <section className="mx-auto max-w-[1500px] px-4 pt-8 pb-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-widest text-brand-400 uppercase">
              Private view
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Ingested runs — {runs.length} received
            </h1>
            <p className="mt-3 text-sm text-slate-400">
              Runs sent to <code className="mono">POST /api/ingest/run</code>, newest first, shown in the
              same explorer as the demo. These are real submissions: nothing here is fabricated, and
              nothing here has been checked for anomalies yet. Do not share this URL — it is the only
              thing protecting this page.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1500px] px-4 pb-16 sm:px-6">
        <DemoExplorer
          runs={runs}
          emptyState={
            <div>
              <p className="font-semibold text-slate-200">No runs have been ingested yet.</p>
              <p className="mt-2">
                Send one with your ingest key. This writes the example run to{" "}
                <code className="mono">run.json</code> and posts it, and it will appear here:
              </p>
              <pre className="mono mt-3 overflow-x-auto rounded-lg border border-ink-700 bg-ink-950/80 p-3 text-[12px] leading-relaxed text-slate-300">
                <code>{`export AGENTLENS_API_KEY="the key we gave you"\n\n${curlExample(SITE_ORIGIN)}`}</code>
              </pre>
            </div>
          }
        />
      </div>
    </main>
  );
}
