import { createFileRoute } from "@tanstack/react-router";
import { randomUUID } from "node:crypto";
import { selectAdapter } from "~/lib/payments";

/**
 * POST /api/checkout
 *
 * Creates a hosted checkout for the selected gateway and returns its redirect
 * URL. When no gateway is selected, or the selected one is missing variables,
 * this returns 503 with `{ configured: false, provider, missing }` — never a
 * stack trace and never a fake success.
 *
 * Body (optional): { tier: "pilot" | "team" | "enterprise" }, default "pilot".
 * Amounts are minor units and the currency is explicit; the description names
 * the tier, and the price is the target price published on /pricing.
 */
const TIERS = {
  pilot: {
    amountMinor: 50_000,
    currency: "USD",
    description: "AgentLens pilot — one agent workflow, written governance findings (per month)",
  },
  team: {
    amountMinor: 250_000,
    currency: "USD",
    description: "AgentLens team — up to ten agent workflows, monthly governance report (per month)",
  },
  enterprise: {
    amountMinor: 800_000,
    currency: "USD",
    description: "AgentLens enterprise — multiple business units, audit evidence pack (per month)",
  },
} as const;

type TierName = keyof typeof TIERS;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export const Route = createFileRoute("/api/checkout")({
  server: {
    handlers: {
      GET: () => json({ configured: false, error: "POST only." }, 405),
      POST: async ({ request }) => {
        let tier: string = "pilot";
        try {
          const body = (await request.json()) as { tier?: unknown };
          if (typeof body?.tier === "string" && body.tier.trim() !== "") tier = body.tier.trim().toLowerCase();
        } catch {
          // No body, or not JSON: the default tier applies.
        }

        if (!Object.hasOwn(TIERS, tier)) {
          return json({ configured: false, error: "Unknown tier." }, 400);
        }
        const chosen = TIERS[tier as TierName];

        // The gateway is resolved per request. PAYMENT_RETURN_URL is derived from
        // the request origin when the operator has not pinned one, so the
        // gateway's success/cancel pages come back to whichever host is live.
        const origin = new URL(request.url).origin;
        const env = {
          ...process.env,
          PAYMENT_RETURN_URL: process.env.PAYMENT_RETURN_URL || origin,
        };

        const { provider, adapter } = selectAdapter(env);
        if (provider === null || adapter === null) {
          return json({ configured: false, provider: null, missing: [] }, 503);
        }
        const missing = adapter.missingVars();
        if (missing.length > 0) {
          return json({ configured: false, provider, missing }, 503);
        }

        const reference = `agentlens-${tier}-${randomUUID()}`;
        try {
          const result = await adapter.createCheckout({
            amountMinor: chosen.amountMinor,
            currency: chosen.currency,
            description: chosen.description,
            reference,
          });
          return json(
            {
              configured: true,
              provider,
              url: result.url,
              reference: result.providerReference,
              amountMinor: chosen.amountMinor,
              currency: chosen.currency,
              tier,
            },
            200,
          );
        } catch (err) {
          // Never surface the gateway's raw error body, a key or a stack trace.
          console.error(
            `checkout: ${provider} refused the checkout request — ${err instanceof Error ? err.message : "unknown error"}`,
          );
          return json(
            {
              configured: true,
              provider,
              error: "The payment provider rejected the checkout request. Nothing was charged.",
            },
            502,
          );
        }
      },
    },
  },
});
