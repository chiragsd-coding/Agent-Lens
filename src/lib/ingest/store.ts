/**
 * File-backed storage for ingested runs. Server-only.
 *
 * One JSON file per run under /home/team/shared/ingest/runs/<id>.json — outside
 * the site directory, so it is never served as a static asset. This is pilot
 * storage: no database, no tenancy, no retention automation, no encryption at
 * rest. The keys and the view token live beside it, mode 600, outside git.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { isStoredRun, type StoredRun } from "~/data/ingest";

const INGEST_DIR = process.env.INGEST_DIR ?? "/home/team/shared/ingest";
export const RUNS_DIR = process.env.INGEST_RUNS_DIR ?? path.join(INGEST_DIR, "runs");
const KEY_FILE = path.join(INGEST_DIR, ".api-key");
const VIEW_TOKEN_FILE = path.join(INGEST_DIR, ".view-token");

async function readTrimmed(file: string): Promise<string> {
  try {
    return (await readFile(file, "utf8")).trim();
  } catch {
    return "";
  }
}

/** The ingest key: INGEST_API_KEY, else the generated key file. */
export async function expectedApiKey(): Promise<string> {
  const fromEnv = (process.env.INGEST_API_KEY ?? "").trim();
  if (fromEnv !== "") return fromEnv;
  return readTrimmed(KEY_FILE);
}

/** The private-view token: RUNS_VIEW_TOKEN, else the generated token file. */
export async function expectedViewToken(): Promise<string> {
  const fromEnv = (process.env.RUNS_VIEW_TOKEN ?? "").trim();
  if (fromEnv !== "") return fromEnv;
  return readTrimmed(VIEW_TOKEN_FILE);
}

/** Constant-time comparison; both sides are hashed so lengths always match. */
export function tokenMatches(given: string, expected: string): boolean {
  if (given === "" || expected === "") return false;
  const a = createHash("sha256").update(given, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

/** Keeps a caller-supplied id usable as a file name and nothing more. */
export function safeId(id: string): string {
  const cleaned = id.replace(/[^A-Za-z0-9._-]/g, "-").replace(/^\.+/, "").slice(0, 120);
  return cleaned === "" ? "run" : cleaned;
}

/**
 * Writes a run to its own file. An existing id is never overwritten: the stored
 * id gains a `-2`, `-3`, … suffix instead, and the caller is told which id won.
 */
export async function writeRun(run: StoredRun): Promise<string> {
  await mkdir(RUNS_DIR, { recursive: true });
  const base = safeId(run.id);
  for (let attempt = 1; attempt <= 100; attempt++) {
    const id = attempt === 1 ? base : `${base}-${String(attempt)}`;
    const file = path.join(RUNS_DIR, `${id}.json`);
    const record: StoredRun = { ...run, id };
    try {
      await writeFile(file, `${JSON.stringify(record, null, 2)}\n`, {
        encoding: "utf8",
        mode: 0o640,
        flag: "wx",
      });
      return id;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "EEXIST") continue;
      throw err;
    }
  }
  throw new Error("could not find a free id for this run");
}

/** Every stored run, newest first by the time the run started. */
export async function listRuns(): Promise<StoredRun[]> {
  let names: string[];
  try {
    names = await readdir(RUNS_DIR);
  } catch {
    return [];
  }
  const runs: StoredRun[] = [];
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    try {
      const parsed: unknown = JSON.parse(await readFile(path.join(RUNS_DIR, name), "utf8"));
      if (isStoredRun(parsed)) runs.push(parsed);
    } catch {
      // An unreadable file is skipped, not fatal — the view still lists the rest.
    }
  }
  runs.sort((a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0));
  return runs;
}
