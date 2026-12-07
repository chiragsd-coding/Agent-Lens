import { createHmac } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, test } from "bun:test";
import { paymentStatus, resolveProvider, variablePresence } from "./index";
import { createStripeAdapter, requiredVars as stripeVars } from "./stripe";
import { createPaypalAdapter, requiredVars as paypalVars } from "./paypal";
import { createRazorpayAdapter, requiredVars as razorpayVars } from "./razorpay";
import { createSquareAdapter, requiredVars as squareVars } from "./square";

const FULL: Record<string, string> = {
  STRIPE_SECRET_KEY: "test-value",
  STRIPE_WEBHOOK_SECRET: "test-value",
  PAYPAL_CLIENT_ID: "test-value",
  PAYPAL_CLIENT_SECRET: "test-value",
  PAYPAL_WEBHOOK_ID: "test-value",
  PAYPAL_ENV: "sandbox",
  RAZORPAY_KEY_ID: "test-value",
  RAZORPAY_KEY_SECRET: "test-value",
  RAZORPAY_WEBHOOK_SECRET: "test-value",
  SQUARE_ACCESS_TOKEN: "test-value",
  SQUARE_LOCATION_ID: "test-value",
  SQUARE_WEBHOOK_SIGNATURE_KEY: "test-value",
  SQUARE_ENV: "sandbox",
  SQUARE_WEBHOOK_URL: "https://example.invalid/api/webhooks/square",
};

describe("provider selection", () => {
  test("unset PAYMENT_PROVIDER selects nothing", () => {
    expect(resolveProvider({})).toBeNull();
  });

  test("PAYMENT_PROVIDER=none selects nothing", () => {
    expect(resolveProvider({ PAYMENT_PROVIDER: "none" })).toBeNull();
  });

  test("a known gateway is selected, case-insensitively", () => {
    expect(resolveProvider({ PAYMENT_PROVIDER: "STRIPE" })).toBe("stripe");
    expect(resolveProvider({ PAYMENT_PROVIDER: "paypal" })).toBe("paypal");
    expect(resolveProvider({ PAYMENT_PROVIDER: "razorpay" })).toBe("razorpay");
    expect(resolveProvider({ PAYMENT_PROVIDER: "square" })).toBe("square");
  });

  test("an unknown gateway selects nothing rather than guessing", () => {
    expect(resolveProvider({ PAYMENT_PROVIDER: "braintree" })).toBeNull();
  });
});

describe("missingVars against a stub env", () => {
  test("stripe reports both variables when the env is empty", () => {
    expect(createStripeAdapter({}).missingVars()).toEqual([...stripeVars]);
    expect(createStripeAdapter({}).isConfigured()).toBe(false);
  });

  test("stripe reports only the one that is absent", () => {
    expect(createStripeAdapter({ STRIPE_SECRET_KEY: "x" }).missingVars()).toEqual([
      "STRIPE_WEBHOOK_SECRET",
    ]);
  });

  test("stripe is configured with both", () => {
    expect(createStripeAdapter(FULL).missingVars()).toEqual([]);
    expect(createStripeAdapter(FULL).isConfigured()).toBe(true);
  });

  test("paypal reports all four when the env is empty", () => {
    expect(createPaypalAdapter({}).missingVars()).toEqual([...paypalVars]);
  });

  test("paypal is configured with all four", () => {
    expect(createPaypalAdapter(FULL).isConfigured()).toBe(true);
  });

  test("razorpay reports all three when the env is empty", () => {
    expect(createRazorpayAdapter({}).missingVars()).toEqual([...razorpayVars]);
  });

  test("razorpay is configured with all three", () => {
    expect(createRazorpayAdapter(FULL).isConfigured()).toBe(true);
  });

  test("square reports all four when the env is empty", () => {
    expect(createSquareAdapter({}).missingVars()).toEqual([...squareVars]);
  });

  test("square is configured with all four", () => {
    expect(createSquareAdapter(FULL).isConfigured()).toBe(true);
  });

  test("a whitespace-only value does not count as present", () => {
    expect(createStripeAdapter({ STRIPE_SECRET_KEY: "   " }).missingVars()).toEqual([
      "STRIPE_SECRET_KEY",
      "STRIPE_WEBHOOK_SECRET",
    ]);
  });

  test("one adapter never reports another gateway's variables", () => {
    expect(createStripeAdapter({}).missingVars()).not.toContain("RAZORPAY_KEY_ID");
    expect(createRazorpayAdapter({}).missingVars()).not.toContain("STRIPE_SECRET_KEY");
  });
});

