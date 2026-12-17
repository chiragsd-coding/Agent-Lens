/**
 * Pilot ingestion format.
 *
 * This module is pure (no node built-ins) so both the ingest endpoint and the
 * private runs view can use it: the endpoint validates an incoming run against
 * it, and the viewer adapts a stored run into the explorer's `Run` shape so the
 * existing timeline, cost and anomaly panels render it unchanged.
 *
 * It is deliberately one flat, boring JSON document. No vendor-specific SDK
 * shape, no nested provider payloads.
 */
import type { Run, Step, StepKind } from "~/data/runs";

/** Hard ceiling on a submitted body. Above this the endpoint answers 413. */
export const MAX_BODY_BYTES = 1024 * 1024;
/** Hard ceiling on steps per run, so one submission cannot fill the disk. */
export const MAX_STEPS = 2000;
export const MAX_STRING = 20000;

export type IngestStepType = "prompt" | "completion" | "tool" | "decision";

export interface IngestStep {
  index?: number;
  type: IngestStepType;
  ts: string;
  title: string;
  body?: string;
  detail?: Record<string, unknown>;
}

export interface IngestCost {
  tokensIn: number;
  tokensOut: number;
  usd: number;
}

export interface IngestRun {
  id?: string;
  agent: string;
  sector?: string;
  startedAt: string;
  durationMs: number;
  principal?: string;
  trigger?: string;
  cost: IngestCost;
  steps: IngestStep[];
}

/** What actually sits on disk: the submitted run plus the server's own fields. */
export interface StoredRun extends IngestRun {
  id: string;
  receivedAt: string;
}

export interface FieldError {
  field: string;
  message: string;
}

export type ValidationResult =
  | { ok: true; value: IngestRun }
  | { ok: false; errors: FieldError[] };

const STEP_TYPES: readonly IngestStepType[] = ["prompt", "completion", "tool", "decision"];

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** ISO 8601 with a date, a time and a zone — Date.parse alone is too lenient. */
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

const isIso = (v: unknown): v is string =>
  typeof v === "string" && ISO.test(v) && !Number.isNaN(Date.parse(v));

const isNum = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;

/**
 * Validates a decoded JSON body. Every failure is reported with the path to the
 * offending field, because a buyer's first integration attempt should fail
 * loudly and precisely rather than silently producing a half-empty trace.
 */
export function validateRun(input: unknown): ValidationResult {
  const errors: FieldError[] = [];
  const fail = (field: string, message: string) => {
    errors.push({ field, message });
  };

  if (!isRecord(input)) {
    return { ok: false, errors: [{ field: "(body)", message: "Expected a JSON object." }] };
  }

  if (typeof input.agent !== "string" || input.agent.trim() === "") {
    fail("agent", "Required. Non-empty string naming the agent, e.g. \"claims-triage\".");
  } else if (input.agent.length > 200) {
    fail("agent", "At most 200 characters.");
  }

  if (input.sector !== undefined && (typeof input.sector !== "string" || input.sector.length > 120)) {
    fail("sector", "Optional. String, at most 120 characters.");
  }

  if (input.principal !== undefined && (typeof input.principal !== "string" || input.principal.length > 200)) {
    fail("principal", "Optional. String, at most 200 characters.");
  }

  if (input.trigger !== undefined && (typeof input.trigger !== "string" || input.trigger.length > 200)) {
    fail("trigger", "Optional. String, at most 200 characters.");
  }

  if (input.id !== undefined && (typeof input.id !== "string" || !/^[A-Za-z0-9._-]{1,120}$/.test(input.id))) {
    fail("id", "Optional. Up to 120 characters from A-Z a-z 0-9 . _ - (used as the file name).");
  }

  if (!isIso(input.startedAt)) {
    fail("startedAt", "Required. ISO 8601 timestamp with a zone, e.g. \"2026-02-04T09:15:00Z\".");
  }

  if (!isNum(input.durationMs)) {
    fail("durationMs", "Required. Whole number of milliseconds, 0 or more.");
  }

  const cost = input.cost;
  if (!isRecord(cost)) {
    fail("cost", "Required. Object with tokensIn, tokensOut and usd.");
  } else {
    if (!isNum(cost.tokensIn)) fail("cost.tokensIn", "Required. Number, 0 or more.");
    if (!isNum(cost.tokensOut)) fail("cost.tokensOut", "Required. Number, 0 or more.");
    if (!isNum(cost.usd)) fail("cost.usd", "Required. Number, 0 or more. The cost you measured for this run.");
  }

  const steps = input.steps;
  if (!Array.isArray(steps) || steps.length === 0) {
    fail("steps", "Required. A non-empty array of steps, in the order the agent took them.");
  } else if (steps.length > MAX_STEPS) {
    fail("steps", `At most ${String(MAX_STEPS)} steps per run.`);
  } else {
    steps.forEach((raw, i) => {
      const at = `steps[${String(i)}]`;
      if (!isRecord(raw)) {
        fail(at, "Expected an object.");
        return;
      }
      if (raw.index !== undefined && !isNum(raw.index)) {
        fail(`${at}.index`, "Optional. Number, 0 or more.");
      }
      if (typeof raw.type !== "string" || !STEP_TYPES.includes(raw.type as IngestStepType)) {
        fail(`${at}.type`, `Required. One of ${STEP_TYPES.join(", ")}.`);
      }
      if (!isIso(raw.ts)) {
        fail(`${at}.ts`, "Required. ISO 8601 timestamp with a zone.");
      }
      if (typeof raw.title !== "string" || raw.title.trim() === "") {
        fail(`${at}.title`, "Required. Short label for the step.");
      } else if (raw.title.length > 300) {
        fail(`${at}.title`, "At most 300 characters.");
      }
      if (raw.body !== undefined && typeof raw.body !== "string") {
        fail(`${at}.body`, "Optional. String — the prompt text, completion text or tool output.");
      } else if (typeof raw.body === "string" && raw.body.length > MAX_STRING) {
        fail(`${at}.body`, `At most ${String(MAX_STRING)} characters.`);
      }
      if (raw.detail !== undefined && !isRecord(raw.detail)) {
        fail(`${at}.detail`, "Optional. Object of extra facts for this step.");
      }
    });
  }

  if (errors.length > 0) return { ok: false, errors };

  const clean: IngestRun = {
    agent: (input.agent as string).trim(),
    startedAt: input.startedAt as string,
    durationMs: Math.round(input.durationMs as number),
    cost: {
      tokensIn: Math.round((cost as IngestCost).tokensIn),
      tokensOut: Math.round((cost as IngestCost).tokensOut),
      usd: (cost as IngestCost).usd,
    },
    steps: (steps as Record<string, unknown>[]).map((raw, i) => ({
      index: isNum(raw.index) ? Math.round(raw.index) : i + 1,
      type: raw.type as IngestStepType,
      ts: raw.ts as string,
      title: (raw.title as string).trim(),
      ...(typeof raw.body === "string" ? { body: raw.body } : {}),
      ...(isRecord(raw.detail) ? { detail: raw.detail } : {}),
    })),
  };
  if (typeof input.id === "string") clean.id = input.id;
  if (typeof input.sector === "string") clean.sector = input.sector;
  if (typeof input.principal === "string") clean.principal = input.principal;
  if (typeof input.trigger === "string") clean.trigger = input.trigger;

  return { ok: true, value: clean };
}

