import { createPaypalAdapter, requiredVars as paypalVars } from "./paypal";
import { createRazorpayAdapter, requiredVars as razorpayVars } from "./razorpay";
import { createSquareAdapter, requiredVars as squareVars } from "./square";
import { createStripeAdapter, requiredVars as stripeVars } from "./stripe";
import { value } from "./env";
import type { Env, PaymentAdapter, ProviderName } from "./types";

/**
 * Provider selection. Resolved at request time from PAYMENT_PROVIDER — never
 * hard-coded, never imported by client-side code.
 *
 *   PAYMENT_PROVIDER=stripe   → stripe
 *   PAYMENT_PROVIDER=paypal   → paypal
 *   PAYMENT_PROVIDER=razorpay → razorpay
 *   PAYMENT_PROVIDER=square   → square
 *   unset / none / anything else → no provider selected
 */
export const PROVIDERS = ["stripe", "paypal", "razorpay", "square"] as const;

export const REQUIRED_VARS: Record<ProviderName, readonly string[]> = {
  stripe: stripeVars,
  paypal: paypalVars,
  razorpay: razorpayVars,
  square: squareVars,
};

export const PROVIDER_LABEL: Record<ProviderName, string> = {
  stripe: "Stripe",
  paypal: "PayPal",
  razorpay: "Razorpay",
  square: "Square",
};

export function resolveProvider(env: Env = process.env): ProviderName | null {
  const raw = value(env, "PAYMENT_PROVIDER").toLowerCase();
  return (PROVIDERS as readonly string[]).includes(raw) ? (raw as ProviderName) : null;
}

export function getAdapter(name: ProviderName, env: Env = process.env): PaymentAdapter {
  switch (name) {
    case "stripe":
      return createStripeAdapter(env);
    case "paypal":
      return createPaypalAdapter(env);
    case "razorpay":
      return createRazorpayAdapter(env);
    case "square":
      return createSquareAdapter(env);
  }
}

export interface PaymentStatus {
  provider: ProviderName | null;
  configured: boolean;
  missing: string[];
}

/** The public status: names of missing variables only, never values. */
export function paymentStatus(env: Env = process.env): PaymentStatus {
  const provider = resolveProvider(env);
  if (provider === null) return { provider: null, configured: false, missing: [] };
  const adapter = getAdapter(provider, env);
  const missing = adapter.missingVars();
  return { provider, configured: missing.length === 0, missing };
}

export function selectAdapter(env: Env = process.env): {
  provider: ProviderName | null;
  adapter: PaymentAdapter | null;
} {
  const provider = resolveProvider(env);
  if (provider === null) return { provider: null, adapter: null };
  return { provider, adapter: getAdapter(provider, env) };
}

/** Env var names per provider with presence flags — for the owner view. */
export function variablePresence(env: Env = process.env): {
  provider: ProviderName;
  label: string;
  selected: boolean;
  configured: boolean;
  vars: { name: string; present: boolean; required: boolean }[];
}[] {
  const selected = resolveProvider(env);
  return PROVIDERS.map((provider) => {
    const adapter = getAdapter(provider, env);
    const vars = [
      ...adapter.requiredVars.map((name) => ({ name, required: true, present: value(env, name) !== "" })),
      ...adapter.optionalVars.map((name) => ({
        name,
        required: false,
        present: value(env, name) !== "",
      })),
    ];
    return {
      provider,
      label: PROVIDER_LABEL[provider],
      selected: selected === provider,
      configured: adapter.isConfigured(),
      vars,
    };
  });
}

export type { CheckoutRequest, CheckoutResult, PaymentAdapter, ProviderName, VerifiedEvent } from "./types";
