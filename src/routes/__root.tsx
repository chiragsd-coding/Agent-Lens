import { HeadContent, Link, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "~/styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "color-scheme", content: "dark" },
      {
        title: "AgentLens — Observability and governance for enterprise AI agents",
      },
      {
        name: "description",
        content:
          "AgentLens is being built to record every prompt, tool call and decision an AI agent makes, flag data leaks and hallucinations, and show what each run costs. Preview site with an interactive sample-data demo.",
      },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  notFoundComponent: () => (
    <main className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-3 text-slate-400">
        That page does not exist.{" "}
        <Link to="/" className="text-brand-400 underline">
          Back to the home page
        </Link>
        .
      </p>
    </main>
  ),
  component: RootComponent,
});

function Logo({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className} fill="none">
      <rect x="1" y="1" width="30" height="30" rx="8" className="fill-ink-800 stroke-ink-600" />
      <path
        d="M7 20.5 12 11l3.2 6.2L17 14l3 6.5"
        className="stroke-brand-400"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="20.5" r="2.2" className="fill-emerald-400" />
      <path d="M7 24.5h18" className="stroke-ink-500" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink-800 bg-ink-950/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1500px] items-center justify-between gap-1.5 px-2 sm:gap-4 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2 font-semibold text-slate-100 sm:gap-2.5">
          <Logo />
          <span className="tracking-tight">AgentLens</span>
          <span className="ml-1 hidden rounded border border-ink-600 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-slate-400 uppercase sm:inline">
            Preview
          </span>
        </Link>
        {/* Kept on one line at every width: the header is a fixed h-14 and the
            demo banner sticks at exactly that offset, so wrapped labels would
            push the nav out of the bar. */}
        <nav aria-label="Main" className="flex items-center gap-0.5 text-xs sm:gap-2 sm:text-sm">
          <Link
            to="/"
            className="hidden shrink-0 rounded px-1 py-1.5 whitespace-nowrap text-slate-300 hover:bg-ink-800 hover:text-slate-100 min-[380px]:inline-block sm:px-2.5"
          >
            Product
          </Link>
          <Link
            to="/demo"
            className="shrink-0 rounded px-1 py-1.5 whitespace-nowrap text-slate-300 hover:bg-ink-800 hover:text-slate-100 sm:px-2.5"
          >
            Live demo
          </Link>
          <Link
            to="/pricing"
            className="hidden shrink-0 rounded px-1 py-1.5 whitespace-nowrap text-slate-300 hover:bg-ink-800 hover:text-slate-100 min-[380px]:inline-block sm:px-2.5"
            activeProps={{ className: "text-slate-100" }}
          >
            Pricing
          </Link>
          <Link
            to="/ingest"
            className="hidden shrink-0 rounded px-1 py-1.5 whitespace-nowrap text-slate-300 hover:bg-ink-800 hover:text-slate-100 min-[420px]:inline-block sm:px-2.5"
            activeProps={{ className: "text-slate-100" }}
          >
            Ingest
          </Link>
          <a
            href="/#demo-request"
            className="shrink-0 rounded-lg bg-brand-500 px-1.5 py-1.5 font-medium whitespace-nowrap text-ink-950 hover:bg-brand-400 sm:px-3"
          >
            Request a demo
          </a>
        </nav>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-ink-800 py-10">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-4 px-4 text-sm text-slate-400 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2.5">
          <Logo className="h-5 w-5" />
          <span className="text-slate-300">AgentLens</span>
        </div>
        <p className="max-w-xl">
          Preview build. The traces in the demo are synthetic sample data; a pilot can send its own agent
          runs through the ingestion API. AgentLens holds no certifications or compliance attestations,
          and this site names no customers.
        </p>
        <nav aria-label="Footer" className="flex gap-4">
          <Link to="/" className="hover:text-slate-200">
            Product
          </Link>
          <Link to="/demo" className="hover:text-slate-200">
            Live demo
          </Link>
          <Link to="/pricing" className="hover:text-slate-200">
            Pricing
          </Link>
          <Link to="/ingest" className="hover:text-slate-200">
            Ingest
          </Link>
          <Link to="/trust" className="hover:text-slate-200">
            Trust
          </Link>
        </nav>
      </div>
    </footer>
  );
}

function RootComponent() {
  return (
    <RootDocument>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-brand-500 focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink-950"
      >
        Skip to content
      </a>
      <SiteHeader />
      <Outlet />
      <SiteFooter />
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