const KIND: Record<IngestStepType, StepKind> = {
  prompt: "prompt",
  completion: "model",
  tool: "tool",
  decision: "decision",
};

const asString = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);

const asArgs = (v: unknown): Record<string, string | number | boolean> => {
  if (!isRecord(v)) return {};
  const out: Record<string, string | number | boolean> = {};
  for (const [k, val] of Object.entries(v)) {
    if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") out[k] = val;
    else if (val !== undefined && val !== null) out[k] = JSON.stringify(val);
  }
  return out;
};

/**
 * Adapts a stored run into the explorer's `Run`. Nothing is invented: fields the
 * sender did not report are left empty and the panels say so. In particular no
 * anomaly checks are run over an ingested trace, so `flagsComputed` is false and
 * the anomaly panel says that rather than claiming the checks passed.
 */
export function toRun(stored: StoredRun): Run {
  const startMs = Date.parse(stored.startedAt);
  let previousOffset = 0;

  const steps: Step[] = stored.steps.map((s, i) => {
    const tsMs = Date.parse(s.ts);
    const offsetMs = Math.max(previousOffset, Number.isNaN(tsMs) ? previousOffset : tsMs - startMs);
    previousOffset = offsetMs;

    const step: Step = {
      id: `s${String(i + 1)}`,
      kind: KIND[s.type] ?? "prompt",
      title: s.title,
      offsetMs,
      latencyMs: 0,
    };

    const detail = s.detail ?? {};

    if (step.kind === "prompt") {
      step.text = s.body;
    } else if (step.kind === "model") {
      step.completion = s.body;
      step.prompt = asString(detail.prompt);
      if (isNum(detail.tokensIn)) step.tokensIn = detail.tokensIn;
      if (isNum(detail.tokensOut)) step.tokensOut = detail.tokensOut;
    } else if (step.kind === "tool") {
      step.tool = {
        name: asString(detail.name) ?? s.title,
        target: asString(detail.target) ?? "",
        args: asArgs(detail.args),
        result: s.body ?? asString(detail.result) ?? "",
        ...(typeof detail.allowlisted === "boolean" ? { allowlisted: detail.allowlisted } : {}),
      };
    } else {
      const options = Array.isArray(detail.options)
        ? detail.options.filter((o): o is string => typeof o === "string")
        : [];
      step.decision = {
        options: options.length > 0 ? options : [asString(detail.chosen) ?? s.title],
        chosen: asString(detail.chosen) ?? s.title,
        rationale: asString(detail.rationale) ?? s.body ?? "",
      };
    }

    return step;
  });

  // Latency per step is the gap to the next step; the last step runs to the
  // submitted duration. Derived, never invented beyond what was submitted.
  steps.forEach((s, i) => {
    const next = steps[i + 1];
    s.latencyMs = Math.max(0, (next ? next.offsetMs : stored.durationMs) - s.offsetMs);
  });

  return {
    id: stored.id,
    name: stored.agent,
    agent: stored.agent,
    sector: stored.sector ?? "not given",
    environment: "ingested",
    principal: stored.principal ?? "not given",
    startedAt: stored.startedAt,
    status: "completed",
    triggers: stored.trigger ?? "not given",
    baselineCostUsd: 0,
    steps,
    flags: [],
    flagsComputed: false,
    costUsd: stored.cost.usd,
    tokensIn: stored.cost.tokensIn,
    tokensOut: stored.cost.tokensOut,
    durationMs: stored.durationMs,
  };
}

/** Rough shape check for a file read back off disk. */
export function isStoredRun(v: unknown): v is StoredRun {
  return (
    isRecord(v) &&
    typeof v.id === "string" &&
    typeof v.receivedAt === "string" &&
    Array.isArray(v.steps) &&
    isRecord(v.cost)
  );
}
