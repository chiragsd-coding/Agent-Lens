import { createFileRoute } from "@tanstack/react-router";
import { paymentStatus } from "~/lib/payments";

/**
 * GET /api/payments/status
 *
 * `{ provider, configured, missing: [] }` — the names of missing variables,
 * never their values, and no other server detail.
 */
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
    },
  });

export const Route = createFileRoute("/api/payments/status")({
  server: {
    handlers: {
      GET: () => {
        const { provider, configured, missing } = paymentStatus();
        return json({ provider, configured, missing });
      },
    },
  },
});
