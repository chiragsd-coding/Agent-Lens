import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { paymentStatus, variablePresence } from "~/lib/payments";
import { EVENTS_FILE, readEvents } from "~/lib/payments/events";

/**
 * Owner-only payment configuration view.
 *
 * GET /payments?token=...
 *
 * Shows which gateway PAYMENT_PROVIDER selects, which environment variables are
 * present (names only — never a value, never a prefix of one) and the last 20
 * verified webhook events. Same token pattern as /leads: the token comes from
 * PAYMENTS_VIEW_TOKEN, or the lead-view token file the owner already holds.
 * Without a valid token every request gets a plain 404, and nothing links here.
 */
const TOKEN_FILE = path.join(
  process.env.LEADS_DIR ?? "/home/team/shared/leads",
  ".lead-token",
);

async function expectedToken(): Promise<string> {
  const fromEnv = (process.env.PAYMENTS_VIEW_TOKEN ?? "").trim();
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

function money(amountMinor: unknown, currency: unknown): string {
  if (typeof amountMinor !== "number") return "—";
  const cur = typeof currency === "string" ? currency : "";
  return `${(amountMinor / 100).toFixed(2)} ${esc(cur)}`.trim();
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

export const Route = createFileRoute("/payments")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const given = url.searchParams.get("token") ?? "";
        const expected = await expectedToken();
        if (!tokenMatches(given, expected)) return notFound();

        const status = paymentStatus();
        const rows = variablePresence();
        const { events, badLines } = await readEvents(20);

        const varRows = rows
          .map((group) => {
            const cells = group.vars
              .map(
                (v) => `<tr class="${v.present ? "present" : v.required ? "absent" : "optional"}">
          <td class="mono">${esc(v.name)}</td>
          <td>${v.required ? "required" : "optional"}</td>
          <td>${v.present ? "present" : "not set"}</td>
        </tr>`,
              )
              .join("\n");
            return `<section class="group${group.selected ? " selected" : ""}">
        <h2>${esc(group.label)} ${
          group.selected
            ? `<span class="pill on">selected</span>`
            : `<span class="pill">not selected</span>`
        } ${group.configured ? `<span class="pill on">configured</span>` : `<span class="pill">incomplete</span>`}</h2>
        <table>
          <thead><tr><th>Variable</th><th>Kind</th><th>State</th></tr></thead>
          <tbody>
${cells}
          </tbody>
        </table>
      </section>`;
          })
          .join("\n");

        const eventRows = events
          .map(
            (e) => `<tr>
        <td class="mono">${formatWhen(e.receivedAt)}</td>
        <td>${esc(e.provider)}</td>
        <td class="mono">${esc(e.type)}</td>
        <td class="mono">${esc(e.eventId) || "—"}</td>
        <td>${money(e.amountMinor, e.currency)}</td>
      </tr>`,
          )
          .join("\n");

        const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Payments — configuration</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: #05080f; color: #cbd5e1; font: 15px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 62rem; margin: 0 auto; padding: 2.5rem 1.25rem 4rem; }
  h1 { color: #f1f5f9; font-size: 1.6rem; margin: 0 0 .4rem; }
  h2 { color: #f1f5f9; font-size: 1rem; margin: 0 0 .6rem; display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
  .state { margin: 1rem 0 2rem; padding: .8rem 1rem; border: 1px solid #1d2939; border-radius: .6rem; background: #0a1018; }
  .state strong { color: #f1f5f9; }
  .warn { margin: 1rem 0 2rem; padding: .6rem .9rem; border: 1px solid #7f1d1d; border-radius: .5rem; background: #2a0f12; color: #fca5a5; font-size: .85rem; }
  .note { color: #94a3b8; font-size: .85rem; }
  .group { border: 1px solid #1d2939; border-radius: .75rem; background: #0a1018; padding: 1rem 1.1rem; margin-bottom: .9rem; }
  .group.selected { border-color: #0369a1; }
  .pill { display: inline-block; border: 1px solid #334155; border-radius: 999px; padding: 0 .5rem; font-size: .7rem; letter-spacing: .04em; text-transform: uppercase; color: #94a3b8; font-weight: 600; }
  .pill.on { border-color: #047857; color: #6ee7b7; }
  table { width: 100%; border-collapse: collapse; font-size: .85rem; }
  th { text-align: left; color: #64748b; font-size: .7rem; letter-spacing: .08em; text-transform: uppercase; font-weight: 600; padding: .2rem .4rem; }
  td { padding: .28rem .4rem; border-top: 1px solid #131c28; }
  tr.absent td:last-child { color: #fca5a5; }
  tr.present td:last-child { color: #6ee7b7; }
  tr.optional td { color: #94a3b8; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .82rem; color: #e2e8f0; }
  .empty { color: #94a3b8; border: 1px dashed #2b3a4f; border-radius: .75rem; padding: 1.25rem; }
</style>
</head>
<body>
<main>
  <h1>Payments</h1>
  <p class="warn">Private view. Do not share this URL. Variable names only — no value is ever shown here.</p>

  <div class="state">
    <p><strong>Gateway selected:</strong> ${
      status.provider === null
        ? "none — <span class=\"mono\">PAYMENT_PROVIDER</span> is unset or not a known gateway"
        : esc(status.provider)
    }</p>
    <p><strong>Checkout available:</strong> ${
      status.configured
        ? "yes — a real redirect is returned by /api/checkout"
        : "no — /api/checkout returns 503"
    }</p>
    ${
      status.missing.length > 0
        ? `<p><strong>Missing for this gateway:</strong> <span class="mono">${status.missing.map(esc).join(", ")}</span></p>`
        : ""
    }
    <p class="note">Known gateways: stripe, paypal, razorpay, square. Set
      <span class="mono">PAYMENT_PROVIDER</span> to one of those and supply its variables.</p>
  </div>

  <h2>Environment variables</h2>
  ${varRows}

  <h2 style="margin-top:2rem">Last 20 verified webhook events</h2>
  <p class="note">Recorded in <span class="mono">${esc(EVENTS_FILE)}</span>. Unverified deliveries are rejected and never written.</p>
  ${
    badLines > 0
      ? `<p class="empty">${badLines} unreadable line${badLines === 1 ? "" : "s"} skipped.</p>`
      : ""
  }
  ${
    events.length === 0
      ? `<p class="empty">No verified webhook events yet.</p>`
      : `<table>
    <thead><tr><th>Received</th><th>Gateway</th><th>Event</th><th>Gateway event id</th><th>Amount</th></tr></thead>
    <tbody>
${eventRows}
    </tbody>
  </table>`
  }
</main>
</body>
</html>`;

        return new Response(body, {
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
