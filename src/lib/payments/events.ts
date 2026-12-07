import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { VerifiedEvent } from "./types";

/**
 * Verified webhook events, one JSON line each.
 *
 * Deliberately outside the site directory so it is never served, and it holds
 * only the small non-sensitive summary from parseEvent(): no raw payload, no
 * signature, no secret, no card data.
 */
export const EVENTS_DIR = process.env.PAYMENTS_DIR ?? "/home/team/shared/payments";
export const EVENTS_FILE = path.join(EVENTS_DIR, "events.jsonl");

export async function appendEvent(event: VerifiedEvent): Promise<void> {
  await mkdir(EVENTS_DIR, { recursive: true, mode: 0o750 });
  await appendFile(EVENTS_FILE, `${JSON.stringify(event)}\n`, { encoding: "utf8", mode: 0o640 });
}

export async function readEvents(limit = 20): Promise<{ events: VerifiedEvent[]; badLines: number }> {
  let raw = "";
  try {
    raw = await readFile(EVENTS_FILE, "utf8");
  } catch {
    return { events: [], badLines: 0 };
  }
  const events: VerifiedEvent[] = [];
  let badLines = 0;
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "") continue;
    try {
      const parsed = JSON.parse(trimmed) as VerifiedEvent;
      if (parsed && typeof parsed === "object") events.push(parsed);
      else badLines += 1;
    } catch {
      badLines += 1;
    }
  }
  // Newest first: receivedAt is written by the server on arrival.
  events.sort((a, b) => Date.parse(b.receivedAt ?? "") - Date.parse(a.receivedAt ?? ""));
  return { events: events.slice(0, limit), badLines };
}
