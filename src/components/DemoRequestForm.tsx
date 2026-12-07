import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";

type Status = "idle" | "submitting" | "done" | "error";

interface Fields {
  name: string;
  workEmail: string;
  company: string;
  role: string;
  evaluating: string;
  website: string;
}

const EMPTY: Fields = { name: "", workEmail: "", company: "", role: "", evaluating: "", website: "" };

export function DemoRequestForm() {
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [receipt, setReceipt] = useState<string | null>(null);

  const set = (k: keyof Fields) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFields((f) => ({ ...f, [k]: e.target.value }));
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus("submitting");
    setMessage("");
    try {
      const res = await fetch("/api/demo-request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(fields),
      });
      const body = (await res.json()) as { ok?: boolean; id?: string; error?: string };
      if (!res.ok || body.ok !== true) {
        setStatus("error");
        setMessage(body.error ?? "That submission was not accepted.");
        return;
      }
      setReceipt(body.id ?? null);
      setStatus("done");
      setFields(EMPTY);
    } catch {
      setStatus("error");
      setMessage(
        "The request could not reach our server — check your connection and try again, or copy the details into an email to the person who introduced you to AgentLens.",
      );
    }
  };

  if (status === "done") {
    return (
      <div
        role="status"
        className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-6"
      >
        <h3 className="text-lg font-semibold text-emerald-300">Request recorded</h3>
        <p className="mt-2 text-sm text-slate-300">
          Your request was written to the team&apos;s lead log with a timestamp and the details you gave
          us. A person reads every submission — there is no automated email sequence, and we will not add
          you to a mailing list.
        </p>
        {receipt && <p className="mono mt-3 break-all text-slate-500">reference: {receipt}</p>}
        <button
          type="button"
          onClick={() => {
            setStatus("idle");
            setReceipt(null);
          }}
          className="btn-ghost mt-4"
        >
          Submit another request
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="dr-name">
            Name
          </label>
          <input
            id="dr-name"
            name="name"
            className="field"
            autoComplete="name"
            required
            value={fields.name}
            onChange={set("name")}
          />
        </div>
        <div>
          <label className="label" htmlFor="dr-email">
            Work email
          </label>
          <input
            id="dr-email"
            name="workEmail"
            type="email"
            className="field"
            autoComplete="email"
            required
            value={fields.workEmail}
            onChange={set("workEmail")}
          />
        </div>
        <div>
          <label className="label" htmlFor="dr-company">
            Company
          </label>
          <input
            id="dr-company"
            name="company"
            className="field"
            autoComplete="organization"
            required
            value={fields.company}
            onChange={set("company")}
          />
        </div>
        <div>
          <label className="label" htmlFor="dr-role">
            Role <span className="normal-case">(optional)</span>
          </label>
          <input
            id="dr-role"
            name="role"
            className="field"
            autoComplete="organization-title"
            value={fields.role}
            onChange={set("role")}
          />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="dr-evaluating">
          What are you evaluating?
        </label>
        <textarea
          id="dr-evaluating"
          name="evaluating"
          rows={4}
          className="field resize-y"
          placeholder="e.g. an internal claims agent going into production next quarter, and we need a per-run audit trail our second-line risk team accepts."
          required
          value={fields.evaluating}
          onChange={set("evaluating")}
        />
      </div>

      {/* Bot trap: hidden from people, never filled by a browser. */}
      <div className="hidden" aria-hidden>
        <label htmlFor="dr-website">Website</label>
        <input id="dr-website" name="website" tabIndex={-1} value={fields.website} onChange={set("website")} />
      </div>

      {status === "error" && (
        <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/5 p-3 text-sm text-rose-300">
          {message}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary" disabled={status === "submitting"}>
          {status === "submitting" ? "Sending..." : "Request a demo"}
        </button>
        <p className="text-xs text-slate-500">
          Stored on our own infrastructure as a log entry. No tracking pixels, no newsletter.
        </p>
      </div>
    </form>
  );
}
