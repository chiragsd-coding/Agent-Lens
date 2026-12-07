import { missingFrom, minorToDecimal, returnBase, value } from "./env";
import type {
  CheckoutRequest,
  CheckoutResult,
  Env,
  PaymentAdapter,
  VerifiedEvent,
  WebhookVerdict,
} from "./types";

/**
 * PayPal adapter — Orders v2 with the hosted approval page.
 *
 * Reads: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_WEBHOOK_ID,
 *        PAYPAL_ENV ("sandbox" | "live") — all required;
 *        PAYMENT_RETURN_URL (optional).
 * Webhook signatures are verified by asking PayPal's own verification endpoint,
 * which is what the webhook id is for. No card data reaches this server.
 */
export const requiredVars = [
  "PAYPAL_CLIENT_ID",
  "PAYPAL_CLIENT_SECRET",
  "PAYPAL_WEBHOOK_ID",
  "PAYPAL_ENV",
] as const;
export const optionalVars = ["PAYMENT_RETURN_URL"] as const;

const API = {
  sandbox: "https://api-m.sandbox.paypal.com",
  live: "https://api-m.paypal.com",
} as const;

function apiBase(env: Env): string {
  const mode = value(env, "PAYPAL_ENV").toLowerCase();
  return mode === "live" ? API.live : API.sandbox;
}

async function accessToken(env: Env): Promise<string> {
  const basic = Buffer.from(
    `${value(env, "PAYPAL_CLIENT_ID")}:${value(env, "PAYPAL_CLIENT_SECRET")}`,
    "utf8",
  ).toString("base64");
  const res = await fetch(`${apiBase(env)}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      authorization: `Basic ${basic}`,
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
    },
    body: "grant_type=client_credentials",
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`paypal: token request rejected (HTTP ${res.status})`);
  const data = JSON.parse(text) as { access_token?: string };
  if (!data.access_token) throw new Error("paypal: token response carried no access token");
  return data.access_token;
}

export function createPaypalAdapter(env: Env = process.env): PaymentAdapter {
  const verifyWebhook = async (headers: Headers, rawBody: string): Promise<WebhookVerdict> => {
    const webhookId = value(env, "PAYPAL_WEBHOOK_ID");
    if (!webhookId) return { verified: false, reason: "webhook id not set" };

    const required = [
      "paypal-transmission-id",
      "paypal-transmission-time",
      "paypal-cert-url",
      "paypal-auth-algo",
      "paypal-transmission-sig",
    ] as const;
    for (const name of required) {
      if ((headers.get(name) ?? "") === "") {
        return { verified: false, reason: `missing ${name} header` };
      }
    }

    let webhookEvent: unknown;
    try {
      webhookEvent = JSON.parse(rawBody);
    } catch {
      return { verified: false, reason: "body is not JSON" };
    }

    try {
      const token = await accessToken(env);
      const res = await fetch(`${apiBase(env)}/v1/notifications/verify-webhook-signature`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({
          transmission_id: headers.get("paypal-transmission-id"),
          transmission_time: headers.get("paypal-transmission-time"),
          cert_url: headers.get("paypal-cert-url"),
          auth_algo: headers.get("paypal-auth-algo"),
          transmission_sig: headers.get("paypal-transmission-sig"),
          webhook_id: webhookId,
          webhook_event: webhookEvent,
        }),
      });
      const text = await res.text();
      if (!res.ok) return { verified: false, reason: `verification endpoint HTTP ${res.status}` };
      const data = JSON.parse(text) as { verification_status?: string };
      return data.verification_status === "SUCCESS"
        ? { verified: true }
        : { verified: false, reason: "verification_status was not SUCCESS" };
    } catch {
      return { verified: false, reason: "could not reach the verification endpoint" };
    }
  };

  const parseEvent = (_headers: Headers, rawBody: string): VerifiedEvent => {
    let payload: any = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      payload = {};
    }
    const resource = payload?.resource ?? {};
    const amount = resource?.amount ?? resource?.purchase_units?.[0]?.amount ?? {};
    const minor =
      typeof amount?.value === "string" ? Math.round(Number(amount.value) * 100) : null;
    return {
      provider: "paypal",
      receivedAt: new Date().toISOString(),
      eventId: typeof payload?.id === "string" ? payload.id : null,
      type: typeof payload?.event_type === "string" ? payload.event_type : "unknown",
      gatewayCreatedAt: typeof payload?.create_time === "string" ? payload.create_time : null,
      amountMinor: Number.isFinite(minor) ? minor : null,
      currency: typeof amount?.currency_code === "string" ? amount.currency_code.toUpperCase() : null,
      livemode: value(env, "PAYPAL_ENV").toLowerCase() === "live",
    };
  };

  return {
    name: "paypal",
    requiredVars,
    optionalVars,
    isConfigured: () => missingFrom(env, requiredVars).length === 0,
    missingVars: () => missingFrom(env, requiredVars),
    verifyWebhook,
    parseEvent,

    async createCheckout(request: CheckoutRequest): Promise<CheckoutResult> {
      const token = await accessToken(env);
      const base = returnBase(env);
      const res = await fetch(`${apiBase(env)}/v2/checkout/orders`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
          "paypal-request-id": request.reference,
        },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [
            {
              reference_id: request.reference,
              custom_id: request.reference,
              description: request.description,
              amount: {
                currency_code: request.currency.toUpperCase(),
                value: minorToDecimal(request.amountMinor),
              },
            },
          ],
          application_context: {
            brand_name: "AgentLens",
            user_action: "PAY_NOW",
            return_url: `${base}/pricing?checkout=success`,
            cancel_url: `${base}/pricing?checkout=cancelled`,
          },
        }),
      });
      const text = await res.text();
      if (!res.ok) throw new Error(`paypal: order rejected (HTTP ${res.status}) ${text.slice(0, 300)}`);
      const data = JSON.parse(text) as { id?: string; links?: { rel?: string; href?: string }[] };
      const approve = (data.links ?? []).find((link) => link.rel === "approve")?.href;
      if (!approve) throw new Error("paypal: order carried no approve link");
      return { url: approve, providerReference: data.id ?? request.reference };
    },
  };
}
