import { createHash, timingSafeEqual } from "node:crypto";
import type { Env } from "./types";

/** A variable counts as present only if it is a non-empty string after trimming. */
export function value(env: Env, name: string): string {
  const raw = env[name];
  return typeof raw === "string" ? raw.trim() : "";
}

export function has(env: Env, name: string): boolean {
  return value(env, name) !== "";
}

export function missingFrom(env: Env, names: readonly string[]): string[] {
  return names.filter((name) => !has(env, name));
}

/** Constant-time string comparison, safe against length differences. */
export function safeEqual(a: string, b: string): boolean {
  // Both sides are hashed first so timingSafeEqual always gets equal lengths.
  const ha = createHash("sha256").update(a, "utf8").digest();
  const hb = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(ha, hb);
}

/** Where a buyer lands after the gateway's hosted checkout. */
export function returnBase(env: Env): string {
  return value(env, "PAYMENT_RETURN_URL").replace(/\/+$/, "");
}

export function minorToDecimal(amountMinor: number): string {
  return (amountMinor / 100).toFixed(2);
}
