import { createFileRoute } from "@tanstack/react-router";

import { MAX_BODY_BYTES, validateRun, type StoredRun } from "~/data/ingest";

/**
 * Pilot ingest endpoint.
 *
 * POST /api/ingest/run
 * Authorization: Bearer <key>
 *
 * Accepts one agent run as JSON, validates it strictly, and stores it as a
 * single file under /home/team/shared/ingest/runs/<id>.json, which the private
 * /runs view reads back. One key, one workspace, no tenancy — a pilot, not a
 * service. Request bodies and the key are never logged.
 */
const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });

export const Route = createFileRoute("/api/ingest/run")({
  server: {
    handlers: {
      GET: () =>
        json(
          { ok: false, error: "POST only. Send a run as JSON with an Authorization: Bearer key." },
          405,
          { allow: "POST" },
        ),

      POST: async ({ request }) => {
        const { expectedApiKey, tokenMatches, writeRun } = await import("~/lib/ingest/store");

        const auth = request.headers.get("authorization") ?? "";
        const given = /^Bearer\s+(.+)$/i.exec(auth.trim())?.[1]?.trim() ?? "";
        const expected = await expectedApiKey();
        if (!tokenMatches(given, expected)) {
          return json(
            { ok: false, error: "Unauthorized. Send Authorization: Bearer <ingest key>." },
            401,
            { "www-authenticate": 'Bearer realm="AgentLens ingest"' },
          );
        }

        const declared = Number(request.headers.get("content-length") ?? "0");
        if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
          return json(
            {
              ok: false,
              error: `Body too large. Limit is ${String(MAX_BODY_BYTES)} bytes (1 MB); this one declared ${String(declared)}.`,
            },
            413,
          );
        }

        let text: string;
        try {
          text = await request.text();
        } catch {
          return json({ ok: false, error: "Could not read the request body." }, 400);
        }
        if (Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) {
          return json(
            { ok: false, error: `Body too large. Limit is ${String(MAX_BODY_BYTES)} bytes (1 MB).` },
            413,
          );
        }

        let payload: unknown;
        try {
          payload = JSON.parse(text) as unknown;
        } catch {
          return json(
            { ok: false, error: "Body is not valid JSON. Send Content-Type: application/json." },
            400,
          );
        }

        const result = validateRun(payload);
        if (!result.ok) {
          return json(
            {
              ok: false,
              error: "Validation failed. Every problem is listed in fields.",
              fields: result.errors,
            },
            400,
          );
        }

        const receivedAt = new Date().toISOString();
        const record: StoredRun = {
          ...result.value,
          id: result.value.id ?? `run-${receivedAt.replace(/[-:.TZ]/g, "")}-${Math.random().toString(36).slice(2, 8)}`,
          receivedAt,
        };

        try {
          const id = await writeRun(record);
          return json({ id, receivedAt }, 202);
        } catch (err) {
          console.error("ingest: failed to store run", err instanceof Error ? err.message : "unknown");
          return json({ ok: false, error: "Could not store that run just now. Try again." }, 500);
        }
      },
    },
  },
});
