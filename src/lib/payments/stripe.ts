import { createHmac } from "node:crypto";
import { missingFrom, returnBase, safeEqual, value } from "./env";
import type {
  CheckoutRequest,
  CheckoutResult,
  Env,
  PaymentAdapter,
  VerifiedEvent,
  WebhookVerdict,
} from "./types";

/**
 * Stripe adapter — hosted Checkout Sessions only.
 *
 * Reads: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (required);
 *        PAYMENT_RETURN_URL (optional, where the buyer lands afterwards).
 * No card data reaches this server: the buyer is redirected to Stripe.
 */
export const requiredVars = ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"] as const;
export const optionalVars = ["PAYMENT_RETURN_URL"] as const;

const API = "https://api.stripe.com";
const TOLERANCE_SECONDS = 300;

function parseSignatureHeader(header: string): { timestamp: string; signatures: string[] } {
  let timestamp = "";
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [key, val] = part.split("=", 2);
    if (!key || !val) continue;
    if (key.trim() === "t") timestamp = val.trim();
    if (key.trim() === "v1") signatures.push(val.trim());
  }
  return { timestamp, signatures };
}

export function createStripeAdapter(env: Env = process.env): PaymentAdapter {
  const secretKey = () => value(env, "STRIPE_SECRET_KEY");
  const webhookSecret = () => value(env, "STRIPE_WEBHOOK_SECRET");

  const verifyWebhook = async (headers: Headers, rawBody: string): Promise<WebhookVerdict> => {
    const secret = webhookSecret();
    if (!secret) return { verified: false, reason: "webhook secret not set" };
    const header = headers.get("stripe-signature") ?? "";
    if (header === "") return { verified: false, reason: "missing stripe-signature header" };

    const { timestamp, signatures } = parseSignatureHeader(header);
    if (timestamp === "" || signatures.length === 0) {
      return { verified: false, reason: "malformed stripe-signature header" };
    }
    const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
    if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) {
      return { verified: false, reason: "signature timestamp outside tolerance" };
    }

    const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
    const matched = signatures.some((sig) => safeEqual(sig, expected));
    return matched ? { verified: true } : { verified: false, reason: "signature mismatch" };
  };

  const parseEvent = (_headers: Headers, rawBody: string): VerifiedEvent => {
    let payload: any = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      payload = {};
    }
    const object = payload?.data?.object ?? {};
    const amount = object.amount_total ?? object.amount ?? null;
    return {
      provider: "stripe",
      receivedAt: new Date().toISOString(),
      eventId: typeof payload?.id === "string" ? payload.id : null,
      type: typeof payload?.type === "string" ? payload.type : "unknown",
      gatewayCreatedAt:
        typeof payload?.created === "number" ? new Date(payload.created * 1000).toISOString() : null,
      amountMinor: typeof amount === "number" ? amount : null,
      currency: typeof object.currency === "string" ? object.currency.toUpperCase() : null,
      livemode: typeof payload?.livemode === "boolean" ? payload.livemode : null,
    };
  };

  return {
    name: "stripe",
    requiredVars,
    optionalVars,
    isConfigured: () => missingFrom(env, requiredVars).length === 0,
    missingVars: () => missingFrom(env, requiredVars),
    verifyWebhook,
    parseEvent,

    async createCheckout(request: CheckoutRequest): Promise<CheckoutResult> {
      const base = returnBase(env);
      const form = new URLSearchParams();
      form.set("mode", "payment");
      form.set("success_url", `${base}/pricing?checkout=success`);
      form.set("cancel_url", `${base}/pricing?checkout=cancelled`);
      form.set("client_reference_id", request.reference);
      form.set("line_items[0][quantity]", "1");
      form.set("line_items[0][price_data][currency]", request.currency.toLowerCase());
      form.set("line_items[0][price_data][unit_amount]", String(request.amountMinor));
      form.set("line_items[0][price_data][product_data][name]", request.description);

      const res = await fetch(`${API}/v1/checkout/sessions`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${secretKey()}`,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      });
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`stripe: checkout session rejected (HTTP ${res.status}) ${summarise(text)}`);
      }
      const data = JSON.parse(text) as { id?: string; url?: string };
      if (!data.url) throw new Error("stripe: checkout session returned no redirect URL");
      return { url: data.url, providerReference: data.id ?? request.reference };
    },
  };
}

function summarise(body: string): string {
  // Gateway error bodies carry no card data; keep the message short and never
  // echo an authorisation header or a key back into a log line.
  return body.slice(0, 300);
}
