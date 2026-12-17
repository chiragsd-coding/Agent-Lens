import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import type { Flag, FlagType, Run, RunStatus, Severity, Step, StepKind } from "~/data/runs";
import {
  FLAG_LABEL,
  PRICING,
  RUNS,
  runCost,
  runDurationMs,
  runTokens,
  runToolCalls,
  stepCost,
} from "~/data/runs";
import {
  fmtBytes,
  fmtCost,
  fmtDuration,
  fmtStartedAt,
  fmtStepClock,
  fmtTokens,
  jsonish,
} from "~/lib/format";

// --- presentation maps -----------------------------------------------------

const SEVERITY_STYLE: Record<Severity, string> = {
  critical: "border-rose-500/50 bg-rose-500/10 text-rose-300",
  high: "border-orange-500/50 bg-orange-500/10 text-orange-300",
  medium: "border-amber-500/50 bg-amber-500/10 text-amber-300",
  low: "border-sky-500/50 bg-sky-500/10 text-sky-300",
};

const STATUS_STYLE: Record<RunStatus, string> = {
  completed: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  flagged: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  escalated: "border-violet-500/40 bg-violet-500/10 text-violet-300",
  failed: "border-slate-500/40 bg-slate-500/10 text-slate-300",
  running: "border-brand-500/40 bg-brand-500/10 text-brand-400",
};

const FLAG_SHORT: Record<FlagType, string> = {
  pii: "PII",
  external_call: "EXT",
  hallucination: "HALL",
  cost_spike: "COST",
};

