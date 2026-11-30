/** Display helpers shared by the marketing site and the demo dashboard. */

export const fmtCost = (usd: number): string => {
  if (usd === 0) return "$0.00";
  if (usd < 1) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(2)}`;
};

export const fmtTokens = (n: number): string => n.toLocaleString("en-US");

export const fmtDuration = (ms: number): string => {
  if (ms < 1000) return `${String(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const m = Math.floor(ms / 60_000);
  const s = Math.round((ms % 60_000) / 1000);
  return `${String(m)}m ${String(s).padStart(2, "0")}s`;
};

export const fmtBytes = (b: number): string => {
  if (b < 1024) return `${String(b)} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
};

/** Wall-clock label for a step, derived from the run start plus its offset. */
export const fmtStepClock = (startedAt: string, offsetMs: number): string => {
  const base = Date.parse(startedAt);
  if (Number.isNaN(base)) return "--:--:--";
  const d = new Date(base + offsetMs);
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.${p(
    d.getUTCMilliseconds(),
    3,
  )}`;
};

export const fmtStartedAt = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(
    d.getUTCHours(),
  )}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} UTC`;
};

export const jsonish = (args: Record<string, string | number | boolean>): string =>
  Object.entries(args)
    .map(([k, v]) => `${k}=${typeof v === "string" ? JSON.stringify(v) : String(v)}`)
    .join(", ");
