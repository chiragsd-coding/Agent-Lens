import { createFileRoute } from "@tanstack/react-router";
import { appendEvent } from "~/lib/payments/events";
import { PROVIDERS, getAdapter } from "~/lib/payments";
import type { ProviderName } from "~/lib/payments";

/**
 * POST /api/webhooks/<provider>
 *
 * Verifies the gateway's signature against the raw request body. Unverified
 * requests get 400 and nothing is written. Verified requests are reduced to a
 * non-sensitive summary (parseEvent) and appended as one JSON line to
 * /home/team/shared/payments/events.jsonl, then acknowledged with 200.
 *
 * No secret, no signature and no card data is ever logged or stored.
 */
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export const Route = createFileRoute("/api/webhooks/$provider")({
  server: {
    handlers: {
      GET: () => json({ ok: false, error: "POST only." }, 405),
      POST: async ({ request }) => {
        const path = new URL(request.url).pathname;
        const name = path.split("/").filter(Boolean).pop() ?? "";
        const provider = (PROVIDERS as readonly string[]).includes(name)
          ? (name as ProviderName)
          : null;
        if (provider === null) return json({ ok: false, error: "Unknown provider." }, 404);

        const origin = new URL(request.url).origin;
        const env = {
          ...process.env,
          PAYMENT_RETURN_URL: process.env.PAYMENT_RETURN_URL || origin,
          SQUARE_WEBHOOK_URL: process.env.SQUARE_WEBHOOK_URL || `${origin}/api/webhooks/square`,
        };

        const adapter = getAdapter(provider, env);
        const missing = adapter.missingVars();
        if (missing.length > 0) {
          // Cannot verify without the shared secret — say so, record nothing.
          return json({ ok: false, configured: false, provider, missing }, 503);
        }

        const rawBody = await request.text();
        const verdict = await adapter.verifyWebhook(request.headers, rawBody);
        if (!verdict.verified) {
          console.warn(
            `webhook: ${provider} rejected an unverified delivery — ${verdict.reason ?? "signature mismatch"}`,
          );
          return json({ ok: false, error: "Signature verification failed." }, 400);
        }

        const event = adapter.parseEvent(request.headers, rawBody);
        try {
          await appendEvent(event);
        } catch (err) {
          console.error(
            `webhook: ${provider} verified but could not be recorded — ${err instanceof Error ? err.message : "unknown error"}`,
          );
          // 500 so the gateway retries: the event is verified but not yet stored.
          return json({ ok: false, error: "Could not record the event." }, 500);
        }

        return json({ ok: true, provider, eventId: event.eventId, type: event.type }, 200);
      },
    },
  },
});