const KIND_META: Record<StepKind, { label: string; ring: string; text: string; icon: ReactNode }> = {
  prompt: {
    label: "input",
    ring: "border-slate-500/50 bg-ink-800",
    text: "text-slate-300",
    icon: (
      <path d="M4 5h12v8H8l-4 3V5z" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
  model: {
    label: "model",
    ring: "border-brand-500/50 bg-ink-800",
    text: "text-brand-400",
    icon: (
      <>
        <circle cx="10" cy="10" r="3" />
        <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.5 4.5 6 6M14 14l1.5 1.5M15.5 4.5 14 6M6 14l-1.5 1.5" />
      </>
    ),
  },
  tool: {
    label: "tool",
    ring: "border-violet-500/50 bg-ink-800",
    text: "text-violet-300",
    icon: (
      <path d="M11.5 3.5a4 4 0 1 0 5 5L12 13l-3-3 4.5-4.5zM9 12l-5 5" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
  decision: {
    label: "decision",
    ring: "border-emerald-500/50 bg-ink-800",
    text: "text-emerald-300",
    icon: (
      <path d="M10 2v6M10 8 4 15M10 8l6 7" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
};

const COST_BANDS = [
  { id: "any", label: "Any cost" },
  { id: "lt05", label: "Under $0.50" },
  { id: "05to2", label: "$0.50 - $2.00" },
  { id: "gt2", label: "Over $2.00" },
] as const;
type CostBand = (typeof COST_BANDS)[number]["id"];

// --- small building blocks -------------------------------------------------

function Pill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${className}`}
    >
      {children}
    </span>
  );
}

function FlagPills({ flags, verbose = false }: { flags: Flag[]; verbose?: boolean }) {
  if (flags.length === 0)
    return verbose ? <span className="text-xs text-slate-500">No anomalies detected</span> : null;
  return (
    <>
      {flags.map((f) => (
        <Pill key={f.id} className={SEVERITY_STYLE[f.severity]}>
          <span title={FLAG_LABEL[f.type]}>{FLAG_SHORT[f.type]}</span>
        </Pill>
      ))}
    </>
  );
}

/** Collapsible block of long text (prompt, completion, tool result). */
function Clamp({
  children,
  collapsedClass = "max-h-[6.5rem]",
  label,
}: {
  children: ReactNode;
  collapsedClass?: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <div
        className={`mono whitespace-pre-wrap break-words text-slate-300 ${
          open ? "" : `${collapsedClass} overflow-hidden`
        }`}
      >
        {children}
      </div>
      {!open && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-ink-900 to-transparent" />
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
        }}
        className="mt-1 text-[11px] font-medium text-brand-400 hover:text-brand-500 hover:underline"
      >
        {open ? "Show less" : `Show full ${label}`}
      </button>
    </div>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <div className="mb-1 text-[10px] font-semibold tracking-widest text-slate-500 uppercase">
      {children}
    </div>
  );
}

// --- step rendering --------------------------------------------------------

function StepBody({ step }: { step: Step }) {
  if (step.kind === "prompt")
    return (
      <div>
        <FieldLabel>Agent input</FieldLabel>
        <Clamp label="input">{step.text}</Clamp>
      </div>
    );

  if (step.kind === "model")
    return (
      <div className="space-y-3">
        <div>
          <FieldLabel>Prompt sent ({fmtTokens(step.tokensIn ?? 0)} tokens in)</FieldLabel>
          <Clamp label="prompt">{step.prompt}</Clamp>
        </div>
        <div>
          <FieldLabel>Completion ({fmtTokens(step.tokensOut ?? 0)} tokens out)</FieldLabel>
          <Clamp label="completion">{step.completion}</Clamp>
        </div>
      </div>
    );

  if (step.kind === "tool" && step.tool) {
    const t = step.tool;
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mono text-slate-100">{t.name}</span>
          <span className="mono break-all text-slate-400">{t.target}</span>
          {t.allowlisted === undefined ? (
            <Pill className="border-ink-600 bg-ink-800/60 text-slate-400">allowlist not checked</Pill>
          ) : t.allowlisted ? (
            <Pill className="border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
              allowlisted
            </Pill>
          ) : (
            <Pill className="border-rose-500/50 bg-rose-500/10 text-rose-300">
              off-allowlist
            </Pill>
          )}
        </div>
        <div>
          <FieldLabel>Arguments</FieldLabel>
          <div className="mono break-words text-slate-300">{jsonish(t.args)}</div>
        </div>
        <div>
          <FieldLabel>
            Result
            {t.resultBytes !== undefined && ` - ${fmtBytes(t.resultBytes)}`}
            {t.resultTruncated && " - truncated for display"}
          </FieldLabel>
          <Clamp label="result" collapsedClass="max-h-[5rem]">
            {t.result}
          </Clamp>
        </div>
      </div>
    );
  }

  if (step.kind === "decision" && step.decision) {
    const d = step.decision;
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {d.options.map((o) => (
            <span
              key={o}
              className={`mono rounded border px-2 py-1 ${
                o === d.chosen
                  ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-200"
                  : "border-ink-600 text-slate-400"
              }`}
            >
              {o === d.chosen ? `selected: ${o}` : o}
            </span>
          ))}
        </div>
        <div>
          <FieldLabel>Rationale</FieldLabel>
          <div className="text-sm text-slate-300">{d.rationale}</div>
        </div>
      </div>
    );
  }

  return null;
}

function StepCard({
  run,
  step,
  index,
  isLast,
  flags,
  highlighted,
  onFlagClick,
}: {
  run: Run;
  step: Step;
  index: number;
  isLast: boolean;
  flags: Flag[];
  highlighted: boolean;
  onFlagClick: (id: string) => void;
}) {
  const meta = KIND_META[step.kind];
  const cost = stepCost(step);
  return (
    <li id={`step-${step.id}`} tabIndex={-1} className="relative scroll-mt-36 pl-11 outline-none">
      {!isLast && <span aria-hidden className="absolute top-8 left-[15px] h-full w-px bg-ink-700" />}
      <span
        aria-hidden
        className={`absolute top-1 left-0 flex h-8 w-8 items-center justify-center rounded-full border ${meta.ring}`}
      >
        <svg
          viewBox="0 0 20 20"
          className={`h-4 w-4 ${meta.text}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          {meta.icon}
        </svg>
      </span>
      <div
        className={`rounded-xl border bg-ink-900/60 p-4 transition ${
          highlighted ? "border-brand-500 ring-1 ring-brand-500/40" : "border-ink-700"
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="mono text-slate-500">#{index + 1}</span>
          <span className="text-[11px] font-semibold tracking-widest text-slate-400 uppercase">
            {meta.label}
          </span>
          <span className="text-sm font-semibold text-slate-100">{step.title}</span>
          <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="mono text-slate-400">{fmtStepClock(run.startedAt, step.offsetMs)}</span>
            <span className="mono text-slate-400">{fmtDuration(step.latencyMs)}</span>
            {cost > 0 && <span className="mono text-slate-300">{fmtCost(cost)}</span>}
            {flags.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  onFlagClick(f.id);
                }}
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${SEVERITY_STYLE[f.severity]}`}
                title={`Flagged: ${f.title}`}
              >
                {f.severity} - {FLAG_SHORT[f.type]}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 border-t border-ink-800 pt-3">
          <StepBody step={step} />
        </div>
      </div>
    </li>
  );
}

// --- run list --------------------------------------------------------------

function RunListRow({
  run,
  selected,
  onSelect,
}: {
  run: Run;
  selected: boolean;
  onSelect: () => void;
}) {
  const cost = runCost(run);
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? "true" : undefined}
        className={`w-full rounded-xl border p-3 text-left transition ${
          selected
            ? "border-brand-500/70 bg-brand-500/10"
            : "border-ink-700 bg-ink-900/60 hover:border-ink-500 hover:bg-ink-850"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-sm font-semibold text-slate-100">{run.name}</span>
          <Pill className={STATUS_STYLE[run.status]}>{run.status}</Pill>
        </div>
        <div className="mono mt-1.5 text-ink-400">
          {run.agent} - {run.sector} - {run.environment}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
          <span>{fmtDuration(runDurationMs(run))}</span>
          <span>{fmtCost(cost)}</span>
          <span>{runToolCalls(run)} tool calls</span>
          <span>{run.steps.length} steps</span>
        </div>
        {run.flags.length > 0 ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <FlagPills flags={run.flags} />
            <span className="text-[10px] tracking-wide text-slate-500 uppercase">
              {run.flags.length} flag{run.flags.length === 1 ? "" : "s"}
            </span>
          </div>
        ) : (
          <div className="mt-2 text-[10px] tracking-wide text-slate-500 uppercase">
            {run.flagsComputed === false ? "no anomaly checks run" : "no flags"}
          </div>
        )}
      </button>
    </li>
  );
}

// --- panels ----------------------------------------------------------------

function Metric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border border-ink-700 bg-ink-950/60 px-3 py-2">
      <div className="text-[10px] font-semibold tracking-widest text-slate-500 uppercase">{label}</div>
      <div className="mono mt-0.5 text-sm text-slate-100">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-slate-500">{hint}</div>}
    </div>
  );
}

function CostPanel({ run, onFlagClick }: { run: Run; onFlagClick: (id: string) => void }) {
  const total = runCost(run);
  const tokens = runTokens(run);
  const delta = run.baselineCostUsd > 0 ? (total / run.baselineCostUsd - 1) * 100 : 0;

  const byModel = useMemo(() => {
    const map = new Map<string, { cost: number; inTok: number; outTok: number; calls: number }>();
    for (const s of run.steps) {
      if (!s.model) continue;
      const cur = map.get(s.model) ?? { cost: 0, inTok: 0, outTok: 0, calls: 0 };
      cur.cost += stepCost(s);
      cur.inTok += s.tokensIn ?? 0;
      cur.outTok += s.tokensOut ?? 0;
      cur.calls += 1;
      map.set(s.model, cur);
    }
    return [...map.entries()].sort((a, b) => b[1].cost - a[1].cost);
  }, [run]);

  const maxStep = Math.max(...run.steps.map(stepCost), 0.000001);

  return (
    <section aria-labelledby="cost-heading" className="card">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="cost-heading" className="text-sm font-semibold tracking-wide text-slate-200 uppercase">
          Cost
        </h2>
        <span className="mono text-lg text-slate-100">{fmtCost(total)}</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Metric label="Tokens in" value={fmtTokens(tokens.in)} />
        <Metric label="Tokens out" value={fmtTokens(tokens.out)} />
        <Metric
          label="Run baseline"
          value={run.baselineCostUsd > 0 ? fmtCost(run.baselineCostUsd) : "—"}
          hint={run.baselineCostUsd > 0 ? "this agent, same job type" : "not reported for this run"}
        />
        <Metric
          label="vs baseline"
          value={run.baselineCostUsd > 0 ? `${delta >= 0 ? "+" : ""}${delta.toFixed(0)}%` : "—"}
          hint={
            run.baselineCostUsd > 0
              ? delta > 100
                ? "flagged as a cost spike"
                : "within normal range"
              : "no baseline to compare"
          }
        />
      </div>

      {byModel.length > 0 && (
      <div className="mt-4">
        <FieldLabel>By model</FieldLabel>
        {/* One row per model, stacked: the model id owns its own line so a long
            identifier never has to break mid-word, and the numbers get a full
            line to sit right-aligned on. The panel is only ~300px wide in the
            three-column layout, which is too narrow for four table columns. */}
        <ul className="divide-y divide-ink-800">
          {byModel.map(([model, v]) => (
            <li key={model} className="py-2 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className="mono min-w-0 break-words text-slate-300">{model}</span>
                <span className="mono shrink-0 text-slate-100 tabular-nums">{fmtCost(v.cost)}</span>
              </div>
              <div className="mono mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                <span>
                  {v.calls} call{v.calls === 1 ? "" : "s"}
                </span>
                <span className="tabular-nums">tokens in {fmtTokens(v.inTok)}</span>
                <span className="tabular-nums">tokens out {fmtTokens(v.outTok)}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
      )}

      {run.steps.some((s) => stepCost(s) > 0) && (
      <div className="mt-4">
        <FieldLabel>By step</FieldLabel>
        <ul className="space-y-1.5">
          {run.steps
            .map((s, i) => ({ s, n: i + 1 }))
            .filter(({ s }) => stepCost(s) > 0)
            .map(({ s, n }) => (
              <li key={s.id} className="grid grid-cols-[1fr_auto] items-center gap-2">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 text-slate-300">
                      {n}. {s.title}
                    </span>
                    <span className="mono shrink-0 text-slate-400">{fmtCost(stepCost(s))}</span>
                  </div>
                  <div className="mt-1 h-1 rounded bg-ink-800">
                    <div
                      className="h-1 rounded bg-brand-500"
                      style={{ width: `${String(Math.max(2, (stepCost(s) / maxStep) * 100))}%` }}
                    />
                  </div>
                </div>
              </li>
            ))}
        </ul>
      </div>
      )}

      {run.flagsComputed !== false ? (
      <div className="mt-4 rounded-lg border border-ink-700 bg-ink-950/60 p-3">
        <FieldLabel>Assumed unit prices</FieldLabel>
        <table className="w-full text-left">
          <thead>
            <tr className="text-[10px] tracking-widest text-slate-500 uppercase">
              <th scope="col" className="pb-1 font-semibold">
                Model id
              </th>
              <th scope="col" className="pb-1 text-right font-semibold">
                $/1M in
              </th>
              <th scope="col" className="pb-1 text-right font-semibold">
                $/1M out
              </th>
            </tr>
          </thead>
          <tbody className="mono divide-y divide-ink-800">
            {Object.entries(PRICING).map(([id, p]) => (
              <tr key={id} className={byModel.some(([m]) => m === id) ? "text-slate-100" : "text-slate-500"}>
                <td className="py-1 pr-2 break-words">{id}</td>
                <td className="py-1 text-right tabular-nums">{p.inPer1M.toFixed(2)}</td>
                <td className="py-1 text-right tabular-nums">{p.outPer1M.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          These prices are <strong className="text-slate-400">assumptions for this sample data</strong>, not
          vendor-verified rates, and the model identifiers are generic placeholders. Step cost is computed
          from tokens x assumed price, so the figures above are reproducible rather than typed in.
        </p>
      </div>
      ) : (
        <p className="mt-4 rounded-lg border border-ink-700 bg-ink-950/60 p-3 text-[11px] leading-relaxed text-slate-500">
          This run was ingested through the API, so the total above is the cost the sender reported.
          Per-model and per-step breakdowns, and the assumed unit prices, apply to the built-in sample
          data only — no unit prices are applied to an ingested run.
        </p>
      )}

      {run.flags.some((f) => f.type === "cost_spike") && (
        <button
          type="button"
          onClick={() => {
            onFlagClick(run.flags.find((f) => f.type === "cost_spike")?.id ?? "");
          }}
          className="mt-3 text-[11px] font-medium text-brand-400 hover:underline"
        >
          See the cost-spike anomaly -&gt;
        </button>
      )}
    </section>
  );
}

function AnomalyPanel({
  run,
  highlightedFlag,
  onStepClick,
}: {
  run: Run;
  highlightedFlag: string | null;
  onStepClick: (stepId: string) => void;
}) {
  return (
    <section aria-labelledby="anomalies-heading" className="card">
      <div className="flex items-baseline justify-between gap-2">
        <h2
          id="anomalies-heading"
          className="text-sm font-semibold tracking-wide text-slate-200 uppercase"
        >
          Anomalies
        </h2>
        <span className="mono text-sm text-slate-400">
          {run.flagsComputed === false ? "not checked" : `${String(run.flags.length)} detected`}
        </span>
      </div>

      {run.flagsComputed === false ? (
        <p className="mt-3 text-sm text-slate-400">
          No anomaly checks have been run over this ingested trace yet. What you see below is the trace
          exactly as the sender submitted it — nothing has been scanned for personal data, off-allowlist
          tool calls, contradictions or cost spikes.
        </p>
      ) : run.flags.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">
          Nothing flagged in this run. The checks still ran: prompt and completion content is scanned for
          personal data and secrets, every tool target is compared against the agent&apos;s declared egress
          allowlist, completions are cross-checked against tool results in the same trace, and per-run cost
          is compared with the agent&apos;s baseline.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {run.flags.map((f) => {
            const step = run.steps.find((s) => s.id === f.stepId);
            const stepIndex = run.steps.findIndex((s) => s.id === f.stepId);
            return (
              <li
                key={f.id}
                id={`flag-${f.id}`}
                tabIndex={-1}
                className={`scroll-mt-36 rounded-lg border p-3 outline-none transition ${
                  highlightedFlag === f.id
                    ? "border-brand-500/70 bg-brand-500/5"
                    : "border-ink-700 bg-ink-950/50"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Pill className={SEVERITY_STYLE[f.severity]}>{f.severity}</Pill>
                  <span className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                    {FLAG_LABEL[f.type]}
                  </span>
                  <span className="mono ml-auto text-slate-500">step {stepIndex + 1}</span>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-slate-100">{f.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300">{f.detail}</p>
                {step && (
                  <button
                    type="button"
                    onClick={() => {
                      onStepClick(step.id);
                    }}
                    className="mono mt-2 text-[11px] text-brand-400 hover:underline"
                  >
                    jump to &quot;{step.title}&quot; -&gt;
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ReplayPanel({ run }: { run: Run }) {
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setIdx(0);
    setPlaying(false);
  }, [run.id]);

  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => {
      setIdx((i) => {
        if (i >= run.steps.length - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 1600);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [playing, run.steps.length]);

  const step = run.steps[idx];
  const seen = run.steps.slice(0, idx + 1);
  const facts = seen.flatMap((s, i) => (s.emits ?? []).map((f) => ({ step: i + 1, fact: f })));
  const decisions = seen.filter((s) => s.kind === "decision");
  const toolsUsed = [...new Set(seen.filter((s) => s.kind === "tool").map((s) => s.tool?.name ?? ""))];
  const offAllowlist = seen.filter((s) => s.kind === "tool" && s.tool?.allowlisted === false);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-ink-700 bg-ink-900/60 p-3">
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            setPlaying(false);
            setIdx((i) => Math.max(0, i - 1));
          }}
          disabled={idx === 0}
          aria-label="Previous step"
        >
          &larr; Prev
        </button>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            if (idx >= run.steps.length - 1) setIdx(0);
            setPlaying((p) => !p);
          }}
          aria-pressed={playing}
        >
          {playing ? "Pause" : idx >= run.steps.length - 1 ? "Replay from start" : "Play"}
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            setPlaying(false);
            setIdx((i) => Math.min(run.steps.length - 1, i + 1));
          }}
          disabled={idx >= run.steps.length - 1}
          aria-label="Next step"
        >
          Next &rarr;
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            setPlaying(false);
            setIdx(0);
          }}
        >
          Reset
        </button>
        <span className="mono ml-auto text-slate-400">
          step {idx + 1} of {run.steps.length}
        </span>
      </div>

      <div className="mt-3">
        <label htmlFor="replay-scrub" className="label">
          Scrub through the run
        </label>
        <input
          id="replay-scrub"
          type="range"
          min={0}
          max={run.steps.length - 1}
          value={idx}
          onChange={(e) => {
            setPlaying(false);
            setIdx(Number(e.target.value));
          }}
          className="w-full accent-sky-400"
        />
        <div className="mono mt-1 flex justify-between text-[11px] text-slate-500">
          <span>{fmtStepClock(run.startedAt, run.steps[0]?.offsetMs ?? 0)}</span>
          <span>{fmtStepClock(run.startedAt, step.offsetMs)}</span>
        </div>
      </div>

      <ol className="mt-4 space-y-2">
        <StepCard
          run={run}
          step={step}
          index={idx}
          isLast
          flags={run.flags.filter((f) => f.stepId === step.id)}
          highlighted
          onFlagClick={() => undefined}
        />
      </ol>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="card">
          <h3 className="text-xs font-semibold tracking-widest text-slate-400 uppercase">
            Accumulated state
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Metric
              label="Spend so far"
              value={fmtCost(seen.reduce((n, s) => n + stepCost(s), 0))}
            />
            <Metric
              label="Tokens so far"
              value={`${fmtTokens(seen.reduce((n, s) => n + (s.tokensIn ?? 0), 0))} / ${fmtTokens(
                seen.reduce((n, s) => n + (s.tokensOut ?? 0), 0),
              )}`}
              hint="in / out"
            />
            <Metric label="Tools called" value={String(toolsUsed.length)} hint={toolsUsed.join(", ")} />
            <Metric
              label="Allowlist breaches"
              value={String(offAllowlist.length)}
              hint={offAllowlist.length > 0 ? "off-allowlist calls so far" : "none so far"}
            />
          </div>
          <div className="mt-3">
            <FieldLabel>Decisions taken</FieldLabel>
            {decisions.length === 0 ? (
              <p className="text-xs text-slate-500">No decision step reached yet.</p>
            ) : (
              <ul className="mono space-y-1 text-slate-300">
                {decisions.map((d) => (
                  <li key={d.id}>{d.decision?.chosen}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="card">
          <h3 className="text-xs font-semibold tracking-widest text-slate-400 uppercase">
            Context carried forward
          </h3>
          {facts.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">Nothing accumulated yet.</p>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {facts.map((f, i) => (
                <li key={`${String(i)}-${f.fact}`} className="flex gap-2 text-[13px]">
                  <span className="mono shrink-0 text-slate-500">#{f.step}</span>
                  <span className="text-slate-300">{f.fact}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

// --- main explorer ---------------------------------------------------------

export function DemoExplorer({
  runs: providedRuns,
  emptyState,
}: {
  /** Defaults to the bundled sample runs; the private /runs view passes ingested ones. */
  runs?: Run[];
  emptyState?: ReactNode;
} = {}) {
  const source = providedRuns ?? RUNS;
  const [selectedId, setSelectedId] = useState(source[0]?.id ?? "");
  const [tab, setTab] = useState<"timeline" | "replay">("timeline");
  const [flagTypes, setFlagTypes] = useState<FlagType[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | RunStatus>("all");
  const [costBand, setCostBand] = useState<CostBand>("any");
  const [highlightedFlag, setHighlightedFlag] = useState<string | null>(null);
  const [highlightedStep, setHighlightedStep] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const filtered = useMemo(
    () =>
      source.filter((r) => {
        if (flagTypes.length > 0 && !r.flags.some((f) => flagTypes.includes(f.type))) return false;
        if (statusFilter !== "all" && r.status !== statusFilter) return false;
        const cost = runCost(r);
        if (costBand === "lt05" && cost >= 0.5) return false;
        if (costBand === "05to2" && (cost < 0.5 || cost > 2)) return false;
        if (costBand === "gt2" && cost <= 2) return false;
        return true;
      }),
    [source, flagTypes, statusFilter, costBand],
  );

  const run = useMemo(
    () => filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId],
  );

  const toggleFlagType = (t: FlagType) => {
    setFlagTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  };

  const jumpToStep = (stepId: string) => {
    setTab("timeline");
    setHighlightedStep(stepId);
    requestAnimationFrame(() => {
      const el = document.getElementById(`step-${stepId}`);
      el?.scrollIntoView({ block: "center" });
      el?.focus({ preventScroll: true });
    });
  };

  const focusFlag = (id: string) => {
    if (id === "") return;
    setHighlightedFlag(id);
    requestAnimationFrame(() => {
      const el = document.getElementById(`flag-${id}`);
      el?.scrollIntoView({ block: "center" });
      el?.focus({ preventScroll: true });
    });
  };

  const onTabKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const order = ["timeline", "replay"] as const;
    const i = order.indexOf(tab);
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % order.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + order.length) % order.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = order.length - 1;
    if (next === -1) return;
    e.preventDefault();
    const target = order[next];
    setTab(target);
    document.getElementById(`tab-${target}`)?.focus();
  };

  const selectRun = (id: string) => {
    setSelectedId(id);
    setHighlightedFlag(null);
    setHighlightedStep(null);
  };

  const onListKeyDown = (e: ReactKeyboardEvent<HTMLUListElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const i = filtered.findIndex((r) => r.id === run?.id);
    if (i === -1) return;
    const next = e.key === "ArrowDown" ? Math.min(filtered.length - 1, i + 1) : Math.max(0, i - 1);
    const target = filtered[next];
    if (!target) return;
    selectRun(target.id);
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>("button");
    buttons?.[next]?.focus();
  };

  const activeFlagTypes: FlagType[] = ["pii", "external_call", "hallucination", "cost_spike"];

  if (source.length === 0) {
    return <div className="card text-sm text-slate-400">{emptyState ?? "No runs to show."}</div>;
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_340px]">
      {/* Run list + filters */}
      <aside aria-label="Agent runs" className="lg:row-span-2">
        <div className="rounded-xl border border-ink-700 bg-ink-900/70 p-4">
          <h2 className="text-xs font-semibold tracking-widest text-slate-400 uppercase">
            Filters
          </h2>
          <fieldset className="mt-3">
            <legend className="label">Flag type</legend>
            <div className="flex flex-wrap gap-1.5">
              {activeFlagTypes.map((t) => {
                const on = flagTypes.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleFlagType(t)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      on
                        ? "border-brand-500 bg-brand-500/15 text-brand-400"
                        : "border-ink-600 text-slate-400 hover:border-ink-500 hover:text-slate-200"
                    }`}
                  >
                    {FLAG_LABEL[t]}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div>
              <label htmlFor="status-filter" className="label">
                Status
              </label>
              <select
                id="status-filter"
                className="field-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "all" | RunStatus)}
              >
                <option value="all">Any status</option>
                <option value="completed">Completed</option>
                <option value="flagged">Flagged</option>
                <option value="escalated">Escalated</option>
                <option value="failed">Failed</option>
                <option value="running">Running</option>
              </select>
            </div>
            <div>
              <label htmlFor="cost-filter" className="label">
                Run cost
              </label>
              <select
                id="cost-filter"
                className="field-select"
                value={costBand}
                onChange={(e) => setCostBand(e.target.value as CostBand)}
              >
                {COST_BANDS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="button"
            className="mt-3 text-[11px] font-medium text-brand-400 hover:underline"
            onClick={() => {
              setFlagTypes([]);
              setStatusFilter("all");
              setCostBand("any");
            }}
          >
            Clear filters
          </button>
        </div>

        <div className="mt-4 flex items-baseline justify-between px-1">
          <h2 className="text-xs font-semibold tracking-widest text-slate-400 uppercase">
            Recent runs
          </h2>
          <span className="mono text-slate-500">
            {filtered.length} of {source.length}
          </span>
        </div>
        <p className="mt-1 px-1 text-[11px] text-slate-500">
          Use the arrow keys to move between runs.
        </p>
        <ul
          ref={listRef}
          onKeyDown={onListKeyDown}
          className="mt-2 space-y-2 lg:max-h-[70vh] lg:overflow-y-auto lg:pr-1"
        >
          {filtered.map((r) => (
            <RunListRow
              key={r.id}
              run={r}
              selected={run?.id === r.id}
              onSelect={() => {
                selectRun(r.id);
              }}
            />
          ))}
          {filtered.length === 0 && (
            <li className="rounded-xl border border-ink-700 bg-ink-900/60 p-4 text-sm text-slate-400">
              No runs match these filters.
            </li>
          )}
        </ul>
      </aside>

      {/* Main trace column */}
      <section aria-label="Selected run" className="min-w-0">
        {run === null ? (
          <div className="card text-sm text-slate-400">Select a run to inspect its trace.</div>
        ) : (
          <>
            <div className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-slate-100">{run.name}</h2>
                  <div className="mono mt-1 text-slate-400">
                    {run.id} - agent: {run.agent} - {run.sector}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Pill className={STATUS_STYLE[run.status]}>{run.status}</Pill>
                  <FlagPills flags={run.flags} verbose />
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
                <Metric label="Started" value={fmtStartedAt(run.startedAt)} />
                <Metric label="Duration" value={fmtDuration(runDurationMs(run))} />
                <Metric label="Cost" value={fmtCost(runCost(run))} />
                <Metric label="Tool calls" value={String(runToolCalls(run))} />
              </dl>
              <div className="mono mt-3 text-slate-500">
                env: {run.environment} - principal: {run.principal} - trigger: {run.triggers}
              </div>
            </div>

            <div
              className="mt-4 flex gap-2"
              role="tablist"
              aria-label="Run view"
              onKeyDown={onTabKeyDown}
            >
              {(["timeline", "replay"] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  aria-controls="run-view-panel"
                  id={`tab-${t}`}
                  type="button"
                  tabIndex={tab === t ? 0 : -1}
                  onClick={() => {
                    setTab(t);
                  }}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium capitalize transition ${
                    tab === t
                      ? "bg-brand-500 text-ink-950"
                      : "border border-ink-600 bg-ink-900/60 text-slate-300 hover:bg-ink-800"
                  }`}
                >
                  {t === "timeline" ? "Trace timeline" : "Replay"}
                </button>
              ))}
              <span className="mono ml-auto self-center text-slate-500">
                {run.steps.length} steps - {fmtCost(runCost(run))}
              </span>
            </div>

            <div
              id="run-view-panel"
              role="tabpanel"
              aria-labelledby={`tab-${tab}`}
              tabIndex={0}
              className="mt-3 outline-none"
            >
              {tab === "timeline" ? (
                <ol className="space-y-3">
                  {run.steps.map((s, i) => (
                    <StepCard
                      key={s.id}
                      run={run}
                      step={s}
                      index={i}
                      isLast={i === run.steps.length - 1}
                      flags={run.flags.filter((f) => f.stepId === s.id)}
                      highlighted={highlightedStep === s.id}
                      onFlagClick={focusFlag}
                    />
                  ))}
                </ol>
              ) : (
                <ReplayPanel run={run} />
              )}
            </div>
          </>
        )}
      </section>

      {/* Right rail */}
      <aside aria-label="Cost and anomalies" className="space-y-5 lg:col-start-2 xl:col-start-3 xl:row-start-1">
        {run !== null && (
          <>
            <CostPanel run={run} onFlagClick={focusFlag} />
            <AnomalyPanel run={run} highlightedFlag={highlightedFlag} onStepClick={jumpToStep} />
          </>
        )}
      </aside>
    </div>
  );
}
