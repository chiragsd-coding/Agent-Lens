/**
 * Server functions for the private runs view.
 *
 * Kept in their own module so the route file stays a plain React component: the
 * disk access here never reaches the client bundle.
 */
import { createServerFn } from "@tanstack/react-start";

import { toRun } from "~/data/ingest";
import type { Run } from "~/data/runs";

export type RunsResult = { ok: true; runs: Run[] } | { ok: false };

/**
 * Returns every ingested run, adapted for the explorer, but only for a caller
 * that presents the view token. A wrong or missing token is indistinguishable
 * from an empty result — the caller turns that into a 404.
 */
export const listIngestedRuns = createServerFn({ method: "GET" })
  .validator((token: unknown) => (typeof token === "string" ? token : ""))
  .handler(async ({ data: token }): Promise<RunsResult> => {
    const { expectedViewToken, tokenMatches, listRuns } = await import("./store");
    const expected = await expectedViewToken();
    if (!tokenMatches(token, expected)) return { ok: false };
    const stored = await listRuns();
    return { ok: true, runs: stored.map(toRun) };
  });
