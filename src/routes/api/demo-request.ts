import { createFileRoute } from "@tanstack/react-router";
import { appendFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

/**
 * Demo-request intake.
 *
 * This team has no email integration, so a submission is appended as one JSON
 * line to a JSONL file on the team's shared filesystem (outside the site
 * directory, so it is never served) and read by a human. Nothing is emailed and
 * nothing is stored anywhere else.
 *
 * POST /api/demo-request  { name, workEmail, company, role?, evaluating?, website? }
 */
const LEADS_DIR = process.env.LEADS_DIR ?? "/home/team/shared/leads";
const LEADS_FILE = path.join(LEADS_DIR, "demo-requests.jsonl");

const MAX = { name: 120, workEmail: 200, company: 160, role: 120, evaluating: 2000 };

const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

const looksLikeEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export const Route = createFileRoute("/api/demo-request")({
  server: {
    handlers: {
      GET: () => json({ ok: false, error: "POST only." }, 405),
      POST: async ({ request }) => {
        let payload: Record<string, unknown>;
        try {
          payload = (await request.json()) as Record<string, unknown>;
        } catch {
          return json({ ok: false, error: "Expected a JSON body." }, 400);
        }

        // Quiet bot filter: a real browser never fills this field.
        if (str(payload.website, 200) !== "") return json({ ok: true, id: "ignored" });

        const name = str(payload.name, MAX.name);
        const workEmail = str(payload.workEmail, MAX.workEmail);
        const company = str(payload.company, MAX.company);
        const role = str(payload.role, MAX.role);
        const evaluating = str(payload.evaluating, MAX.evaluating);

        const errors: string[] = [];
        if (name.length < 2) errors.push("name");
        if (!looksLikeEmail(workEmail)) errors.push("workEmail");
        if (company.length < 2) errors.push("company");
        if (evaluating.length < 10) errors.push("evaluating");
        if (errors.length > 0)
          return json({ ok: false, error: "Some fields need attention.", fields: errors }, 400);

        const entry = {
          id: randomUUID(),
          receivedAt: new Date().toISOString(),
          name,
          workEmail,
          company,
          role,
          evaluating,
          source: "site:#demo-request",
        };

        try {
          await mkdir(LEADS_DIR, { recursive: true });
          await appendFile(LEADS_FILE, `${JSON.stringify(entry)}\n`, { encoding: "utf8", mode: 0o644 });
        } catch (err) {
          console.error("demo-request: failed to append lead", err);
          return json(
            { ok: false, error: "We could not record that submission just now." },
            500,
          );
        }

        return json({ ok: true, id: entry.id, receivedAt: entry.receivedAt });
      },
    },
  },
});
