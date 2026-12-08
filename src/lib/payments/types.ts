/**
 * Shared payment-gateway interface.
 *
 * One module per gateway implements this; the gateway is selected at request
 * time by the PAYMENT_PROVIDER environment variable. Nothing in this directory
 * may be imported by client-side code — the adapters read secrets from the
 * server environment and are only used inside server route handlers.
 */

export type ProviderName = "stripe" | "paypal" | "razorpay" | "square";

/** Environment bag an adapter reads from. Defaults to process.env in the app. */
export type Env = Record<string, string | undefined>;

export interface CheckoutRequest {
  /** Amount in minor units (cents/paise), as integers — never a float. */
  amountMinor: number;
  /** ISO 4217 currency code, explicit, e.g. "USD". */
  currency: string;
  /** Human-readable line item, naming the pilot tier. */
  description: string;
  /** Our own idempotency/reference string, echoed back by the gateway. */
  reference: string;
}

export interface CheckoutResult {
  /** Hosted checkout URL to redirect the buyer to. */
  url: string;
  /** The gateway's own identifier for the session/order/link. */
  providerReference: string;
}

export interface WebhookVerdict {
  verified: boolean;
  reason?: string;
}

/** The small, non-sensitive subset of a webhook event we are willing to store. */
export interface VerifiedEvent {
  provider: ProviderName;
  receivedAt: string;
  eventId: string | null;
  type: string;
  /** Gateway-side creation time, ISO string, when the payload carries one. */
  gatewayCreatedAt: string | null;
  amountMinor: number | null;
  currency: string | null;
  livemode: boolean | null;
}

export interface PaymentAdapter {
  readonly name: ProviderName;
  /** The env var names this gateway needs, in the order they are checked. */
  readonly requiredVars: readonly string[];
  /** Optional env var names this gateway reads if present. */
  readonly optionalVars: readonly string[];
  isConfigured(): boolean;
  missingVars(): string[];
  createCheckout(request: CheckoutRequest): Promise<CheckoutResult>;
  verifyWebhook(headers: Headers, rawBody: string): Promise<WebhookVerdict>;
  parseEvent(headers: Headers, rawBody: string): VerifiedEvent;
}
