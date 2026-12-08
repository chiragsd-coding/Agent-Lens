import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Target pricing — AgentLens" },
      {
        name: "description",
        content:
          "Target pricing for AgentLens while the product is still being built: pilot, team and enterprise scopes, and how a pilot is agreed in writing.",
      },
    ],
  }),
  component: Pricing,
});

interface Tier {
  name: string;
  price: string;
  cadence: string;
  who: string;
  covers: string[];
  note?: string;
}

const TIERS: Tier[] = [
  {
    name: "Pilot",
    price: "$500",
    cadence: "per month",
    who: "For a team testing whether the idea fits.",
    covers: [
      "One agent workflow.",
      "Runs sent to the pilot ingestion API, or traces you supply and we import.",
      "Governance review of that one workflow.",
      "Written findings at the end.",
    ],
  },
  {
    name: "Team",
    price: "$2,500",
    cadence: "per month",
    who: "For an AI platform team already running agents.",
    covers: [
      "Up to ten agent workflows.",
      "Trace review across those workflows.",
      "Cost breakdown per run.",
      "Anomaly review.",
      "A monthly governance report.",
    ],
    note: "Most likely scope for a first paid engagement.",
  },
  {
    name: "Enterprise",
    price: "from $8,000",
    cadence: "per month",
    who: "For a regulated buyer.",
    covers: [
      "Multiple business units.",
      "Audit evidence pack.",
      "Retention to the six-month AI Act baseline.",
      "A named contact.",
      "Security questionnaire and DPA completed before any data is processed.",
    ],
  },
];

const PILOT_STEPS = [
  {
    title: "Written scope",
    body: "We agree in writing which agent workflow is in scope, what evidence you want out of it, and what is explicitly not covered.",
  },
  {
    title: "DPA and security questionnaire",
    body: "Before any of your data is touched: a data processing agreement, and your security questionnaire answered in writing.",
  },
  {
    title: "Data handled under that scope",
    body: "Only the traces named in the scope are processed, in the place and for the period the scope says. Nothing is used for anything else.",
  },
  {
    title: "Written findings",
    body: "At the end of the pilot you get a written set of findings on the workflow reviewed — not a slide deck, and not a sales pitch.",
  },
];

function Pricing() {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <section className="mx-auto max-w-[1500px] px-4 pt-16 pb-6 sm:px-6 sm:pt-20">
        <p className="text-xs font-semibold tracking-widest text-brand-400 uppercase">
          Pricing
        </p>
        <h1 className="mt-3 max-w-4xl text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
          Target pricing for a product that is still being built
        </h1>
        <div className="mt-6 max-w-3xl rounded-xl border border-brand-500/40 bg-brand-500/5 p-4 text-[15px] text-slate-300">
          <p className="font-medium text-slate-200">
            These are target prices for the product described on this site. Nothing here is on sale
            yet — a pilot is agreed individually, in writing.
          </p>
        </div>
        <p className="mt-4 max-w-3xl text-slate-400">
          The figures below are what we intend to charge. They are not a published price list and
          nothing can be bought from this page: there is no checkout, no card form and no plan to
          subscribe to. A pilot starts with a conversation about one agent workflow, and is then
          scoped and agreed in writing.
        </p>
      </section>

      <section
        aria-label="Target price tiers"
        className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6 sm:py-10"
      >
        <div className="grid gap-5 lg:grid-cols-3">
          {TIERS.map((tier) => (
            <article key={tier.name} className="card flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-xl font-semibold">{tier.name}</h2>
                <span className="shrink-0 rounded-full border border-ink-600 bg-ink-800/60 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                  Target
                </span>
              </div>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
                <span className="text-3xl font-semibold tracking-tight text-slate-100">
                  {tier.price}
                </span>
                <span className="text-sm text-slate-400">{tier.cadence}</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Target price for a product still being built — not a current rate.
              </p>
              <p className="mt-4 text-sm text-slate-300">{tier.who}</p>
              <p className="mt-5 text-xs font-semibold tracking-widest text-slate-500 uppercase">
                What a pilot at this scope covers
              </p>
              <ul className="mt-2 flex-1 space-y-2 text-sm text-slate-400">
                {tier.covers.map((c) => (
                  <li key={c} className="flex gap-2">
                    <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-brand-400" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
              {tier.note && (
                <p className="mt-4 border-t border-ink-800 pt-3 text-xs text-slate-500">
                  {tier.note}
                </p>
              )}
            </article>
          ))}
        </div>
        <p className="mt-5 max-w-3xl text-sm text-slate-500">
          Prices are per month and exclude taxes. They cover governance review work on the scope
          described — they do not buy an SSO integration or a certification, because neither exists yet.
          The ingestion endpoint is included in a pilot: one HTTP endpoint and a key we issue by hand,
          documented at{" "}
          <Link to="/ingest" className="text-brand-400 underline">
            /ingest
          </Link>
          . There is no self-serve signup and no per-customer isolation.
        </p>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/40">
        <div className="mx-auto max-w-[1500px] px-4 py-14 sm:px-6 sm:py-16">
          <p className="text-xs font-semibold tracking-widest text-brand-400 uppercase">
            How a pilot works
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Four steps, in this order
          </h2>
          <p className="mt-3 max-w-3xl text-slate-400">
            Nothing is signed at step one and no data moves before step two is done.
          </p>
          <ol className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {PILOT_STEPS.map((step, i) => (
              <li key={step.title} className="card">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-ink-600 bg-ink-800 font-mono text-sm text-brand-400">
                  {i + 1}
                </span>
                <h3 className="mt-3 text-base font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 py-14 sm:px-6 sm:py-16">
        <div className="max-w-3xl">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            The honest state of the company
          </h2>
          <p className="mt-4 text-[15px] text-slate-300">
            We have no SOC 2 or ISO 27001 report yet, and no customers. If that is a blocker for you
            today, tell us — it is the honest state, and it is why a pilot is scoped tightly.
          </p>
          <p className="mt-3 text-sm text-slate-400">
            What that means in practice is on the{" "}
            <a href="/trust" className="text-brand-400 underline">
              trust page
            </a>
            : what we hold, what we do not, and what we will not claim. Our{" "}
            <Link to="/" className="text-brand-400 underline">
              product page
            </Link>{" "}
            lists the same status for each capability, including the ones marked roadmap and not
            built.
          </p>

          <div className="mt-10 rounded-xl border border-ink-700 bg-ink-900/70 p-6">
            <h2 className="text-xl font-semibold">To start a pilot</h2>
            <p className="mt-2 text-sm text-slate-400">
              The demo-request form is the only way to buy. Tell us the agent workflow you want
              reviewed and who would read the findings. There is no self-serve signup, no trial that
              charges at the end, and no card details are taken anywhere on this site.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link to="/" hash="demo-request" className="btn-primary px-5 py-3 text-base">
                Request a demo
              </Link>
              <Link to="/demo" className="btn-ghost px-5 py-3 text-base">
                See the sample-data demo
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
