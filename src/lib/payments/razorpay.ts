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
 * Razorpay adapter — hosted Payment Links.
 *
 * Reads: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET (required);
 *        PAYMENT_RETURN_URL (optional).
 * The buyer pays on Razorpay's hosted page; no card data reaches this server.
 * Webhooks are signed with HMAC-SHA256 over the raw body, keyed by the webhook
 * secret, sent in the `x-razorpay-signature` header.
 */
export const requiredVars = [
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
] as const;
export const optionalVars = ["PAYMENT_RETURN_URL"] as const;

const API = "https://api.razorpay.com";

export function createRazorpayAdapter(env: Env = process.env): PaymentAdapter {
  const verifyWebhook = async (headers: Headers, rawBody: string): Promise<WebhookVerdict> => {
    const secret = value(env, "RAZORPAY_WEBHOOK_SECRET");
    if (!secret) return { verified: false, reason: "webhook secret not set" };
    const signature = headers.get("x-razorpay-signature") ?? "";
    if (signature === "") return { verified: false, reason: "missing x-razorpay-signature header" };
    const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
    return safeEqual(signature, expected)
      ? { verified: true }
      : { verified: false, reason: "signature mismatch" };
  };

  const parseEvent = (_headers: Headers, rawBody: string): VerifiedEvent => {
    let payload: any = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      payload = {};
    }
    const payment = payload?.payload?.payment?.entity ?? {};
    const link = payload?.payload?.payment_link?.entity ?? {};
    const minor =
      typeof payment.amount === "number"
        ? payment.amount
        : typeof link.amount === "number"
          ? link.amount
          : null;
    const createdSeconds = typeof payload?.created_at === "number" ? payload.created_at : null;
    return {
      provider: "razorpay",
      receivedAt: new Date().toISOString(),
      eventId: typeof payload?.event_id === "string" ? payload.event_id : null,
      type: typeof payload?.event === "string" ? payload.event : "unknown",
      gatewayCreatedAt:
        createdSeconds === null ? null : new Date(createdSeconds * 1000).toISOString(),
      amountMinor: minor,
      currency:
        typeof payment.currency === "string"
          ? payment.currency.toUpperCase()
          : typeof link.currency === "string"
            ? link.currency.toUpperCase()
            : null,
      livemode: null,
    };
  };

  return {
    name: "razorpay",
    requiredVars,
    optionalVars,
    isConfigured: () => missingFrom(env, requiredVars).length === 0,
    missingVars: () => missingFrom(env, requiredVars),
    verifyWebhook,
    parseEvent,

    async createCheckout(request: CheckoutRequest): Promise<CheckoutResult> {
      const basic = Buffer.from(
        `${value(env, "RAZORPAY_KEY_ID")}:${value(env, "RAZORPAY_KEY_SECRET")}`,
        "utf8",
      ).toString("base64");
      const base = returnBase(env);
      const res = await fetch(`${API}/v1/payment_links`, {
        method: "POST",
        headers: { authorization: `Basic ${basic}`, "content-type": "application/json" },
        body: JSON.stringify({
          amount: request.amountMinor,
          currency: request.currency.toUpperCase(),
          description: request.description,
          reference_id: request.reference,
          callback_url: `${base}/pricing?checkout=success`,
          callback_method: "get",
          notes: { reference: request.reference },
        }),
      });
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`razorpay: payment link rejected (HTTP ${res.status}) ${text.slice(0, 300)}`);
      }
      const data = JSON.parse(text) as { id?: string; short_url?: string };
      if (!data.short_url) throw new Error("razorpay: payment link carried no URL");
      return { url: data.short_url, providerReference: data.id ?? request.reference };
    },
  };
}
