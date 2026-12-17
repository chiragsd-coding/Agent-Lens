/*
 * Trust and data handling — /trust
 *
 * Written for a bank's legal and security reviewer. Every sentence must be true
 * of the site as it exists today.
 *
 * PLACEHOLDERS on this page, deliberately left blank rather than invented:
 *   1. [legal entity — to be completed]      — "Terms of use", operator of this website
 *   2. [governing law — to be completed]     — "Terms of use", governing law
 *
 * Verified against the built site before writing the cookies/analytics section:
 * the server sends no Set-Cookie header, the page loads no third-party scripts or
 * fonts, and the only browser storage used is TanStack Router's sessionStorage
 * scroll-position restore, which never leaves the visitor's browser.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export const Route = createFileRoute("/trust")({
  head: () => ({
    meta: [
      { title: "Trust and data handling — AgentLens" },
      {
        name: "description",
        content:
          "What the AgentLens website collects, how long we keep it, what security we have today, what we do not have yet, and the terms for using this site. A pre-launch product, described honestly.",
      },
    ],
  }),
  component: Trust,
});

const LAST_UPDATED = "4 December 2026";

const CONTENTS = [
  { id: "collects", label: "What this website collects" },
  { id: "uses", label: "What we do with it" },
  { id: "retention", label: "How long we keep it" },
  { id: "rights", label: "Your rights" },
  { id: "security", label: "Security and data handling" },
  { id: "terms", label: "Terms of use for this website" },
  { id: "changes", label: "Changes to this page" },
];

function Section({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-ink-800 py-10 sm:py-12">
      <div className="max-w-3xl">
        {eyebrow && (
          <p className="text-xs font-semibold tracking-widest text-brand-400 uppercase">{eyebrow}</p>
        )}
        <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
        <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-slate-300">{children}</div>
      </div>
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 text-sm text-slate-400">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-brand-400" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Trust() {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <div className="mx-auto max-w-[1500px] px-4 pt-16 sm:px-6 sm:pt-20">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-widest text-brand-400 uppercase">Trust</p>
          <h1 className="mt-3 text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
            Trust and data handling
          </h1>
          <div className="mt-6 rounded-xl border border-brand-500/40 bg-brand-500/5 p-4 text-[15px] text-slate-200">
            AgentLens is a pre-launch product. This page describes what this website collects, what we
            have built, and what we have not. It is written to be read, not to pass an audit.
          </div>
        </div>

        <nav
          aria-label="On this page"
          className="mt-8 max-w-3xl rounded-xl border border-ink-700 bg-ink-900/50 p-4"
        >
          <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">On this page</p>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            {CONTENTS.map((c) => (
              <li key={c.id}>
                <a href={`#${c.id}`} className="text-brand-400 underline-offset-2 hover:underline">
                  {c.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mx-auto max-w-[1500px] px-4 sm:px-6">
        <Section id="collects" eyebrow="1. Collection" title="What this website collects">
          <p>
            This is a public marketing website with one form on it. We do not ingest, connect to or
            monitor any customer's AI agents, and there is no way to do that from this site. Below is
            everything this website collects.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <article className="card">
              <h3 className="text-base font-semibold">Demo requests</h3>
              <p className="mt-2 text-sm text-slate-400">
                If you submit the demo-request form, we receive your name, work email, company, role,
                and whatever you type into the free-text field describing what you are evaluating. The
                form also contains one hidden field that real visitors never see and never fill in; it
                exists only to filter automated submissions.
              </p>
              <p className="mt-2 text-sm text-slate-400">
                Submissions are stored as plain log entries in a file on our own server. They are not
                sold, not shared with third parties, and not used for advertising.
              </p>
            </article>

            <article className="card">
              <h3 className="text-base font-semibold">Server logs</h3>
              <p className="mt-2 text-sm text-slate-400">
                Standard request metadata — IP address, user agent, requested path and timestamp — may
                be recorded by the infrastructure that serves this site. Our application server keeps
                no access log of its own. Where such metadata exists, we use it only for security and
                abuse prevention.
              </p>
            </article>

            <article className="card">
              <h3 className="text-base font-semibold">Cookies and analytics</h3>
              <p className="mt-2 text-sm text-slate-400">
                This site sets no cookies and runs no analytics or advertising trackers. It loads no
                third-party scripts and no third-party fonts; every asset is served from this domain.
              </p>
              <p className="mt-2 text-sm text-slate-400">
                The only thing written in your browser is the page-scroll position that the site's
                router keeps in <span className="mono">sessionStorage</span> so it can restore your
                place in a tab. It stays on your device, is not sent to us, and is discarded when you
                close the tab.
              </p>
            </article>

            <article className="card">
              <h3 className="text-base font-semibold">The demo itself</h3>
              <p className="mt-2 text-sm text-slate-400">
                The interactive demo runs entirely on sample data that is built into the page. It is
                clearly labelled as sample data, it describes no real company or system, and nothing
                you click, filter or replay in the demo is sent to us or stored.
              </p>
            </article>
          </div>
        </Section>

        <Section id="uses" eyebrow="2. Use" title="What we do with it">
          <p>
            We use a demo request to reply to you, to understand who is interested in the product, and
            to keep records of the conversation. That is the whole of it.
          </p>
          <Bullets
            items={[
              "No profiling, no scoring of you or your organisation, and no automated decision-making.",
              "No resale and no sharing with third parties.",
              "No mailing list: there is no newsletter, no sequence and nothing to unsubscribe from.",
              "No advertising, retargeting or advertising pixels on this site.",
            ]}
          />
        </Section>

        <Section id="retention" eyebrow="3. Retention" title="How long we keep it">
          <Bullets
            items={[
              "Demo requests: kept until the conversation ends, or 24 months after the last contact, whichever comes first — then deleted.",
              "Ingested agent runs: kept until you ask us to delete them. There is no automatic expiry yet.",
              "Server logs, where they exist: kept for 30 days.",
            ]}
          />
          <p>
            To ask us to delete a demo request before then, use the{" "}
            <Link to="/" hash="demo-request" className="text-brand-400 underline">
              demo-request form
            </Link>{" "}
            with "privacy request" in the note, and tell us the email address you used.
          </p>
        </Section>

        <Section id="rights" eyebrow="4. Rights" title="Your rights">
          <p>
            You can ask for access to the information we hold about you, ask us to correct it, ask us
            to delete it, or object to us holding it. You can also ask what we have done with it.
          </p>
          <p>
            Route every request through the{" "}
            <Link to="/" hash="demo-request" className="text-brand-400 underline">
              demo-request form
            </Link>{" "}
            with "privacy request" in the note — there is no business email address yet, and the form
            is the only channel we can actually read. We will respond within 30 days.
          </p>
          <p>
            If you are not satisfied with our response, you can complain to a data-protection
            authority in your own country. We do not name one as "ours" here, because where we are
            established is not yet settled — see the placeholder in the terms below.
          </p>
        </Section>

        <Section id="security" eyebrow="5. Security" title="Security and data handling, in plain English">
          <p>
            Two honest lists: what exists today, and what does not. The second list is longer, and
            that is the point of this page.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <article className="card border-emerald-500/30">
              <h3 className="text-base font-semibold text-slate-100">What we have today</h3>
              <div className="mt-3">
                <Bullets
                  items={[
                    "TLS on every request to this site.",
                    "Demo requests stored on a single managed host, with access limited to the small team building the product.",
                    "Pilot agent runs sent to the ingestion API are stored as JSON files on that same host, readable only by us and by anyone holding the run-view token. Not encrypted at rest by us. Deleted when you ask.",
                    "No production tenancy, because there are no production customers.",
                  ]}
                />
              </div>
            </article>

            <article className="card border-amber-500/30">
              <h3 className="text-base font-semibold text-slate-100">What we do not have yet</h3>
              <div className="mt-3">
                <Bullets
                  items={[
                    "No SOC 2 report and no ISO 27001 certificate.",
                    "No independent penetration test.",
                    "No data processing agreement signed with anyone.",
                    "No data-residency options.",
                    "No SSO and no role-based access control.",
                    "No tenant isolation.",
                    "No ingestion SDK — only the single HTTP endpoint, and a key we issue by hand.",
                    "No encryption at rest for stored traces, and no retention automation.",
                  ]}
                />
              </div>
            </article>
          </div>

          <p className="mt-5 rounded-xl border border-brand-500/40 bg-brand-500/5 p-4 text-[15px] text-slate-200">
            A regulated buyer cannot deploy AgentLens today, and this page exists so you can see that
            clearly rather than discover it late.
          </p>

          <h3 className="mt-8 text-lg font-semibold">Ingested traces, if you send us any</h3>
          <p>
            The pilot ingestion API at <span className="mono">POST /api/ingest/run</span> is real, and a
            pilot can send its own agent runs to it today. What happens to them is deliberately boring:
            each run is written as a JSON file on our host, outside anything the web server serves;
            access is by the API key we issue by hand, and the private view of them is opened with a
            separate token. They are <strong className="text-slate-300">not encrypted at rest by us</strong>{" "}
            and nothing is deleted automatically — ask us and we delete a run, or all of them. No
            anomaly detection runs over an ingested trace yet, and there is no per-customer isolation:
            one key, one workspace.
          </p>

          <h3 className="mt-8 text-lg font-semibold">If you become a customer</h3>
          <p>
            Before any of your data is processed, we will sign your data processing agreement,
            complete your security questionnaire in writing, and share our test results with you. A
            pilot is scoped in writing first, so you know exactly which workflow is in scope and what
            is explicitly not. Until that has happened, the two lists above are the accurate state.
          </p>

          <h3 className="mt-8 text-lg font-semibold">Payments, if a pilot is paid online</h3>
          <p>
            Payment configuration is per gateway, chosen by us and set as server environment
            variables. One of Stripe, PayPal, Razorpay or Square is selected in configuration, and
            only that gateway's variables are read — the selection is not hard-coded in the page you
            are reading, and no gateway key is ever sent to your browser.
          </p>
          <Bullets
            items={[
              "No card data touches our servers. If a pilot is paid online, the button redirects you to the gateway's own hosted checkout page, where the card details are entered and handled. We only ever receive the gateway's confirmation that a payment happened.",
              "We do not claim PCI compliance. We are not a payment processor, we do not store, process or transmit card numbers, and a hosted redirect keeps card data with the gateway.",
              "The gateway we use is an additional subprocessor for payment data. Which one is selected, and which configuration variables are present, is visible only to the operator of this site, never publicly.",
              "Webhook notifications from the gateway are accepted only if their signature verifies against the shared secret; unverified ones are rejected and discarded. Verified ones are recorded as a small non-sensitive summary — event type, amount, currency and gateway event id — with no card data and no raw payload.",
              "Today no gateway is configured, so there is no buy button and no card form on this site. A pilot is agreed in writing.",
            ]}
          />
        </Section>

        <Section id="terms" eyebrow="6. Terms" title="Terms of use for this website">
          <p>
            This website is operated by <span className="mono">[legal entity — to be completed]</span>.
            By using it you accept these terms.
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold">Provided as-is, for evaluation</h3>
              <p className="mt-1.5 text-sm text-slate-400">
                This site and the demo on it are provided as-is, for evaluation only, with no warranty
                of any kind to the extent the law allows. We do not promise that the site will be
                available, uninterrupted or free of errors.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold">The demo traces are fabricated</h3>
              <p className="mt-1.5 text-sm text-slate-400">
                Every trace, cost figure, prompt, tool call and anomaly flag in the demo is invented
                sample data. It must not be relied on as evidence about any real system, any real
                agent, or any real spend. The capabilities described on the product page are being
                built, not shipped.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold">Nothing here is an offer</h3>
              <p className="mt-1.5 text-sm text-slate-400">
                The prices shown on the pricing page are target prices, not a published price list.
                Nothing on this website is an offer, a contract or a commitment to supply anything,
                and no purchase can be made through it. An engagement only exists once it is agreed in
                writing and signed.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold">Content and code belong to us</h3>
              <p className="mt-1.5 text-sm text-slate-400">
                The text, design, code and demo data on this site belong to us. You may read, link to
                and quote briefly from this site. You may not scrape it, copy it in bulk, republish it
                as your own, or use it to train a model without our written permission.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold">Liability</h3>
              <p className="mt-1.5 text-sm text-slate-400">
                To the extent the law allows, we are not liable for any loss arising from your use of
                this website or reliance on the demo, including any decision made on the basis of
                sample data. Nothing in these terms limits liability that cannot lawfully be limited.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold">Changes</h3>
              <p className="mt-1.5 text-sm text-slate-400">
                We may change this website, and these terms, at any time. The version published here
                is the one that applies.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold">Governing law</h3>
              <p className="mt-1.5 text-sm text-slate-400">
                These terms are governed by{" "}
                <span className="mono">[governing law — to be completed]</span>, and the courts of that
                jurisdiction have exclusive jurisdiction over any dispute about them.
              </p>
            </div>
          </div>
        </Section>

        <Section id="changes" eyebrow="7. Changes" title="Changes to this page">
          <p>
            <strong className="text-slate-200">Last updated: {LAST_UPDATED}.</strong> Material changes
            to what this site collects, how long we keep it, or what security we hold will be noted
            here, with the date they take effect. This page describes a product that is still being
            built, so it will change; the date above tells you how current it is.
          </p>
        </Section>

        <section className="border-t border-ink-800 py-10 sm:py-12">
          <div className="max-w-3xl rounded-xl border border-ink-700 bg-ink-900/70 p-6">
            <h2 className="text-xl font-semibold">Questions, or a security questionnaire</h2>
            <p className="mt-2 text-sm text-slate-400">
              The demo-request form is the only contact route — there is no business email yet. Put
              "privacy request" in the note for anything about your data, or say that you want to send
              a security questionnaire and we will reply with what we can answer today.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link to="/" hash="demo-request" className="btn-primary px-5 py-3 text-base">
                Request a demo
              </Link>
              <Link to="/" className="btn-ghost px-5 py-3 text-base">
                Product
              </Link>
              <Link to="/demo" className="btn-ghost px-5 py-3 text-base">
                Sample-data demo
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