describe("status is public-safe", () => {
  test("unconfigured gateway: names of missing vars, no values", () => {
    const status = paymentStatus({ PAYMENT_PROVIDER: "razorpay" });
    expect(status.provider).toBe("razorpay");
    expect(status.configured).toBe(false);
    expect(status.missing).toEqual([...razorpayVars]);
    expect(JSON.stringify(status)).not.toContain("test-value");
  });

  test("configured gateway: no missing vars", () => {
    const status = paymentStatus({ ...FULL, PAYMENT_PROVIDER: "stripe" });
    expect(status).toEqual({ provider: "stripe", configured: true, missing: [] });
  });

  test("owner view reports presence per variable name, never values", () => {
    const rows = variablePresence({ ...FULL, PAYMENT_PROVIDER: "stripe" });
    const stripe = rows.find((r) => r.provider === "stripe")!;
    expect(stripe.selected).toBe(true);
    expect(stripe.vars.filter((v) => v.required).every((v) => v.present)).toBe(true);
    expect(JSON.stringify(rows)).not.toContain("test-value");
  });
});

describe("webhook signature verification", () => {
  test("stripe: a bad signature is rejected", async () => {
    const adapter = createStripeAdapter(FULL);
    const headers = new Headers({
      "stripe-signature": `t=${Math.floor(Date.now() / 1000)},v1=deadbeef`,
    });
    expect((await adapter.verifyWebhook(headers, '{"id":"evt_1"}')).verified).toBe(false);
  });

  test("stripe: a missing signature is rejected", async () => {
    const adapter = createStripeAdapter(FULL);
    expect((await adapter.verifyWebhook(new Headers(), "{}")).verified).toBe(false);
  });

  test("stripe: a correctly signed body is accepted", async () => {
    const body = '{"id":"evt_1","type":"checkout.session.completed"}';
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", FULL.STRIPE_WEBHOOK_SECRET)
      .update(`${t}.${body}`)
      .digest("hex");
    const headers = new Headers({ "stripe-signature": `t=${t},v1=${sig}` });
    expect((await createStripeAdapter(FULL).verifyWebhook(headers, body)).verified).toBe(true);
  });

  test("stripe: a signature over a different body is rejected", async () => {
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", FULL.STRIPE_WEBHOOK_SECRET)
      .update(`${t}.{"id":"evt_1"}`)
      .digest("hex");
    const headers = new Headers({ "stripe-signature": `t=${t},v1=${sig}` });
    expect((await createStripeAdapter(FULL).verifyWebhook(headers, '{"id":"evt_2"}')).verified).toBe(
      false,
    );
  });

  test("razorpay: bad signature rejected, good signature accepted", async () => {
    const body = '{"event":"payment.captured"}';
    const good = createHmac("sha256", FULL.RAZORPAY_WEBHOOK_SECRET).update(body).digest("hex");
    const adapter = createRazorpayAdapter(FULL);
    expect(
      (await adapter.verifyWebhook(new Headers({ "x-razorpay-signature": "nope" }), body)).verified,
    ).toBe(false);
    expect(
      (await adapter.verifyWebhook(new Headers({ "x-razorpay-signature": good }), body)).verified,
    ).toBe(true);
  });

  test("square: bad signature rejected, good signature accepted", async () => {
    const body = '{"type":"payment.updated"}';
    const good = createHmac("sha256", FULL.SQUARE_WEBHOOK_SIGNATURE_KEY)
      .update(FULL.SQUARE_WEBHOOK_URL + body)
      .digest("base64");
    const adapter = createSquareAdapter(FULL);
    expect(
      (await adapter.verifyWebhook(new Headers({ "x-square-hmacsha256-signature": "nope" }), body))
        .verified,
    ).toBe(false);
    expect(
      (await adapter.verifyWebhook(new Headers({ "x-square-hmacsha256-signature": good }), body))
        .verified,
    ).toBe(true);
  });

  test("paypal: missing transmission headers are rejected without a network call", async () => {
    const adapter = createPaypalAdapter(FULL);
    const verdict = await adapter.verifyWebhook(new Headers(), "{}");
    expect(verdict.verified).toBe(false);
  });
});

describe("event log", () => {
  const dir = path.join(tmpdir(), `agentlens-payments-test-${process.pid}`);

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  test("a verified event is written as one JSON line and read back", async () => {
    process.env.PAYMENTS_DIR = dir;
    // Imported only here, after PAYMENTS_DIR is set: the module reads it once.
    const events = await import("./events");
    await events.appendEvent({
      provider: "stripe",
      receivedAt: new Date().toISOString(),
      eventId: "evt_test",
      type: "checkout.session.completed",
      gatewayCreatedAt: null,
      amountMinor: 50_000,
      currency: "USD",
      livemode: false,
    });
    const raw = await readFile(path.join(dir, "events.jsonl"), "utf8");
    expect(raw.trim().split("\n")).toHaveLength(1);
    expect(raw).not.toContain(FULL.STRIPE_WEBHOOK_SECRET);
    const back = await events.readEvents(20);
    expect(back.events).toHaveLength(1);
    expect(back.events[0].eventId).toBe("evt_test");
  });
});
