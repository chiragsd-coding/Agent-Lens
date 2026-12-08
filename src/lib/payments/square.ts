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
 * Square adapter — hosted Online Checkout payment links.
 *
 * Reads: SQUARE_ACCESS_TOKEN, SQUARE_LOCATION_ID,
 *        SQUARE_WEBHOOK_SIGNATURE_KEY, SQUARE_ENV ("sandbox" | "production") — required;
 *        SQUARE_WEBHOOK_URL and PAYMENT_RETURN_URL (optional).
 * The buyer pays on Square's hosted page; no card data reaches this server.
 * Square signs webhooks with base64(HMAC-SHA256(signatureKey, notificationUrl + body)),
 * so the exact notification URL must be known — it is derived from the request
 * origin unless SQUARE_WEBHOOK_URL is set.
 */
export const requiredVars = [
  "SQUARE_ACCESS_TOKEN",
  "SQUARE_LOCATION_ID",
  "SQUARE_WEBHOOK_SIGNATURE_KEY",
  "SQUARE_ENV",
] as const;
export const optionalVars = ["SQUARE_WEBHOOK_URL", "PAYMENT_RETURN_URL"] as const;

const API = {
  sandbox: "https://connect.squareupsandbox.com",
  production: "https://connect.squareup.com",
} as const;

const SQUARE_VERSION = "2024-10-17";

function apiBase(env: Env): string {
  const mode = value(env, "SQUARE_ENV").toLowerCase();
  return mode === "production" || mode === "live" ? API.production : API.sandbox;
}

function notificationUrl(env: Env): string {
  const explicit = value(env, "SQUARE_WEBHOOK_URL");
  if (explicit !== "") return explicit;
  return `${returnBase(env)}/api/webhooks/square`;
}

export function createSquareAdapter(env: Env = process.env): PaymentAdapter {
  const verifyWebhook = async (headers: Headers, rawBody: string): Promise<WebhookVerdict> => {
    const key = value(env, "SQUARE_WEBHOOK_SIGNATURE_KEY");
    if (!key) return { verified: false, reason: "signature key not set" };
    const signature = headers.get("x-square-hmacsha256-signature") ?? "";
    if (signature === "") {
      return { verified: false, reason: "missing x-square-hmacsha256-signature header" };
    }
    const expected = createHmac("sha256", key)
      .update(notificationUrl(env) + rawBody, "utf8")
      .digest("base64");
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
    const payment = payload?.data?.object?.payment ?? {};
    const amount = payment?.amount_money ?? payment?.total_money ?? {};
    return {
      provider: "square",
      receivedAt: new Date().toISOString(),
      eventId: typeof payload?.event_id === "string" ? payload.event_id : null,
      type: typeof payload?.type === "string" ? payload.type : "unknown",
      gatewayCreatedAt: typeof payload?.created_at === "string" ? payload.created_at : null,
      amountMinor: typeof amount?.amount === "number" ? amount.amount : null,
      currency: typeof amount?.currency === "string" ? amount.currency.toUpperCase() : null,
      livemode: value(env, "SQUARE_ENV").toLowerCase() === "production",
    };
  };

  return {
    name: "square",
    requiredVars,
    optionalVars,
    isConfigured: () => missingFrom(env, requiredVars).length === 0,
    missingVars: () => missingFrom(env, requiredVars),
    verifyWebhook,
    parseEvent,

    async createCheckout(request: CheckoutRequest): Promise<CheckoutResult> {
      const base = returnBase(env);
      const res = await fetch(`${apiBase(env)}/v2/online-checkout/payment-links`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${value(env, "SQUARE_ACCESS_TOKEN")}`,
          "content-type": "application/json",
          "square-version": SQUARE_VERSION,
        },
        body: JSON.stringify({
          idempotency_key: request.reference,
          description: request.description,
          order: {
            location_id: value(env, "SQUARE_LOCATION_ID"),
            reference_id: request.reference,
            line_items: [
              {
                name: request.description.slice(0, 500),
                quantity: "1",
                base_price_money: {
                  amount: request.amountMinor,
                  currency: request.currency.toUpperCase(),
                },
              },
            ],
          },
          checkout_options: {
            redirect_url: `${base}/pricing?checkout=success`,
          },
        }),
      });
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`square: payment link rejected (HTTP ${res.status}) ${text.slice(0, 300)}`);
      }
      const data = JSON.parse(text) as {
        payment_link?: { url?: string; id?: string; order_id?: string };
      };
      const url = data.payment_link?.url;
      if (!url) throw new Error("square: payment link carried no URL");
      return {
        url,
        providerReference: data.payment_link?.id ?? data.payment_link?.order_id ?? request.reference,
      };
    },
  };
}
