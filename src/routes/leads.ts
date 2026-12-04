import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Owner-only lead view.
 *
 * GET /leads?token=...
 *
 * Renders the demo-request log as server-side HTML. The page is only rendered
 * when the request carries the expected token; every other request gets a plain
 * 404, so the page's existence is not advertised. Nothing here links to it and
 * the token is never logged or echoed into the response.
 */
const LEADS_DIR = process.env.LEADS_DIR ?? "/home/team/shared/leads";
const LEADS_FILE = path.join(LEADS_DIR, "demo-requests.jsonl");
const TOKEN_FILE = path.join(LEADS_DIR, ".lead-token");

interface Lead {
  receivedAt?: string;
  name?: string;
  workEmail?: string;
  company?: string;
  role?: string;
  evaluating?: string;
  note?: string;
}

async function expectedToken(): Promise<string> {
  const fromEnv = (process.env.LEAD_VIEW_TOKEN ?? "").trim();
  if (fromEnv !== "") return fromEnv;
  try {
    return (await readFile(TOKEN_FILE, "utf8")).trim();
  } catch {
    return "";
  }
}

function tokenMatches(given: string, expected: string): boolean {
  if (given === "" || expected === "") return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function esc(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatWhen(iso: unknown): string {
  if (typeof iso !== "string") return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return esc(iso);
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

async function readLeads(): Promise<{ leads: Lead[]; badLines: number }> {
  let raw = "";
  try {
    raw = await readFile(LEADS_FILE, "utf8");
  } catch {
    return { leads: [], badLines: 0 };
  }
  const leads: Lead[] = [];
  let badLines = 0;
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "") continue;
    try {
      const parsed = JSON.parse(trimmed) as Lead;
      if (parsed && typeof parsed === "object") leads.push(parsed);
      else badLines += 1;
    } catch {
      badLines += 1;
    }
  }
  leads.sort((a, b) => {
    const ta = Date.parse(a.receivedAt ?? "") || 0;
    const tb = Date.parse(b.receivedAt ?? "") || 0;
    return tb - ta;
  });
  return { leads, badLines };
}

function notFound(): Response {
  return new Response("Not found\n", {
    status: 404,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

function page(leads: Lead[], badLines: number): string {
  const rows = leads
    .map((lead) => {
      const note = lead.note ?? lead.evaluating ?? "";
      return `<article class="lead">
      <header>
        <h2>${esc(lead.name) || "—"} <span class="co">${esc(lead.company) || "—"}</span></h2>
        <time>${formatWhen(lead.receivedAt)}</time>
      </header>
      <dl>
        <div><dt>Work email</dt><dd><a href="mailto:${esc(lead.workEmail)}">${esc(lead.workEmail) || "—"}</a></dd></div>
        <div><dt>Company</dt><dd>${esc(lead.company) || "—"}</dd></div>
        <div><dt>Role</dt><dd>${esc(lead.role) || "—"}</dd></div>
      </dl>
      ${note ? `<p class="note">${esc(note)}</p>` : ""}
    </article>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Demo requests — ${leads.length}</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: #05080f; color: #cbd5e1; font: 15px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 60rem; margin: 0 auto; padding: 2.5rem 1.25rem 4rem; }
  h1 { color: #f1f5f9; font-size: 1.6rem; margin: 0 0 .4rem; }
  .count { color: #f1f5f9; font-weight: 600; }
  .warn { margin: 1rem 0 2rem; padding: .6rem .9rem; border: 1px solid #7f1d1d; border-radius: .5rem; background: #2a0f12; color: #fca5a5; font-size: .85rem; }
  .empty { color: #94a3b8; border: 1px dashed #2b3a4f; border-radius: .75rem; padding: 1.25rem; }
  .lead { border: 1px solid #1d2939; border-radius: .75rem; background: #0a1018; padding: 1.1rem 1.25rem; margin-bottom: .9rem; }
  .lead header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .25rem .75rem; align-items: baseline; }
  .lead h2 { margin: 0; font-size: 1.05rem; color: #f1f5f9; }
  .co { color: #7dd3fc; font-weight: 500; }
  time { color: #94a3b8; font-size: .8rem; font-variant-numeric: tabular-nums; }
  dl { display: grid; gap: .35rem 1.5rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); margin: .8rem 0 0; }
  dt { color: #64748b; font-size: .7rem; letter-spacing: .08em; text-transform: uppercase; }
  dd { margin: 0; font-size: .9rem; word-break: break-word; }
  a { color: #7dd3fc; }
  .note { margin: .9rem 0 0; padding-top: .8rem; border-top: 1px solid #1d2939; white-space: pre-wrap; font-size: .9rem; color: #cbd5e1; }
</style>
</head>
<body>
<main>
  <h1>Demo requests</h1>
  <p><span class="count">${leads.length}</span> request${leads.length === 1 ? "" : "s"} received, newest first.</p>
  <p class="warn">Private view. Do not share this URL.</p>
  ${badLines > 0 ? `<p class="empty">${badLines} unreadable line${badLines === 1 ? "" : "s"} skipped.</p>` : ""}
  ${leads.length === 0 ? `<p class="empty">No demo requests yet. Submissions to the form on the site appear here.</p>` : rows}
</main>
</body>
</html>`;
}

export const Route = createFileRoute("/leads")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const given = url.searchParams.get("token") ?? "";
        const expected = await expectedToken();
        if (!tokenMatches(given, expected)) return notFound();

        const { leads, badLines } = await readLeads();
        return new Response(page(leads, badLines), {
          status: 200,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
            "referrer-policy": "no-referrer",
            "x-robots-tag": "noindex, nofollow",
          },
        });
      },
    },
  },
});
